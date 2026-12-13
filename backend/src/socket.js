import { Server } from 'socket.io';
import { supabase, userFromToken } from './supabase.js';
import { canContact } from './routes/chat.js';

// Real-time layer:
//   1. Text chat: message is validated, saved in the "messages" table, then pushed live to the receiver.
//   2. Calls: the server only passes WebRTC "signalling" messages between the two browsers
//      (offer / answer / ICE candidates). The audio & video itself goes directly browser-to-browser.
export function attachSocket(httpServer, allowedOrigins) {
  const io = new Server(httpServer, { cors: { origin: allowedOrigins, credentials: true } });

  // Authenticate every socket connection with the Supabase login token
  io.use(async (socket, next) => {
    const user = await userFromToken(socket.handshake.auth?.token);
    if (!user || !['teacher', 'parent'].includes(user.role)) return next(new Error('unauthorized'));
    socket.user = user;
    next();
  });

  const online = new Set();
  const room = (id) => `user:${id}`;

  io.on('connection', (socket) => {
    const me = socket.user;
    socket.join(room(me.id));
    online.add(me.id);
    io.emit('presence', [...online]);

    // ----- Chat -----
    socket.on('chat:send', async ({ to, body }, ack) => {
      try {
        const text = String(body || '').trim();
        if (!text || text.length > 2000) return ack?.({ error: 'Message is empty or too long' });
        if (!(await canContact(me, to))) return ack?.({ error: 'You are not allowed to message this user' });
        const { data, error } = await supabase.from('messages').insert({ sender_id: me.id, receiver_id: to, body: text }).select().single();
        if (error) return ack?.({ error: error.message });
        io.to(room(to)).emit('chat:new', data);
        ack?.({ message: data });
      } catch (e) { ack?.({ error: e.message }); }
    });

    socket.on('chat:read', async ({ from }) => {
      await supabase.from('messages').update({ read: true }).eq('sender_id', from).eq('receiver_id', me.id).eq('read', false);
    });

    socket.on('chat:typing', ({ to }) => io.to(room(to)).emit('chat:typing', { from: me.id }));

    // ----- Calls (signalling only) -----
    socket.on('call:invite', async ({ to, video }, ack) => {
      if (!(await canContact(me, to))) return ack?.({ error: 'Not allowed to call this user' });
      if (!online.has(to)) return ack?.({ error: 'User is offline right now' });
      io.to(room(to)).emit('call:incoming', { from: me.id, name: me.full_name, video: !!video });
      ack?.({ ok: true });
    });
    // relay offer / answer / ice / accept / reject / end to the other person
    for (const evt of ['call:accept', 'call:reject', 'call:offer', 'call:answer', 'call:ice', 'call:end']) {
      socket.on(evt, (payload = {}) => {
        const { to, ...rest } = payload;
        if (to) io.to(room(to)).emit(evt, { from: me.id, name: me.full_name, ...rest });
      });
    }

    socket.on('disconnect', async () => {
      const left = (await io.in(room(me.id)).fetchSockets()).length;
      if (!left) { online.delete(me.id); io.emit('presence', [...online]); }
    });
  });

  return io;
}
