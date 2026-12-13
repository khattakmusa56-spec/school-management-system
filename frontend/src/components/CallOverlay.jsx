import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Video, Mic, MicOff, VideoOff } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext';

function Media({ stream, muted, className }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream || null; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

export default function CallOverlay() {
  const rt = useRealtime();
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [secs, setSecs] = useState(0);
  const status = rt?.call.status;

  useEffect(() => { setMuted(false); setCamOff(false); }, [status === 'idle']);
  useEffect(() => {
    if (status !== 'connected') { setSecs(0); return undefined; }
    const t = setInterval(() => setSecs(Math.floor((Date.now() - (rt.call.startedAt || Date.now())) / 1000)), 1000);
    return () => clearInterval(t);
  }, [status, rt?.call.startedAt]);

  if (!rt) return null;
  const { call, localStream, remoteStream, acceptCall, rejectCall, endCall, callError, setCallError } = rt;
  const toggleMic = () => { localStream?.getAudioTracks().forEach((t) => (t.enabled = muted)); setMuted(!muted); };
  const toggleCam = () => { localStream?.getVideoTracks().forEach((t) => (t.enabled = camOff)); setCamOff(!camOff); };
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <>
      {callError && call.status === 'idle' && (
        <div className="fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg no-print">
          {callError} <button className="ml-3 underline" onClick={() => setCallError('')}>Dismiss</button>
        </div>
      )}
      {call.status !== 'idle' && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-slate-900 text-white no-print">
          <div className="relative flex-1">
            {call.video && remoteStream ? (
              <Media stream={remoteStream} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4">
                <div className="flex h-28 w-28 items-center justify-center rounded-full bg-brand-600 text-4xl font-bold">{call.peer?.name?.[0]}</div>
                <p className="text-2xl font-semibold">{call.peer?.name}</p>
                {!call.video && remoteStream && <Media stream={remoteStream} className="hidden" />}
              </div>
            )}
            {call.video && localStream && (
              <Media stream={localStream} muted className="absolute bottom-4 right-4 h-32 w-24 rounded-xl border-2 border-white/40 object-cover sm:h-40 sm:w-56" />
            )}
            <div className="absolute left-0 right-0 top-6 text-center">
              {call.video && <p className="text-lg font-semibold drop-shadow">{call.peer?.name}</p>}
              <p className="text-sm text-slate-200 drop-shadow">
                {call.status === 'calling' && 'Calling...'}
                {call.status === 'ringing' && `Incoming ${call.video ? 'video' : 'voice'} call`}
                {call.status === 'connecting' && 'Connecting...'}
                {call.status === 'connected' && mmss}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-4 bg-slate-950 px-4 py-5">
            {call.status === 'ringing' ? (
              <>
                <button onClick={rejectCall} className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 hover:bg-red-700" aria-label="Decline"><PhoneOff /></button>
                <button onClick={acceptCall} className="flex h-14 w-14 animate-pulse items-center justify-center rounded-full bg-emerald-500 hover:bg-emerald-600" aria-label="Accept">{call.video ? <Video /> : <Phone />}</button>
              </>
            ) : (
              <>
                <button onClick={toggleMic} className={`flex h-12 w-12 items-center justify-center rounded-full ${muted ? 'bg-white text-slate-900' : 'bg-white/15'}`} aria-label="Mute">{muted ? <MicOff /> : <Mic />}</button>
                {call.video && <button onClick={toggleCam} className={`flex h-12 w-12 items-center justify-center rounded-full ${camOff ? 'bg-white text-slate-900' : 'bg-white/15'}`} aria-label="Camera">{camOff ? <VideoOff /> : <Video />}</button>}
                <button onClick={endCall} className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 hover:bg-red-700" aria-label="End call"><PhoneOff /></button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
