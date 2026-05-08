import { useState, useEffect, useRef } from 'react';
import { LiveServerMessage, Modality } from '@google/genai';
import { Mic, Video, X, Loader2, Square, Camera } from 'lucide-react';
import { ai } from '../services/gemini';
import { cn } from '../lib/utils';

export function LiveSession({ onClose }: { onClose: () => void }) {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [sessionMode, setSessionMode] = useState<'audio' | 'video'>('audio');
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const videoIntervalRef = useRef<number | null>(null);
  const playbackContextRef = useRef<AudioContext | null>(null);
  const nextAudioTimeRef = useRef<number>(0);
  const scheduledSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const startSession = async () => {
    try {
      setIsConnecting(true);
      setError(null);

      // 1. Get user media (microphone, optional camera)
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: sessionMode === 'video' ? { width: 640, height: 480 } : false,
      });
      mediaStreamRef.current = stream;

      if (sessionMode === 'video' && videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // 2. Setup Audio Playback Context
      playbackContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 24000 // Gemini returns 24000Hz audio
      });

      // 3. Connect to Live API
      const sessionPromise = ai.live.connect({
        model: "gemini-3.1-flash-live-preview",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } },
          },
          systemInstruction: "You are a helpful, clear, and highly articulate AI assistant communicating over voice. Speak beautifully, with excellent enunciation. Use a moderate, steady pace—never rushing—so users can easily follow along. If communicating in Khmer, use formal, natural, and highly clear pronunciation.",
        },
        callbacks: {
          onopen: () => {
             setIsConnected(true);
             setIsConnecting(false);
             
             // Setup Audio Capture
             setupAudioCapture(stream, sessionPromise);
             
             // Setup Video Capture
             if (sessionMode === 'video') {
               setupVideoCapture(sessionPromise);
             }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.interrupted) {
              // Handle interruption: stop current playback queue
              scheduledSourcesRef.current.forEach(source => {
                try { source.stop(); } catch (e) {}
              });
              scheduledSourcesRef.current = [];
              nextAudioTimeRef.current = 0;
            }
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
               playAudio(base64Audio);
            }
          },
          onclose: () => {
             stopSession();
          },
          onerror: (err: any) => {
             console.error("Live API Error:", err);
             setError("Lost connection to Live API.");
             stopSession();
          }
        }
      });
      
      sessionRef.current = sessionPromise;

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to start live session.');
      setIsConnecting(false);
    }
  };

  const setupAudioCapture = (stream: MediaStream, sessionPromise: Promise<any>) => {
    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 16000
    });
    
    // We must resume audio context on browsers like Safari/Chrome
    audioContextRef.current.resume();
    
    const source = audioContextRef.current.createMediaStreamSource(stream);
    processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
    
    processorRef.current.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        let val = Math.max(-1, Math.min(1, inputData[i]));
        pcm16[i] = val < 0 ? val * 0x8000 : val * 0x7FFF;
      }
      
      const pcmBytes = new Uint8Array(pcm16.buffer);
      let binary = '';
      for (let i = 0; i < pcmBytes.byteLength; i++) {
        binary += String.fromCharCode(pcmBytes[i]);
      }
      const base64Data = btoa(binary);

      sessionPromise.then((session: any) => {
        session.sendRealtimeInput({
          audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
        });
      });
    };

    source.connect(processorRef.current);
    processorRef.current.connect(audioContextRef.current.destination);
  };

  const setupVideoCapture = (sessionPromise: Promise<any>) => {
    videoIntervalRef.current = window.setInterval(() => {
      if (videoRef.current && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, 640, 480);
          const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.8);
          const base64Data = dataUrl.split(',')[1];
          
          sessionPromise.then((session: any) => {
             session.sendRealtimeInput({
               video: { data: base64Data, mimeType: 'image/jpeg' }
             });
          });
        }
      }
    }, 1000); // 1 frame per second
  };

  const playAudio = async (base64Audio: string) => {
    if (!playbackContextRef.current) return;
    try {
      const binary = atob(base64Audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      
      const pcm16 = new Int16Array(bytes.buffer);
      const audioBuffer = playbackContextRef.current.createBuffer(1, pcm16.length, 24000);
      const channelData = audioBuffer.getChannelData(0);
      for (let i = 0; i < pcm16.length; i++) {
        channelData[i] = pcm16[i] / 32768.0;
      }
      
      const source = playbackContextRef.current.createBufferSource();
      source.buffer = audioBuffer;

      // Add a dynamics compressor to make the voice clearer and more consistent
      const compressor = playbackContextRef.current.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 30;
      compressor.ratio.value = 12;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.25;

      // Add slight gain for better audibility
      const gainNode = playbackContextRef.current.createGain();
      gainNode.gain.value = 1.5;

      source.connect(compressor);
      compressor.connect(gainNode);
      gainNode.connect(playbackContextRef.current.destination);
      
      let startTime = playbackContextRef.current.currentTime;
      if (startTime < nextAudioTimeRef.current) {
        startTime = nextAudioTimeRef.current;
      }
      
      source.start(startTime);
      nextAudioTimeRef.current = startTime + audioBuffer.duration;
      
      scheduledSourcesRef.current.push(source);
      source.onended = () => {
        scheduledSourcesRef.current = scheduledSourcesRef.current.filter(s => s !== source);
      };
    } catch (e) {
      console.error('Audio playback error', e);
    }
  };

  const stopSession = () => {
    scheduledSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    scheduledSourcesRef.current = [];
    nextAudioTimeRef.current = 0;

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }
    if (playbackContextRef.current) {
      playbackContextRef.current.close().catch(console.error);
      playbackContextRef.current = null;
    }
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (sessionRef.current) {
       sessionRef.current.then((session: any) => session.close()).catch(console.error);
       sessionRef.current = null;
    }
    setIsConnected(false);
    setIsConnecting(false);
  };

  useEffect(() => {
    return () => stopSession();
  }, []);

  return (
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 w-full max-w-sm mb-6 rounded-[2rem] bg-white/40 dark:bg-gray-900/40 backdrop-blur-3xl border border-white/20 dark:border-gray-800 shadow-2xl overflow-hidden z-50 futuristic-mesh">
      <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/10 via-purple-600/10 to-pink-600/10" />
      <div className="absolute inset-0 grid-pattern opacity-20" />
      <div className="p-4 flex items-center justify-between border-b border-white/10 dark:border-gray-800/50 relative z-10">
        <h3 className="font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
          {isConnected ? <span className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" /> : <Loader2 size={16} className={cn("animate-spin", !isConnecting && "hidden")} />}
          {isConnecting ? 'Connecting...' : isConnected ? 'Live Session' : 'Setup Live Session'}
        </h3>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <X size={18} />
        </button>
      </div>

      <div className="p-6 flex flex-col items-center justify-center gap-6 relative z-10 w-full">
        
        {sessionMode === 'video' && (
          <div className="relative w-full aspect-video rounded-2xl bg-black/20 dark:bg-black/40 overflow-hidden shadow-2xl border border-white/10 transition-all duration-300">
             <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
             <canvas ref={canvasRef} width={640} height={480} className="hidden" />
             {!isConnected && (
               <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                 <Camera size={32} />
               </div>
             )}
          </div>
        )}

        {isConnected ? (
          <div className="flex flex-col items-center gap-6 w-full">
            <div className="flex items-center gap-3 bg-red-500/10 text-red-500 border border-red-500/20 px-8 py-4 rounded-[2rem] animate-pulse shadow-xl backdrop-blur-md">
              <Mic size={24} />
              <span className="font-black tracking-[0.2em] uppercase text-sm">
                Transmitting {sessionMode === 'video' ? 'Audio & Video' : 'Audio'}
              </span>
            </div>
            
            <button 
              onClick={stopSession}
              className="mt-2 text-xs font-black uppercase tracking-widest text-gray-500 hover:text-white bg-white/10 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 px-6 py-3 rounded-2xl flex items-center gap-2 transition-all backdrop-blur-md shadow-lg"
            >
              <Square size={12} fill="currentColor" /> END SESSION
            </button>
          </div>
        ) : (
           <div className="flex flex-col items-center gap-4 w-full">
              <div className="flex bg-white/20 dark:bg-gray-800/30 p-1 rounded-2xl w-full border border-white/20 dark:border-gray-700/50 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setSessionMode('audio')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-sm font-bold tracking-wide transition-all duration-300 flex items-center justify-center gap-2",
                    sessionMode === 'audio' 
                      ? "bg-white dark:bg-gray-800 shadow-md text-indigo-600 dark:text-indigo-400" 
                      : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
                  )}
                  disabled={isConnecting}
                >
                  <Mic size={18} />
                  VOICE CALL
                </button>
                <button
                  type="button"
                  onClick={() => setSessionMode('video')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-sm font-bold tracking-wide transition-all duration-300 flex items-center justify-center gap-2",
                    sessionMode === 'video' 
                      ? "bg-white dark:bg-gray-800 shadow-md text-indigo-600 dark:text-indigo-400" 
                      : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
                  )}
                  disabled={isConnecting}
                >
                  <Video size={18} />
                  VIDEO CALL
                </button>
              </div>

              {error && <p className="text-red-500 text-xs text-center font-medium bg-red-50 dark:bg-red-500/10 p-3 rounded-xl w-full border border-red-100 dark:border-red-500/20">{error}</p>}

              <button
                onClick={startSession}
                disabled={isConnecting}
                className="w-full bg-white/20 hover:bg-white/30 disabled:opacity-50 text-gray-900 border border-white/20 dark:text-white font-black uppercase tracking-wider py-4 px-6 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-xl backdrop-blur-md active:scale-[0.98]"
              >
                {isConnecting ? <Loader2 className="animate-spin" size={18} /> : (sessionMode === 'audio' ? <Mic size={18} /> : <Video size={18} />)}
                {isConnecting ? "Connecting to Gemini..." : `START ${sessionMode === 'audio' ? 'VOICE' : 'VIDEO'} CALL`}
              </button>
           </div>
        )}
      </div>
    </div>
  );
}
