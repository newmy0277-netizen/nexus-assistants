import { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { PanelLeft, Plus, Bot as BotIcon, Hexagon, Sparkles, Code, AlignLeft as AlignTextLeft, Languages, Download, Share, Trash2, Sliders, Star, X } from 'lucide-react';
import { ChatSession, Message, loadChats, saveChats, loadFolders, saveFolders, ChatFolder } from './lib/storage';
import { streamChat, generateTitle } from './services/gemini';
import { Sidebar } from './components/Sidebar';
import { ChatMessage } from './components/ChatMessage';
import { ChatInput } from './components/ChatInput';
import { Settings } from './components/Settings';
import { Profile } from './components/Profile';
import { SnippetLibrary } from './components/SnippetLibrary';
import { LanguagePicker, LANGUAGES } from './components/LanguagePicker';
import { cn } from './lib/utils';
import { useTheme } from './hooks/useTheme';
import { 
  auth, 
  loginWithGoogle, 
  logout, 
  loadChatsFromCloud, 
  syncChatToCloud, 
  deleteChatFromCloud, 
  saveSnippetToCloud, 
  deleteSnippetFromCloud, 
  loadSnippetsFromCloud,
  saveFolderToCloud,
  deleteFolderFromCloud,
  loadFoldersFromCloud,
  loadUserProfileFromCloud,
  saveUserProfileToCloud
} from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Snippet } from './lib/storage';
import { AnimatePresence, motion } from 'motion/react';
import { UI_STRINGS } from './constants';

type ChatMode = 'general' | 'code' | 'summarize' | 'translate';

const CHAT_MODES = {
  general: {
    id: 'general' as const,
    label: 'General', 
    icon: Sparkles,
    prompt: 'You are a helpful UI/UX-focused AI assistant inspired by Microsoft Copilot. Provide accurate, conversational, and direct answers without filler. You can visualize data using mermaid diagrams (mermaid lang) and JSON charts (chart lang, format: {"type":"bar|line|pie", "data":[{"name":"label", "value":10}]}).',
    suggestions: ['Explain quantum computing to a child', 'Draft a polite decline email', 'Suggest 5 healthy dinner recipes']
  },
  code: {
    id: 'code' as const,
    label: 'Code Assistant', 
    icon: Code,
    prompt: 'You are an expert 10x software developer and technical architect. Provide optimal, well-documented, clean code. Focus deeply on edge-cases, performance, and modern best practices.',
    suggestions: ['Write a React custom hook for debouncing', 'Explain how the JS event loop works', 'Write a Python script for file renaming']
  },
  summarize: {
    id: 'summarize' as const,
    label: 'Summarization', 
    icon: AlignTextLeft,
    prompt: 'You are an expert at distilling complex information into clear, concise summaries. Provide structured, bulleted summaries that emphasize the key takeaways without losing critical context.',
    suggestions: ['Summarize the plot of The Great Gatsby', 'Key takeaways from recent AI news', 'TLDR of photosynthesis process']
  },
  translate: {
    id: 'translate' as const,
    label: 'Translator',
    icon: Languages,
    prompt: 'You are a professional linguistic and cultural translator. Provide highly accurate, natural-sounding translations that preserve the original tone and context. Briefly explain cultural nuances if necessary.',
    suggestions: ["Translate 'Hello, how are you?' to Khmer", "Translate this article snippet to English", "How do you say 'Thank you' in Japanese?"]
  }
};

