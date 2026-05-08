import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Square, Globe, Mic, MicOff, Paperclip, X, Image as ImageIcon, FileText, Video, Phone, Plus } from 'lucide-react';
import { cn } from '../lib/utils';
import { LiveSession } from './LiveSession';
import { UserSession } from './UserSession';

// Extending window object for SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface ChatInputProps {
  input: string;
  setInput: (value: string) => void;
  attachments: { mimeType: string; data: string; name: string }[];
  setAttachments: React.Dispatch<React.SetStateAction<{ mimeType: string; data: string; name: string }[]>>;
  onSend: (message: string, isWebSearchEnabled: boolean, attachments?: { mimeType: string; data: string; name: string }[]) => void;
  onStop?: () => void;
  isGenerating: boolean;
}

export function ChatInput({ input, setInput, attachments, setAttachments, onSend, onStop, isGenerating }: ChatInputProps) {
  const [isShaking, setIsShaking] = useState(false);
  const [isWebSearchEnabled, setIsWebSearchEnabled] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isLiveOpen, setIsLiveOpen] = useState(false);
  const [isUserCallOpen, setIsUserCallOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      inputRef.current?.focus();
    }
  }, [isGenerating]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert("Voice input is not supported in your browser. Please try Chrome or Safari.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'km-KH'; // Default to Khmer, but speech recognition can detect English often too

    let finalTranscript = input;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + ' ';
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      
      const currentText = finalTranscript + interimTranscript;
      setInput(currentText);
      
      // Auto-resize textarea
      if (inputRef.current) {
         inputRef.current.style.height = 'auto';
         inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 200) + 'px';
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        alert("Microphone access was denied. Please check your browser permissions or click 'Open in new tab' to use voice input.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && attachments.length === 0) {
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 400);
      return;
    }
    if (isGenerating) return;
    
    // Stop recording if active
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    
    onSend(input.trim(), isWebSearchEnabled, attachments);
    setInput('');
    setAttachments([]);
    setIsWebSearchEnabled(false);
    
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const toggleLive = () => {
    setIsLiveOpen(!isLiveOpen);
    if (!isLiveOpen) setIsUserCallOpen(false);
  };

  const toggleUserCall = () => {
    setIsUserCallOpen(!isUserCallOpen);
    if (!isUserCallOpen) setIsLiveOpen(false);
  };

  return (
    <div className="w-full relative px-4 pb-6 pt-2">
      <div className="mx-auto max-w-4xl relative">
        {isShaking && (
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 px-3 py-1.5 rounded-lg text-sm font-medium border border-red-200 dark:border-red-500/20 shadow-lg whitespace-nowrap z-10 transition-all duration-300">
             Please enter a message to continue.
          </div>
        )}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className={cn(
            "relative flex flex-col w-full rounded-2xl bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all shadow-lg rainbow-glow",
            isShaking && "animate-shake border-red-500 focus-within:border-red-500 focus-within:ring-red-500 dark:border-red-500/50"
          )}
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-4 pt-3 pb-1">
              {attachments.map((att, i) => (
                <div key={i} className="group relative flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 p-1.5 pr-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-white dark:bg-gray-800 shadow-sm overflow-hidden">
                    {att.mimeType.startsWith('image/') ? (
                      <img src={`data:${att.mimeType};base64,${att.data}`} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <FileText className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                    )}
                  </div>
                  <span className="text-xs font-medium text-gray-700 dark:text-gray-300 max-w-[120px] truncate">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachments(attachments.filter((_, index) => index !== i))}
                    className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-gray-500 text-white shadow-sm opacity-0 group-hover:opacity-100 hover:bg-gray-700 transition-all"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex-1 overflow-hidden pt-2">
            <textarea
              // Using inline styles/ref for autosize alternative if react-textarea-autosize isn't used
              ref={inputRef}
              tabIndex={0}
              onKeyDown={handleKeyDown}
              placeholder="Message Assistant..."
              className="w-full resize-none bg-transparent px-4 py-2 max-h-[200px] text-sm sm:text-base outline-none text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400"
              autoFocus
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              name="message"
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
              }}
            />
          </div>
          
          <div className="flex items-center justify-between px-2 pb-2 pt-1 h-full">
            <div className="flex items-center gap-1">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                multiple 
                accept="image/*,.pdf,.doc,.docx,.txt"
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  files.forEach(file => {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const base64String = (reader.result as string).split(',')[1];
                      setAttachments(prev => [...prev, {
                        mimeType: file.type,
                        data: base64String,
                        name: file.name
                      }]);
                    };
                    reader.readAsDataURL(file);
                  });
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
              />
              
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className={cn(
                    "p-2.5 rounded-xl transition-all duration-300 relative group flex items-center gap-2",
                    isMenuOpen || isLiveOpen || isUserCallOpen || isWebSearchEnabled
                      ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400"
                      : "text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800"
                  )}
                  title="More options"
                >
                  <Plus className={cn("h-5 w-5 transition-transform duration-300", isMenuOpen && "rotate-45")} />
                </button>

                <AnimatePresence>
                  {isMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, y: 10 }}
                      transition={{ duration: 0.15 }}
                      className="absolute bottom-full left-0 mb-3 w-56 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-2 z-50 flex flex-col gap-1 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => { fileInputRef.current?.click(); setIsMenuOpen(false); }}
                        className="flex items-center gap-3 w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl text-left transition-colors text-gray-700 dark:text-gray-300"
                      >
                        <div className="bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 p-1.5 rounded-lg">
                          <Paperclip className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold">Upload File</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => { toggleLive(); setIsMenuOpen(false); }}
                        className="flex items-center gap-3 w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl text-left transition-colors text-gray-700 dark:text-gray-300"
                      >
                        <div className={cn("p-1.5 rounded-lg", isLiveOpen ? "bg-indigo-600 text-white animate-pulse" : "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400")}>
                          <Video className="h-4 w-4" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold">AI Call</span>
                          {isLiveOpen && <span className="text-[10px] text-indigo-500 font-bold uppercase tracking-wider">Active</span>}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { toggleUserCall(); setIsMenuOpen(false); }}
                        className="flex items-center gap-3 w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl text-left transition-colors text-gray-700 dark:text-gray-300"
                      >
                        <div className={cn("p-1.5 rounded-lg", isUserCallOpen ? "bg-sky-600 text-white animate-pulse" : "bg-sky-100 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400")}>
                          <Phone className="h-4 w-4" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold">User Call</span>
                          {isUserCallOpen && <span className="text-[10px] text-sky-500 font-bold uppercase tracking-wider">Active</span>}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setIsWebSearchEnabled(!isWebSearchEnabled); setIsMenuOpen(false); }}
                        className="flex items-center gap-3 w-full p-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded-xl text-left transition-colors text-gray-700 dark:text-gray-300"
                      >
                        <div className={cn("p-1.5 rounded-lg transition-colors", isWebSearchEnabled ? "bg-emerald-500 text-white" : "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400")}>
                          <Globe className="h-4 w-4" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold">Search Web</span>
                          <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider">{isWebSearchEnabled ? 'Enabled' : 'Disabled'}</span>
                        </div>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              <button
                type="button"
                onClick={toggleListen}
                className={cn(
                  "p-2.5 rounded-xl transition-all duration-300 relative group flex items-center gap-2",
                  isListening
                    ? "bg-red-500 text-white shadow-lg shadow-red-500/30 animate-pulse"
                    : "text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800"
                )}
                title={isListening ? "Stop listening" : "Voice input"}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                {isListening && <span className="text-xs font-bold tracking-widest hidden sm:inline">REC</span>}
              </button>
            </div>

          <div className="flex items-center justify-end px-1 h-full">
              {isGenerating ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-white hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                  aria-label="Stop generating"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && attachments.length === 0}
                  className={cn(
                    "flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl transition-colors",
                    input.trim() || attachments.length > 0
                      ? "bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm shadow-indigo-500/20" 
                      : "bg-gray-100 dark:bg-gray-800/80 text-gray-400 dark:text-gray-600 cursor-not-allowed"
                  )}
                >
                  <Send className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              )}
            </div>
          </div>
        </form>
        
        <AnimatePresence mode="wait">
          {(isLiveOpen || isUserCallOpen) && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-6 z-50 w-full max-w-sm flex justify-center"
            >
              {isLiveOpen && <LiveSession onClose={() => setIsLiveOpen(false)} />}
              {isUserCallOpen && <UserSession onClose={() => setIsUserCallOpen(false)} />}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-2 text-center text-xs text-gray-500 dark:text-gray-500 font-medium tracking-wide">
          Assistant can make mistakes. Consider verifying important information.
        </div>
      </div>
    </div>
  );
}
