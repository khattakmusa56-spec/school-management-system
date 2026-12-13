import { useEffect, useRef, useState, useCallback } from 'react';
import { Send, Phone, Video, ArrowLeft, MessageSquare } from 'lucide-react';
import { api } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useRealtime } from '../../context/RealtimeContext';
import { PageHeader, PageLoader, Empty, useToast } from '../../components/ui';

export default function Messages() {
  const { profile } = useAuth();
  const rt = useRealtime();
  const toast = useToast();
  const [contacts, setContacts] = useState(null);
  const [active, setActive] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottom = useRef(null);
  const activeRef = useRef(null);
  activeRef.current = active;

  const loadContacts = useCallback(() => api('/api/chat/contacts').then(setContacts).catch((e) => { toast(e.message, 'error'); setContacts([]); }), [toast]);
  useEffect(() => { loadContacts(); }, [loadContacts]);

  // Load history from the database when a contact is opened
  useEffect(() => {
    if (!active) return;
    (async () => {
      const { data } = await supabase.from('messages').select('*')
        .or(`and(sender_id.eq.${profile.id},receiver_id.eq.${active.id}),and(sender_id.eq.${active.id},receiver_id.eq.${profile.id})`)
        .order('created_at');
      setMsgs(data || []);
      rt?.markRead(active.id);
      setContacts((cs) => cs?.map((c) => (c.id === active.id ? { ...c, unread: 0 } : c)));
    })();
  }, [active?.id]); // eslint-disable-line

  // Live incoming messages
  useEffect(() => {
    const m = rt?.incomingMessage;
    if (!m) return;
    if (activeRef.current && m.sender_id === activeRef.current.id) {
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      rt.markRead(m.sender_id);
    } else {
      setContacts((cs) => cs?.map((c) => (c.id === m.sender_id ? { ...c, unread: (c.unread || 0) + 1 } : c)));
    }
  }, [rt?.incomingMessage]); // eslint-disable-line

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || !active) return;
    setSending(true);
    try {
      const m = await rt.sendMessage(active.id, text);
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
      setText('');
    } catch (err) { toast(err.message, 'error'); }
    setSending(false);
  };

  if (!contacts) return <PageLoader />;
  const isOnline = (id) => rt?.online.includes(id);
  const fmt = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <PageHeader title="Messages & Calls" subtitle={profile.role === 'teacher' ? 'Chat or call the parents of your students.' : "Chat or call your children's teachers."} />
      <div className="card flex h-[calc(100vh-13rem)] min-h-[420px] overflow-hidden">
        {/* contacts */}
        <div className={`w-full shrink-0 overflow-y-auto border-r border-slate-200 md:block md:w-80 ${active ? 'hidden' : 'block'}`}>
          {contacts.length === 0 && <Empty title="No contacts yet" text={profile.role === 'teacher' ? 'You need a class with students that have a parent linked.' : 'Your child must be in a class that has a teacher assigned.'} />}
          {contacts.map((c) => (
            <button key={c.id} onClick={() => setActive(c)} className={`flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${active?.id === c.id ? 'bg-brand-50' : ''}`}>
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700">
                {c.full_name[0]}
                <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${isOnline(c.id) ? 'bg-emerald-500' : 'bg-slate-300'}`} />
              </div>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.full_name}</p><p className="truncate text-xs text-slate-500">{c.subtitle}</p></div>
              {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">{c.unread}</span>}
            </button>
          ))}
        </div>

        {/* conversation */}
        <div className={`min-w-0 flex-1 flex-col ${active ? 'flex' : 'hidden md:flex'}`}>
          {!active ? (
            <div className="flex flex-1 items-center justify-center"><Empty title="Select a conversation" text="Choose someone from the list to start chatting." /></div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
                <button className="md:hidden" onClick={() => setActive(null)} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{active.full_name}</p>
                  <p className="text-xs text-slate-500">{rt?.typingFrom === active.id ? 'typing...' : isOnline(active.id) ? 'Online' : 'Offline'}</p>
                </div>
                <button className="btn-secondary btn-sm" onClick={() => rt.startCall(active, false)} disabled={!isOnline(active.id)} title={isOnline(active.id) ? 'Voice call' : 'User is offline'}><Phone className="h-4 w-4" /><span className="hidden sm:inline">Voice</span></button>
                <button className="btn-primary btn-sm" onClick={() => rt.startCall(active, true)} disabled={!isOnline(active.id)} title={isOnline(active.id) ? 'Video call' : 'User is offline'}><Video className="h-4 w-4" /><span className="hidden sm:inline">Video</span></button>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto bg-slate-50 p-4">
                {msgs.length === 0 && <p className="pt-10 text-center text-sm text-slate-400"><MessageSquare className="mx-auto mb-2 h-8 w-8" />No messages yet. Say hello!</p>}
                {msgs.map((m) => {
                  const mine = m.sender_id === profile.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-sm ${mine ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm bg-white text-slate-800'}`}>
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        <p className={`mt-1 text-right text-[10px] ${mine ? 'text-indigo-200' : 'text-slate-400'}`}>{fmt(m.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottom} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3">
                <input className="input" placeholder="Type a message..." value={text} maxLength={2000}
                  onChange={(e) => { setText(e.target.value); rt?.sendTyping(active.id); }} />
                <button className="btn-primary" disabled={sending || !text.trim()}><Send className="h-4 w-4" /></button>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  );
}