export default function App() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [folders, setFolders] = useState<ChatFolder[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStreamingMsg, setIsStreamingMsg] = useState(false);
  const [currentView, setCurrentView] = useState<'chat' | 'settings' | 'profile'>('chat');
  const [selectedMode, setSelectedMode] = useState<ChatMode>('general');
  const { theme, setTheme } = useTheme();
  
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<{ mimeType: string; data: string; name: string }[]>([]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mainScrollRef = useRef<HTMLElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const isAutoScrollEnabled = useRef(true);

  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isTuningOpen, setIsTuningOpen] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem('nexus_language') || 'en');
  const t = UI_STRINGS[language] || UI_STRINGS.en;

  useEffect(() => {
    localStorage.setItem('nexus_language', language);
  }, [language]);

  // Authentication and initial chat loading
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setIsSyncing(true);
        // Ensure profile exists
        const existingProfile = await loadUserProfileFromCloud(currentUser.uid);
        if (!existingProfile) {
          await saveUserProfileToCloud({
            uid: currentUser.uid,
            displayName: currentUser.displayName || 'Nexus User',
            email: currentUser.email || '',
            photoURL: currentUser.photoURL || '',
            updatedAt: Date.now(),
            role: 'user'
          });
        }
        const [cloudChats, cloudSnippets, cloudFolders] = await Promise.all([
          loadChatsFromCloud(currentUser),
          loadSnippetsFromCloud(currentUser),
          loadFoldersFromCloud(currentUser)
        ]);
        setIsSyncing(false);
        setSnippets(cloudSnippets);
        setFolders(cloudFolders);
        if (cloudChats.length > 0) {
           setChats(cloudChats);
           saveChats(cloudChats);
           if (!activeChatId) setActiveChatId(cloudChats[0].id);
        } else {
           const loaded = loadChats();
           setChats(loaded);
           if (loaded.length === 0) createNewChat();
           else setActiveChatId(loaded[0].id);
        }
        saveFolders(cloudFolders);
      } else {
        const loaded = loadChats();
        const loadedFolders = loadFolders();
        setChats(loaded);
        setFolders(loadedFolders);
        if (loaded.length === 0) createNewChat();
        else setActiveChatId(loaded[0].id);
      }
    });

    return () => unsubscribe();
  }, []);

  // Scroll listener to toggle auto-scroll
  const handleScroll = () => {
    const el = mainScrollRef.current;
    if (!el) return;
    
    // Check if we are near the bottom (within 50px)
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    isAutoScrollEnabled.current = isAtBottom;
    setShowScrollBottom(!isAtBottom);
  };

  const saveAndSetChats = (newChats: ChatSession[]) => {
    setChats(newChats);
    saveChats(newChats);
    // Sync to cloud if user is logged in
    if (user && newChats.length > 0) {
      // Find the active chat or the latest modified chat to sync (naive sync for prototype)
      const chatToSync = newChats.find(c => c.id === activeChatId) || newChats[0];
      syncChatToCloud(user, chatToSync);
    }
  };

  const createNewChat = () => {
    setCurrentView('chat');
    const newChat: ChatSession = {
      id: uuidv4(),
      title: 'New Chat',
      messages: [],
      updatedAt: Date.now(),
    };
    saveAndSetChats([newChat, ...chats]);
    setActiveChatId(newChat.id);
  };

  const deleteChat = (id: string) => {
    const newChats = chats.filter(c => c.id !== id);
    setChats(newChats); // avoid syncing the deleted chat array as normal update
    saveChats(newChats);
    if (user) {
      deleteChatFromCloud(user, id);
    }
    
    if (activeChatId === id) {
      setActiveChatId(newChats.length > 0 ? newChats[0].id : null);
      if (newChats.length === 0) createNewChat();
    }
  };

  const activeChat = chats.find(c => c.id === activeChatId);
  const activeModeConfig = CHAT_MODES[selectedMode];

  const scrollToBottom = (force = false) => {
    if (force || isAutoScrollEnabled.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeChat?.messages, isStreamingMsg]);

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsGenerating(false);
      setIsStreamingMsg(false);
    }
  };

  const executeSend = async (messages: Message[], chatId: string, contentForTitleGen?: string, isWebSearchEnabled = false) => {
    setIsGenerating(true);
    setIsStreamingMsg(true);
    
    // Auto title generation
    if (contentForTitleGen) {
      generateTitle(contentForTitleGen).then(title => {
        setChats(prev => {
          const updated = prev.map(c => c.id === chatId ? { ...c, title } : c);
          saveChats(updated);
          return updated;
        });
      });
    }

    const aiMsgId = uuidv4();
    let aiResponse = '';
    
    let currentChats = [...chats];
    const updateChatsState = (tempRes: string) => {
      setChats(prev => prev.map(c => 
        c.id === chatId ? {
           ...c,
           messages: [
             ...messages,
             { id: aiMsgId, role: 'model', content: tempRes, timestamp: Date.now() } as Message
           ]
        } : c
      ));
    };
    
    try {
      abortControllerRef.current = new AbortController();
      const currentLanguageLabel = LANGUAGES.find(l => l.code === language)?.label || 'English';
      const languageContext = `\n\n[USER PREFERRED LANGUAGE]: ${currentLanguageLabel}. All responses MUST be in ${currentLanguageLabel} unless specifically asked otherwise.`;
      
      const stream = streamChat(
        messages, 
        (activeChat?.config?.customSystemPrompt || activeModeConfig.prompt) + languageContext, 
        undefined, 
        isWebSearchEnabled,
        { temperature: activeChat?.config?.temperature }
      );
      
      const updateInterval = setInterval(() => {
        if (aiResponse) updateChatsState(aiResponse);
      }, 50);

      for await (const chunk of stream) {
        if (abortControllerRef.current.signal.aborted) break;
        aiResponse += chunk;
      }

      clearInterval(updateInterval);

      setChats(prev => {
        const finalChats = prev.map(c => 
          c.id === chatId ? {
            ...c,
            messages: [
              ...messages,
              { id: aiMsgId, role: 'model', content: aiResponse, timestamp: Date.now() } as Message
            ],
            updatedAt: Date.now()
          } : c
        );
        saveChats(finalChats);
        return finalChats;
      });
      
    } catch (error: any) {
      console.error(error);
      if (error?.name !== 'AbortError') {
        setChats(prev => {
          const finalChats = prev.map(c => 
            c.id === chatId ? {
              ...c,
              messages: [
                ...messages,
                { id: aiMsgId, role: 'model', content: "An error occurred while generating the response. Please try again.", timestamp: Date.now() } as Message
              ]
            } : c
          );
          saveChats(finalChats);
          return finalChats;
        });
      }
    } finally {
      setIsGenerating(false);
      setIsStreamingMsg(false);
    }
  };

  const handleSend = async (content: string, isWebSearchEnabled = false, attachments: { mimeType: string; data: string; name: string }[] = []) => {
    if (!activeChat) return;

    const userMsgId = uuidv4();
    const newMessages = [
      ...activeChat.messages,
      { id: userMsgId, role: 'user', content, timestamp: Date.now(), attachments } as Message
    ];

    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, messages: newMessages, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);

    setTimeout(() => scrollToBottom(true), 10);
    await executeSend(newMessages, activeChat.id, newMessages.length === 1 ? content : undefined, isWebSearchEnabled);
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (!activeChat) return;

    const messageIndex = activeChat.messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return;

    // Preserve history up to edited message, update content, discard everything after
    const updatedMessages = activeChat.messages.slice(0, messageIndex).concat([
      { ...activeChat.messages[messageIndex], content: newContent, timestamp: Date.now() } as Message
    ]);

    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, messages: updatedMessages, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);

    setTimeout(() => scrollToBottom(true), 10);
    await executeSend(updatedMessages, activeChat.id);
  };

  const handleRegenerate = async () => {
    if (!activeChat || activeChat.messages.length < 2) return;
    
    // Find the last user message
    const lastUserIndex = [...activeChat.messages].reverse().findIndex(m => m.role === 'user');
    if (lastUserIndex === -1) return;
    
    const actualIndex = activeChat.messages.length - 1 - lastUserIndex;
    const messagesUpToLastUser = activeChat.messages.slice(0, actualIndex + 1);

    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, messages: messagesUpToLastUser, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);

    setTimeout(() => scrollToBottom(true), 10);
    await executeSend(messagesUpToLastUser, activeChat.id);
  };

  const handleRestoreChat = (messageId: string) => {
    if (!activeChat) return;
    if (!confirm("Are you sure you want to restore the chat to this point? All subsequent messages will be deleted.")) return;
    
    const messageIndex = activeChat.messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return;
    
    const messagesUpToPoint = activeChat.messages.slice(0, messageIndex + 1);

    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, messages: messagesUpToPoint, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
  };

  const handleToggleFavorite = (messageId: string) => {
    if (!activeChat) return;
    const updatedMessages = activeChat.messages.map(m => 
      m.id === messageId ? { ...m, isFavorite: !m.isFavorite } : m
    );
    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, messages: updatedMessages, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
  };

  const handleUpdateConfig = (config: Partial<ChatSession['config']>) => {
    if (!activeChat) return;
    const updatedChats = chats.map(c => 
      c.id === activeChat.id ? { ...c, config: { ...c.config, ...config }, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
  };

  const handleTogglePinChat = (id: string) => {
    const updatedChats = chats.map(c => 
      c.id === id ? { ...c, isPinned: !c.isPinned, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
  };

  const handleMoveChatToFolder = (chatId: string, folderId: string | null) => {
    const updatedChats = chats.map(c => 
      c.id === chatId ? { ...c, folderId, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
  };

  const handleCreateFolder = async (name: string) => {
    const newFolder: ChatFolder = {
      id: uuidv4(),
      name,
      createdAt: Date.now()
    };
    const newFolders = [newFolder, ...folders];
    setFolders(newFolders);
    saveFolders(newFolders);
    if (user) {
      await saveFolderToCloud(user, newFolder);
    }
  };

  const handleDeleteFolder = async (id: string) => {
    const newFolders = folders.filter(f => f.id !== id);
    setFolders(newFolders);
    saveFolders(newFolders);
    
    // Unassign folder from chats
    const updatedChats = chats.map(c => 
      c.folderId === id ? { ...c, folderId: undefined, updatedAt: Date.now() } : c
    );
    saveAndSetChats(updatedChats);
    
    if (user) {
      await deleteFolderFromCloud(user, id);
    }
  };

  const handleShareChat = () => {
    if (!activeChat) return;
    const shareableText = `Checkout this conversation on Nexus Assistants:\n\n${activeChat.title}\n\n${activeChat.messages.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')}`;
    navigator.clipboard.writeText(shareableText);
    alert('Full chat transcript copied to clipboard! You can now paste and share it.');
  };

  const handleSaveSnippet = async (code: string, language: string) => {
    if (!user) {
      alert("Please sign in to save snippets to your library.");
      return;
    }

    const newSnippet: Snippet = {
      id: uuidv4(),
      title: code.split('\n')[0].substring(0, 50).trim() || 'Untitled Snippet',
      code,
      language,
      createdAt: Date.now()
    };

    setSnippets(prev => [newSnippet, ...prev]);
    await saveSnippetToCloud(user, newSnippet);
  };

  const handleDeleteSnippet = async (id: string) => {
    if (!user) return;
    setSnippets(prev => prev.filter(s => s.id !== id));
    await deleteSnippetFromCloud(user, id);
  };

  return (
    <div className="flex h-screen w-full flex-col md:flex-row bg-white dark:bg-[#0A0A0A] text-gray-900 dark:text-gray-100 font-sans overflow-hidden">
      <Sidebar
        chats={chats}
        folders={folders}
        activeChatId={activeChatId}
        onSelectChat={setActiveChatId}
        onNewChat={createNewChat}
        onDeleteChat={deleteChat}
        onTogglePinChat={handleTogglePinChat}
        onMoveChatToFolder={handleMoveChatToFolder}
        onCreateFolder={handleCreateFolder}
        onDeleteFolder={handleDeleteFolder}
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        currentView={currentView}
        onSetView={setCurrentView}
        user={user}
        onLogin={loginWithGoogle}
        onLogout={logout}
        isSyncing={isSyncing}
        language={language}
        setLanguage={setLanguage}
      />

      {currentView === 'settings' ? (
        <Settings theme={theme} setTheme={setTheme} onBack={() => setCurrentView('chat')} language={language} />
      ) : currentView === 'profile' ? (
        <Profile user={user} onBack={() => setCurrentView('chat')} />
      ) : !user ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-8 bg-gray-50/50 dark:bg-transparent relative">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_120%,rgba(79,70,229,0.1),transparent_50%)]" />
          <div className="max-w-md w-full space-y-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mx-auto w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-indigo-500/20 mb-8"
            >
              <Hexagon size={40} className="fill-white/20" />
            </motion.div>
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
                {language === 'km' ? 'សូមចូលប្រើប្រាស់' : 'Sign in to Nexus'}
              </h1>
              <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed">
                {language === 'km' 
                  ? 'សូមចុះឈ្មោះចូលជាមុនសិន ដើម្បីចាប់ផ្តើមជជែកជាមួយជំនួយការវៃឆ្លាតរបស់យើង និងប្រើប្រាស់មុខងារពិសេសៗជាច្រើនទៀត។' 
                  : 'Welcome! Please sign in to start chatting with our AI assistants and unlock personalized features, cloud sync, and more.'}
              </p>
            </div>
            
            <div className="pt-4">
              <button 
                onClick={loginWithGoogle}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 text-gray-900 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 font-semibold py-4 px-6 rounded-2xl transition-all border border-gray-200 dark:border-gray-700 shadow-xl shadow-black/5 active:scale-[0.98]"
              >
                <img src="https://www.google.com/favicon.ico" className="w-5 h-5 rounded-full" alt="Google" />
                {language === 'km' ? 'បន្តជាមួយ Google' : 'Continue with Google'}
              </button>
            </div>
            
            <div className="flex items-center gap-4 py-2">
              <div className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Nexus Intelligence</span>
              <div className="h-px flex-1 bg-gray-200 dark:bg-gray-800" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col h-full overflow-hidden relative futuristic-mesh grid-pattern">
          {/* Animated Background Orbs */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none z-[-1] opacity-50 dark:opacity-30">
            <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] rounded-full bg-indigo-500/20 blur-[120px] animate-pulse" />
            <div className="absolute top-[20%] -right-[10%] w-[35%] h-[35%] rounded-full bg-purple-500/10 blur-[100px] animate-pulse [animation-delay:2s]" />
            <div className="absolute -bottom-[10%] left-[20%] w-[30%] h-[30%] rounded-full bg-blue-500/10 blur-[90px] animate-pulse [animation-delay:4s]" />
          </div>

          {/* Mobile Header */}
          <header className="flex md:hidden h-14 items-center justify-between border-b border-gray-200 dark:border-gray-800 bg-white/80 dark:bg-gray-900/50 backdrop-blur px-4 z-10 relative">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors p-1"
            >
              <PanelLeft size={22} />
            </button>
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-gray-100">
              <Hexagon size={16} className="text-indigo-600 dark:text-indigo-400 fill-indigo-600/20 dark:fill-indigo-400/20" />
              Nexus Assistants
            </div>
            <div className="flex items-center gap-1">
              <LanguagePicker currentLang={language} onLanguageChange={setLanguage} />
              <button 
                onClick={createNewChat}
                className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors p-1"
              >
                <Plus size={22} />
              </button>
            </div>
          </header>

          <main 
            ref={mainScrollRef} 
            onScroll={handleScroll} 
            className="flex-1 overflow-y-auto scroll-smooth w-full relative z-0 group/main"
          >
            <AnimatePresence>
              {isTuningOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="fixed top-20 right-6 w-[320px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl z-40 p-5"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2 text-sm uppercase tracking-wide">
                      <Sliders size={16} className="text-indigo-500" />
                      AI Tuning
                    </h3>
                    <button onClick={() => setIsTuningOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                      <X size={18} />
                    </button>
                  </div>
                  
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Temperature</label>
                        <span className="text-xs font-mono text-indigo-500 font-bold">{activeChat?.config?.temperature ?? 0.7}</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="1" step="0.1" 
                        value={activeChat?.config?.temperature ?? 0.7}
                        onChange={(e) => handleUpdateConfig({ temperature: parseFloat(e.target.value) })}
                        className="w-full h-1.5 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                      <div className="flex justify-between mt-1 text-[10px] text-gray-400 italic">
                        <span>Precise</span>
                        <span>Creative</span>
                      </div>
                    </div>
                    
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-2">System Instructions</label>
                      <textarea 
                        value={activeChat?.config?.customSystemPrompt ?? ''}
                        onChange={(e) => handleUpdateConfig({ customSystemPrompt: e.target.value })}
                        placeholder="e.g. Always respond in bullet points, be sarcastic, etc."
                        className="w-full bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl p-3 text-xs min-h-[100px] outline-none focus:border-indigo-500 transition-colors placeholder:text-gray-500"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {activeChat?.messages.length! > 0 && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 opacity-0 group-hover/main:opacity-100 transition-opacity w-[90%] sm:w-max max-w-[calc(100%-2rem)] overflow-x-auto pb-2 scrollbar-none scroll-smooth">
                <button
                  onClick={handleShareChat}
                  className="flex shrink-0 items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 text-[10px] sm:text-xs font-medium bg-white/40 dark:bg-gray-800/40 backdrop-blur-md border border-white/20 dark:border-gray-700/50 rounded-lg shadow-sm hover:bg-white/60 dark:hover:bg-gray-700/60 text-gray-700 dark:text-gray-300 transition-all font-mono tracking-tighter whitespace-nowrap"
                  title="Share Chat"
                >
                  <Share size={12} className="sm:w-[13px] sm:h-[13px]" /> SHARE
                </button>
                <button
                  onClick={() => setIsTuningOpen(!isTuningOpen)}
                  className={cn(
                    "flex shrink-0 items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-1.5 text-[10px] sm:text-xs font-medium rounded-lg shadow-sm transition-all backdrop-blur-md font-mono tracking-tighter whitespace-nowrap",
                    isTuningOpen 
                      ? "bg-indigo-600/90 text-white border-transparent" 
                      : "bg-white/40 dark:bg-gray-800/40 border border-white/20 dark:border-gray-700/50 text-gray-700 dark:text-gray-300 hover:bg-white/60 dark:hover:bg-gray-700/60"
                  )}
                  title="AI Tuning"
                >
                  <Sliders size={12} className="sm:w-[13px] sm:h-[13px]" /> TUNE
                </button>
              </div>
            )}
            {activeChat?.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-start pt-10 md:pt-20 p-6 md:p-8 text-center text-gray-500 dark:text-gray-400 max-w-4xl mx-auto w-full">
                
                {/* Mode Selector */}
                <div className="mb-6 md:mb-8 w-full sm:w-auto bg-white/40 dark:bg-gray-900/20 p-1.5 rounded-2xl border border-gray-100 dark:border-gray-800/40 grid grid-cols-2 sm:flex sm:flex-row justify-center shadow-sm backdrop-blur-sm gap-1 sm:gap-1.5 translate-y-0 hover:-translate-y-0.5 transition-transform duration-300">
                  {(Object.keys(CHAT_MODES) as ChatMode[]).map((mode) => {
                    const ModeIcon = CHAT_MODES[mode].icon;
                    const isActive = selectedMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => setSelectedMode(mode)}
                        className={cn(
                          "flex items-center justify-center gap-1.5 py-2 sm:py-1.5 px-2 sm:px-4 rounded-xl text-xs sm:text-[13px] font-medium transition-all duration-200 select-none whitespace-nowrap",
                          isActive 
                            ? "bg-white text-gray-900 dark:bg-gray-800 dark:text-white shadow-sm ring-1 ring-gray-200/80 dark:ring-gray-700/50" 
                            : "text-gray-500 hover:text-gray-900 hover:bg-gray-200/60 dark:text-gray-500 dark:hover:text-gray-200 dark:hover:bg-gray-800/40"
                        )}
                      >
                        <ModeIcon size={14} className={cn("shrink-0", isActive ? "text-indigo-600 dark:text-indigo-400" : "opacity-70 dark:opacity-60")} />
                        <span className="truncate">{CHAT_MODES[mode].label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="mb-5 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-transparent dark:from-indigo-500/30 dark:to-transparent p-4 border border-indigo-100/50 dark:border-indigo-500/30 shadow-[0_0_40px_-15px_rgba(79,70,229,0.3)] relative overflow-hidden group backdrop-blur-md">
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-indigo-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                  <Hexagon className="h-10 w-10 text-indigo-600 dark:text-indigo-400 fill-indigo-600/10 dark:fill-indigo-400/10 relative z-10 animate-pulse" strokeWidth={1.5} />
                </div>
                <h2 className="mb-1.5 text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-400">Nexus Intelligence</h2>
                <p className="max-w-md text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-8 font-medium">
                  {activeModeConfig.id === 'general' && "Empowering your workflow with high-precision artificial intelligence."}
                  {activeModeConfig.id === 'code' && "Architecting the future through intelligent code generation and refactoring."}
                  {activeModeConfig.id === 'summarize' && "Distilling complexity into actionable insights with professional speed."}
                  {activeModeConfig.id === 'translate' && "Bridging global boundaries with contextual and localized neural translation."}
                </p>
                
                <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
                  {activeModeConfig.suggestions.map((suggestion, i) => (
                    <button
                      key={i}
                      onClick={() => handleSend(suggestion)}
                      className="rounded-xl border border-gray-200 dark:border-gray-800/80 bg-white dark:bg-gray-900/40 px-3.5 py-2 text-[13px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white transition-all text-left shadow-sm select-none"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pb-40 pt-2 md:pt-4">
                {activeChat?.messages.map((msg, index) => {
                  const isLast = index === activeChat.messages.length - 1;
                  return (
                    <ChatMessage 
                      key={msg.id} 
                      message={msg} 
                      isStreaming={isLast && isStreamingMsg && msg.role === 'model'} 
                      isLatestAiMessage={isLast && msg.role === 'model'}
                      onRegenerate={handleRegenerate}
                      onEdit={(newContent) => handleEditMessage(msg.id, newContent)}
                      onFavorite={() => handleToggleFavorite(msg.id)}
                      onRestore={() => handleRestoreChat(msg.id)}
                      isCodeMode={selectedMode === 'code'}
                      onSaveSnippet={selectedMode === 'code' ? handleSaveSnippet : undefined}
                    />
                  );
                })}
                {isGenerating && (!activeChat?.messages.length || activeChat.messages[activeChat.messages.length - 1].role === 'user') && (
                  <div className="flex gap-4 px-4 py-8 md:px-6 md:py-10 mx-auto max-w-4xl animate-in fade-in slide-in-from-bottom-2 duration-300">
                     <div className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-xl border bg-white border-gray-100 dark:bg-gray-800 dark:border-gray-700 shadow-sm animate-avatar-glow">
                        <BotIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-400 animate-pulse" />
                     </div>
                     <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2 text-xs font-medium text-gray-400 italic">
                           <Sparkles size={12} className="animate-spin text-indigo-500" />
                           {language === 'km' ? 'កំពុងគិត...' : 'Thinking...'}
                        </div>
                     </div>
                  </div>
                )}
                <div ref={messagesEndRef} className="h-4" />
              </div>
            )}
          </main>

          <AnimatePresence>
            {isLibraryOpen && (
              <div className="absolute inset-0 z-50 flex items-center justify-center p-4 md:p-10 pointer-events-none">
                <div className="w-full max-w-2xl h-full max-h-[600px] pointer-events-auto">
                  <SnippetLibrary
                    snippets={snippets}
                    onClose={() => setIsLibraryOpen(false)}
                    onDelete={handleDeleteSnippet}
                    onSelect={(s) => {
                      setInput(prev => prev ? `${prev}\n\n${s.code}` : s.code);
                      setIsLibraryOpen(false);
                      // Scroll input into view/focus is handled by useEffect in ChatInput usually
                    }}
                  />
                </div>
              </div>
            )}
          </AnimatePresence>
          
          <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-white via-white/95 dark:from-[#0A0A0A] dark:via-[#0A0A0A]/95 to-transparent pt-12 pb-2">
            {showScrollBottom && (
              <button 
                onClick={() => scrollToBottom(true)}
                className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white text-gray-700 hover:text-gray-900 border border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:text-white dark:border-gray-700 shadow-xl opacity-90 hover:opacity-100 transition-all z-20 focus:outline-none p-2 rounded-full"
                aria-label="Scroll to bottom"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 5v14M19 12l-7 7-7-7" />
                </svg>
              </button>
            )}
            <ChatInput 
              input={input}
              setInput={setInput}
              attachments={attachments}
              setAttachments={setAttachments}
              onSend={handleSend} 
              isGenerating={isGenerating} 
              onStop={() => abortControllerRef.current?.abort()} 
            />
          </div>
        </div>
      )}
    </div>
  );
}
