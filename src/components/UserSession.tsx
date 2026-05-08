import { useState, useEffect, useRef, isValidElement, cloneElement, ReactElement } from 'react';
import { io, Socket } from 'socket.io-client';
import { Mic, Phone, X, Loader2, PhoneOff, Users, MicOff, Copy, Check, Clock } from 'lucide-react';
import { cn } from '../lib/utils';

export function UserSession({ onClose }: { onClose: () => void }) {
  const [roomId, setRoomId] = useState('');
  const [isJoined, setIsJoined] = useState(false);
  const [isCalling, setIsCalling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [copied, setCopied] = useState(false);
  
  const socketRef = useRef<Socket | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const timerRef = useRef<number | null>(null);

  const configuration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  };

  useEffect(() => {
    if (isJoined && isCalling) {
      timerRef.current = window.setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setDuration(0);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isJoined, isCalling]);

  const formatDuration = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const handleCopyRoom = () => {
    navigator.clipboard.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleMute = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  useEffect(() => {
    // Explicitly using websocket to avoid fetch-based polling that might cause issues in iframe
    socketRef.current = io({
      transports: ['websocket']
    });

    socketRef.current.on('user-joined', async (userId) => {
      console.log('User joined room:', userId);
      await createOffer();
    });

    socketRef.current.on('offer', async ({ from, offer }) => {
      console.log('Received offer from:', from);
      await handleOffer(from, offer);
    });

    socketRef.current.on('answer', async ({ from, answer }) => {
      console.log('Received answer from:', from);
      await handleAnswer(answer);
    });

    socketRef.current.on('ice-candidate', async ({ from, candidate }) => {
      console.log('Received ICE candidate from:', from);
      try {
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (e) {
        console.error('Error adding ice candidate', e);
      }
    });

    return () => {
      stopSession();
      socketRef.current?.disconnect();
    };
  }, []);

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      return stream;
    } catch (err: any) {
      setError('Could not access microphone: ' + err.message);
      return null;
    }
  };

  const createPeerConnection = (stream: MediaStream) => {
    const pc = new RTCPeerConnection(configuration);
    
    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit('ice-candidate', {
          to: roomId, // Simplification for rooms
          candidate: event.candidate,
          roomId
        });
      }
    };

    pc.ontrack = (event) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = event.streams[0];
      }
    };

    peerConnectionRef.current = pc;
    return pc;
  };

  const createOffer = async () => {
    if (!peerConnectionRef.current || !localStreamRef.current) return;
    
    try {
      const offer = await peerConnectionRef.current.createOffer();
      await peerConnectionRef.current.setLocalDescription(offer);
      socketRef.current?.emit('offer', { roomId, offer });
      setIsCalling(true);
    } catch (e) {
      console.error('Error creating offer', e);
    }
  };

  const handleOffer = async (from: string, offer: RTCSessionDescriptionInit) => {
    const stream = localStreamRef.current || await startLocalStream();
    if (!stream) return;

    if (!peerConnectionRef.current) {
      createPeerConnection(stream);
    }

    try {
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnectionRef.current?.createAnswer();
      await peerConnectionRef.current?.setLocalDescription(answer);
      socketRef.current?.emit('answer', { to: from, answer });
      setIsCalling(true);
    } catch (e) {
      console.error('Error handling offer', e);
    }
  };

  const handleAnswer = async (answer: RTCSessionDescriptionInit) => {
    try {
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(answer));
    } catch (e) {
      console.error('Error handling answer', e);
    }
  };

  const joinRoom = async () => {
    if (!roomId) {
      setError('Please enter a Room ID');
      return;
    }
    setError(null);
    const stream = await startLocalStream();
    if (!stream) return;

    createPeerConnection(stream);
    socketRef.current?.emit('join-room', roomId);
    setIsJoined(true);
  };

  const stopSession = () => {
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setIsJoined(false);
    setIsCalling(false);
  };

  return (
    <div className="w-full max-w-sm rounded-[2rem] bg-white/60 dark:bg-gray-950/60 backdrop-blur-3xl border border-white/40 dark:border-white/5 shadow-[0_20px_50px_rgba(0,0,0,0.2)] overflow-hidden futuristic-mesh">
      <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 via-indigo-600/10 to-purple-600/10" />
      <div className="absolute inset-0 grid-pattern opacity-10" />
      
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-white/10 dark:border-white/5 bg-white/20 dark:bg-black/20 backdrop-blur-md relative z-10">
        <div className="flex items-center gap-3">
          <div className={cn(
            "p-2 rounded-xl transition-all duration-500",
            isJoined ? "bg-blue-500/20 text-blue-500 shadow-[0_0_15px_-3px_rgba(59,130,246,0.5)]" : "bg-gray-500/10 text-gray-500"
          )}>
            {isJoined ? <Phone size={16} className="animate-pulse" /> : <Users size={16} />}
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold tracking-[0.2em] text-blue-500 dark:text-blue-400 uppercase leading-none mb-1">Peer Connection</span>
            <h3 className="font-bold text-gray-900 dark:text-gray-100 text-sm tracking-tight leading-none">
              {isJoined ? `SECURE CHANNEL` : 'VOICE INTERFACE'}
            </h3>
          </div>
        </div>
        <button onClick={onClose} className="p-2 text-gray-400 hover:text-red-500 dark:hover:text-red-400 rounded-full hover:bg-white/50 dark:hover:bg-white/5 transition-all">
          <X size={18} />
        </button>
      </div>

      <div className="p-8 flex flex-col items-center justify-center gap-8 relative z-10 w-full text-center">
        <audio ref={remoteAudioRef} autoPlay />
        
        {!isJoined ? (
          <div className="w-full space-y-6">
            <div className="bg-black/5 dark:bg-white/5 p-6 rounded-[1.5rem] border border-black/5 dark:border-white/5 shadow-inner">
               <label className="text-[10px] text-gray-500 dark:text-gray-400 font-black tracking-widest block mb-4 uppercase">Identity Token / Room ID</label>
               <div className="relative group">
                 <input 
                   type="text" 
                   value={roomId}
                   onChange={(e) => setRoomId(e.target.value)}
                   placeholder="e.g. ALPHA-9-SECURE"
                   className="w-full bg-white/50 dark:bg-gray-900/50 border-2 border-transparent focus:border-blue-500/30 rounded-2xl px-5 py-4 text-sm font-mono focus:ring-4 focus:ring-blue-500/10 outline-none transition-all shadow-sm placeholder:text-gray-400 dark:placeholder:text-gray-600"
                 />
                 <div className="absolute inset-0 rounded-2xl bg-blue-500/5 pointer-events-none group-focus-within:opacity-0 transition-opacity" />
               </div>
            </div>
            
            {error && (
              <div className="flex items-center gap-2 text-red-500 text-xs font-bold justify-center bg-red-500/5 py-2 rounded-lg border border-red-500/10 animate-in fade-in zoom-in-95">
                <div className="h-1 w-1 rounded-full bg-red-500 animate-ping" />
                {error}
              </div>
            )}
            
            <button
              onClick={joinRoom}
              disabled={!roomId}
              className="group relative w-full overflow-hidden rounded-[1.25rem] bg-blue-600 p-px shadow-lg shadow-blue-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale disabled:scale-100"
            >
              <div className="relative flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-500 px-8 py-5 text-white transition-all rounded-[1.15rem]">
                <Phone size={20} className="group-hover:rotate-12 transition-transform" />
                <span className="font-black tracking-widest text-sm uppercase">Initialize Link</span>
                <div className="absolute right-6 opacity-30 group-hover:opacity-100 group-hover:translate-x-1 transition-all">
                  <div className="h-1.5 w-1.5 rounded-full bg-white" />
                </div>
              </div>
            </button>
            
            <p className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-[0.25em] font-bold">
               End-to-End Encrypted via WebRTC
            </p>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-8">
            <div className="relative flex flex-col items-center gap-6">
              <div className="relative">
                <div className="w-32 h-32 bg-blue-500/10 rounded-full flex items-center justify-center border border-blue-500/20 relative z-10">
                  <div className={cn(
                    "absolute inset-0 rounded-full border-2 border-blue-500/30",
                    isCalling ? "animate-ping opacity-20" : "opacity-0"
                  )} />
                  <div className={cn(
                    "w-24 h-24 rounded-full flex items-center justify-center border-4",
                    isCalling ? "border-blue-500 bg-blue-500 text-white shadow-[0_0_30px_rgba(59,130,246,0.6)]" : "border-gray-200 dark:border-gray-800 bg-gray-100 dark:bg-gray-800 text-gray-400"
                  )}>
                    {isMuted ? <MicOff size={40} /> : <Mic size={40} className={cn(isCalling && "animate-pulse")} />}
                  </div>
                </div>
                
                {/* Duration Badge */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-black dark:bg-white text-white dark:text-black px-4 py-1.5 rounded-full text-[11px] font-black tracking-widest flex items-center gap-2 shadow-xl z-20 border border-white/10 dark:border-black/10">
                  <Clock size={12} className="text-blue-500" />
                  {formatDuration(duration)}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-lg font-black text-gray-950 dark:text-white tracking-widest uppercase">
                  {isCalling ? 'ACTIVE LINK' : 'NEGOTIATING...'}
                </p>
                <div className="flex items-center gap-2 bg-gray-100 dark:bg-white/5 px-4 py-2 rounded-xl border border-black/5 dark:border-white/5">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-wider">Room:</span>
                  <span className="text-xs font-mono font-black text-blue-600 dark:text-blue-400">{roomId}</span>
                  <button 
                    onClick={handleCopyRoom}
                    className="ml-1 p-1 hover:bg-white/50 dark:hover:bg-white/10 rounded-md transition-colors"
                  >
                    {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} className="text-gray-400" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 w-full">
              <button
                onClick={toggleMute}
                className={cn(
                  "flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all border",
                  isMuted 
                    ? "bg-orange-500/10 text-orange-500 border-orange-500/30" 
                    : "bg-gray-500/5 text-gray-700 dark:text-gray-300 border-black/5 dark:border-white/5 hover:bg-gray-500/10"
                )}
              >
                {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
                {isMuted ? 'Unmute' : 'Mute'}
              </button>
              
              <button
                onClick={stopSession}
                className="bg-red-500 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 transition-all hover:bg-red-600 shadow-lg shadow-red-500/20 active:scale-95 text-xs uppercase tracking-widest"
              >
                <PhoneOff size={16} />
                Drop
              </button>
            </div>
          </div>
        )}
      </div>
      
      {/* Footer Visual decoration */}
      <div className="px-8 pb-4 relative z-10">
        <div className="h-1 w-full bg-gray-200 dark:bg-white/5 rounded-full overflow-hidden">
          <div 
            className="h-full bg-blue-500 transition-all duration-1000 ease-linear shadow-[0_0_10px_rgba(59,130,246,0.5)]" 
            style={{ width: isCalling ? '100%' : '0%' }} 
          />
        </div>
      </div>
    </div>
  );
}
