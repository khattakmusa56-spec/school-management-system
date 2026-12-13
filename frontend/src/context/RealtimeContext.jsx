import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { supabase } from '../lib/supabase';
import { API_URL } from '../lib/api';
import { useAuth } from './AuthContext';

// Handles BOTH real-time text chat (Socket.io) and voice/video calls (WebRTC).
// The Socket.io server is only used for "signalling"; the call media goes directly between browsers.
const Ctx = createContext(null);
export const useRealtime = () => useContext(Ctx);

let ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
try { if (import.meta.env.VITE_ICE_SERVERS) ICE = ICE.concat(JSON.parse(import.meta.env.VITE_ICE_SERVERS)); } catch { /* ignore bad JSON */ }

export function RealtimeProvider({ children }) {
  const { profile } = useAuth();
  const enabled = profile && profile.approved && ['teacher', 'parent'].includes(profile.role);

  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState([]);
  const [incomingMessage, setIncomingMessage] = useState(null); // last message received (pages listen to this)
  const [typingFrom, setTypingFrom] = useState(null);

  // ----- call state -----
  const [call, setCall] = useState({ status: 'idle' }); // idle | calling | ringing | connected
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callError, setCallError] = useState('');
  const pcRef = useRef(null);
  const localRef = useRef(null);
  const peerRef = useRef(null);       // { id, name, video }
  const pendingIce = useRef([]);
  const callRef = useRef(call);
  callRef.current = call;

  const cleanup = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    pendingIce.current = [];
    peerRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    setCall({ status: 'idle' });
  }, []);

  const createPeer = useCallback((peerId) => {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onicecandidate = (e) => e.candidate && socketRef.current?.emit('call:ice', { to: peerId, candidate: e.candidate });
    pc.ontrack = (e) => setRemoteStream(new MediaStream(e.streams[0].getTracks()));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') setCall((c) => ({ ...c, status: 'connected', startedAt: c.startedAt || Date.now() }));
      if (['failed', 'closed'].includes(pc.connectionState) && callRef.current.status !== 'idle') cleanup();
    };
    localRef.current?.getTracks().forEach((t) => pc.addTrack(t, localRef.current));
    pcRef.current = pc;
    return pc;
  }, [cleanup]);

  const getMedia = async (video) => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Your browser does not support calls (HTTPS is required).');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { width: 640, height: 480 } : false });
    localRef.current = stream;
    setLocalStream(stream);
    return stream;
  };

  // ----- socket connection -----
  useEffect(() => {
    if (!enabled) return undefined;
    let socket;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      socket = io(API_URL, { auth: { token: data.session?.access_token }, transports: ['websocket', 'polling'] });
      socketRef.current = socket;
      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', () => setConnected(false));
      socket.on('connect_error', () => setConnected(false));
      socket.on('presence', setOnline);
      socket.on('chat:new', (m) => setIncomingMessage(m));
      socket.on('chat:typing', ({ from }) => { setTypingFrom(from); setTimeout(() => setTypingFrom(null), 2000); });

      socket.on('call:incoming', ({ from, name, video }) => {
        if (callRef.current.status !== 'idle') { socket.emit('call:reject', { to: from, busy: true }); return; }
        peerRef.current = { id: from, name, video };
        setCall({ status: 'ringing', peer: { id: from, name }, video });
      });
      socket.on('call:accept', async ({ from }) => {
        try {
          const pc = createPeer(from);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('call:offer', { to: from, offer });
        } catch (e) { setCallError(e.message); cleanup(); }
      });
      socket.on('call:offer', async ({ from, offer }) => {
        try {
          const pc = createPeer(from);
          await pc.setRemoteDescription(offer);
          for (const c of pendingIce.current) await pc.addIceCandidate(c);
          pendingIce.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('call:answer', { to: from, answer });
        } catch (e) { setCallError(e.message); cleanup(); }
      });
      socket.on('call:answer', async ({ answer }) => {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(answer);
        for (const c of pendingIce.current) await pc.addIceCandidate(c);
        pendingIce.current = [];
      });
      socket.on('call:ice', async ({ candidate }) => {
        const pc = pcRef.current;
        if (pc?.remoteDescription) { try { await pc.addIceCandidate(candidate); } catch { /* ignore */ } }
        else pendingIce.current.push(candidate);
      });
      socket.on('call:reject', ({ busy }) => { setCallError(busy ? 'User is busy on another call' : 'Call was declined'); cleanup(); });
      socket.on('call:end', () => cleanup());
    })();
    return () => { cancelled = true; socket?.disconnect(); socketRef.current = null; setConnected(false); cleanup(); };
  }, [enabled, createPeer, cleanup]);

  // ----- public actions -----
  const sendMessage = (to, body) => new Promise((resolve, reject) => {
    if (!socketRef.current?.connected) return reject(new Error('Not connected to chat server. Please wait a moment and retry.'));
    socketRef.current.emit('chat:send', { to, body }, (r) => (r?.error ? reject(new Error(r.error)) : resolve(r.message)));
  });
  const markRead = (from) => socketRef.current?.emit('chat:read', { from });
  const sendTyping = (to) => socketRef.current?.emit('chat:typing', { to });

  const startCall = async (peer, video) => {
    setCallError('');
    if (callRef.current.status !== 'idle') return;
    try {
      await getMedia(video);
      peerRef.current = { id: peer.id, name: peer.full_name, video };
      setCall({ status: 'calling', peer: { id: peer.id, name: peer.full_name }, video });
      socketRef.current.emit('call:invite', { to: peer.id, video }, (r) => {
        if (r?.error) { setCallError(r.error); cleanup(); }
      });
    } catch (e) {
      setCallError(e.name === 'NotAllowedError' ? 'Please allow microphone/camera access in your browser.' : e.message);
      cleanup();
    }
  };

  const acceptCall = async () => {
    try {
      await getMedia(callRef.current.video);
      socketRef.current.emit('call:accept', { to: peerRef.current.id });
      setCall((c) => ({ ...c, status: 'connecting' }));
    } catch (e) {
      setCallError(e.name === 'NotAllowedError' ? 'Please allow microphone/camera access in your browser.' : e.message);
      socketRef.current?.emit('call:reject', { to: peerRef.current?.id });
      cleanup();
    }
  };
  const rejectCall = () => { socketRef.current?.emit('call:reject', { to: peerRef.current?.id }); cleanup(); };
  const endCall = () => { if (peerRef.current) socketRef.current?.emit('call:end', { to: peerRef.current.id }); cleanup(); };

  return (
    <Ctx.Provider value={{ connected, online, incomingMessage, typingFrom, sendMessage, markRead, sendTyping, call, localStream, remoteStream, callError, setCallError, startCall, acceptCall, rejectCall, endCall }}>
      {children}
    </Ctx.Provider>
  );
}
