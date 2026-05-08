import { useState, useRef, useEffect, isValidElement, cloneElement, ReactElement } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '../lib/storage';
import { cn } from '../lib/utils';
import { Bot as BotIcon, User, Copy, Check, RotateCcw, Wand2, Volume2, Square, BookmarkPlus, Edit2, X, CheckCircle, Star, FileText, History, Eye, Play } from 'lucide-react';
import { synthesizeSpeech, playBase64PCM } from '../services/gemini';
import mermaid from 'mermaid';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, PieChart, Pie, Cell } from 'recharts';

// Initialize mermaid
mermaid.initialize({
  startOnLoad: true,
  theme: 'dark',
  securityLevel: 'loose',
  fontFamily: 'Inter, system-ui, sans-serif',
});

function Mermaid({ chart }: { chart: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current && chart) {
      try {
        mermaid.contentLoaded();
        mermaid.render('mermaid-' + Math.random().toString(36).substr(2, 9), chart).then(({ svg }) => {
          if (ref.current) ref.current.innerHTML = svg;
        });
      } catch (e) {
        console.error('Mermaid rendering failed:', e);
      }
    }
  }, [chart]);

  return <div ref={ref} className="bg-white/5 p-4 rounded-xl my-4 overflow-x-auto flex justify-center" />;
}

function DataChart({ data, type = 'bar' }: { data: any[], type?: 'bar' | 'line' | 'pie' }) {
  if (!data || !data.length) return null;
  
  const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#84cc16', '#22c55e', '#06b6d4', '#3b82f6'];
  const keys = Object.keys(data[0]).filter(k => k !== 'name' && k !== 'label');

  return (
    <div className="w-full h-[300px] bg-white/5 p-4 rounded-xl my-4 shadow-inner">
      <ResponsiveContainer width="100%" height="100%">
        {type === 'bar' ? (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
            <XAxis dataKey={data[0].name ? 'name' : 'label'} stroke="#ffffff40" fontSize={12} />
            <YAxis stroke="#ffffff40" fontSize={12} />
            <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px' }} />
            <Legend />
            {keys.map((key, i) => (
              <Bar key={key} dataKey={key} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} />
            ))}
          </BarChart>
        ) : type === 'line' ? (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
            <XAxis dataKey={data[0].name ? 'name' : 'label'} stroke="#ffffff40" fontSize={12} />
            <YAxis stroke="#ffffff40" fontSize={12} />
            <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px' }} />
            <Legend />
            {keys.map((key, i) => (
              <Line key={key} type="monotone" dataKey={key} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
            ))}
          </LineChart>
        ) : (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey={keys[0]}
              nameKey={data[0].name ? 'name' : 'label'}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px' }} />
            <Legend />
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

// Wrap code blocks to add a copy and format button
function CodeWrapper({ children, isCodeMode, onSaveSnippet, ...props }: any) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formattedCode, setFormattedCode] = useState<string | null>(null);
  const [isFormatting, setIsFormatting] = useState(false);
  const textRef = useRef<HTMLPreElement>(null);

  const handleCopyCode = () => {
    if (textRef.current) {
      navigator.clipboard.writeText(formattedCode || textRef.current.innerText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveSnippet = () => {
    if (textRef.current && onSaveSnippet) {
      let lang = 'text';
      if (isValidElement(children) && (children.props as any)?.className) {
        const match = /language-(\w+)/.exec((children.props as any).className);
        if (match) lang = match[1];
      }
      
      const code = formattedCode || textRef.current.innerText;
      onSaveSnippet(code, lang);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const handlePreviewPreview = () => {
    const codeToPreview = formattedCode || textRef.current?.innerText || '';
    let isHtml = false;
    
    if (isValidElement(children) && (children.props as any)?.className) {
      const match = /language-(\w+)/.exec((children.props as any).className);
      if (match && match[1] === 'html') isHtml = true;
    }
    
    const htmlContent = isHtml 
      ? codeToPreview 
      : `<!DOCTYPE html><html><head><style>body{font-family:monospace;padding:20px;white-space:pre-wrap;}</style></head><body>${codeToPreview.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</body></html>`;
      
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  };

  const handleFormatCode = async () => {
    if (!textRef.current || isFormatting) return;
    
    try {
      setIsFormatting(true);
      const codeToFormat = formattedCode || textRef.current.innerText;
      
      const prettier = await import("prettier/standalone");
      const babelPlugin = await import("prettier/plugins/babel");
      const estreePlugin = await import("prettier/plugins/estree");
      const typescriptPlugin = await import("prettier/plugins/typescript");
      const htmlPlugin = await import("prettier/plugins/html");
      const cssPlugin = await import("prettier/plugins/postcss");

      let langClass = '';
      if (isValidElement(children) && (children.props as any)?.className) {
         langClass = (children.props as any).className;
      }

      let parser = 'babel';
      let plugins: any[] = [babelPlugin, estreePlugin];

      if (langClass.includes('-ts') || langClass.includes('-typescript')) {
         parser = 'typescript';
         plugins = [typescriptPlugin, estreePlugin];
      } else if (langClass.includes('-html')) {
         parser = 'html';
         plugins = [htmlPlugin];
      } else if (langClass.includes('-css') || langClass.includes('-scss')) {
         parser = 'css';
         plugins = [cssPlugin];
      } else if (langClass.includes('-json')) {
         parser = 'json';
         plugins = [babelPlugin, estreePlugin];
      } else if (langClass.includes('-py') || langClass.includes('-python')) {
         // Prettier doesn't support Python natively in browser without plugin-python
         setIsFormatting(false);
         return; 
      }

      const formatted = await prettier.format(codeToFormat, {
        parser,
        plugins,
        semi: true,
        singleQuote: true
      });
      
      setFormattedCode(formatted);
    } catch (e) {
      console.error("Failed to format code:", e);
    } finally {
      setIsFormatting(false);
    }
  };

  // Replace text inside the child <code> tag if formattedCode exists
  const renderContent = () => {
    if (formattedCode && isValidElement(children)) {
      return cloneElement(children as ReactElement, {}, formattedCode);
    }
    return children;
  };

  return (
    <div className="relative group/code my-6 border border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50 dark:bg-[#0d0d0d] shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-gray-100 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-800/80">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 font-mono">Code</span>
        <div className="flex items-center gap-1">
          <button
            onClick={handlePreviewPreview}
            className="p-1.5 flex items-center gap-1.5 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-md text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-all shadow-sm"
            title="Preview Code"
          >
            <Play className="h-3.5 w-3.5" />
            <span className="text-xs">Preview</span>
          </button>
          {isCodeMode && (
            <button
              onClick={handleFormatCode}
              disabled={isFormatting}
              className="p-1.5 flex items-center gap-1.5 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-md text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-all shadow-sm disabled:opacity-50"
              title="Format code with Prettier"
            >
              <Wand2 className={cn("h-3.5 w-3.5", isFormatting && "animate-pulse text-indigo-400")} />
              <span className="text-xs">{isFormatting ? 'Formatting...' : 'Format'}</span>
            </button>
          )}
          <button
            onClick={handleCopyCode}
            className="p-1.5 flex items-center gap-1.5 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-md text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-all shadow-sm"
            title="Copy code"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-green-500 dark:text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="text-xs">{copied ? 'Copied!' : 'Copy'}</span>
          </button>
          {onSaveSnippet && (
            <button
              onClick={handleSaveSnippet}
              className="p-1.5 flex items-center gap-1.5 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-md text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-all shadow-sm"
              title="Save to Library"
            >
              {saved ? <Check className="h-3.5 w-3.5 text-green-500 dark:text-green-400" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
              <span className="text-xs">{saved ? 'Saved!' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>
      <pre ref={textRef} className="p-4 overflow-x-auto max-w-full text-[13px] leading-relaxed text-gray-800 dark:text-gray-200" {...props}>
        {renderContent()}
      </pre>
    </div>
  );
}

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onEdit?: (newContent: string) => void;
  onFavorite?: () => void;
  onRestore?: () => void;
  isLatestAiMessage?: boolean;
  isCodeMode?: boolean;
  onSaveSnippet?: (code: string, language: string) => void;
}

export function ChatMessage({ message, isStreaming, onRegenerate, onEdit, onFavorite, onRestore, isLatestAiMessage, isCodeMode, onSaveSnippet }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(message.content);
  const audioRef = useRef<{ stop: () => void } | null>(null);
  const editInputRef = useRef<HTMLTextAreaElement>(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEdit = () => {
    setIsEditing(true);
    setEditedContent(message.content);
    setTimeout(() => editInputRef.current?.focus(), 50);
  };

  const handleSaveEdit = () => {
    if (editedContent.trim() !== '' && editedContent !== message.content) {
      onEdit?.(editedContent);
    }
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedContent(message.content);
  };

  const handlePlayAudio = async () => {
    if (isPlaying) {
      audioRef.current?.stop();
      setIsPlaying(false);
      return;
    }

    try {
      setIsLoadingAudio(true);
      const audioData = await synthesizeSpeech(message.content);
      if (audioData) {
        setIsPlaying(true);
        audioRef.current = playBase64PCM(audioData, () => setIsPlaying(false));
      } else {
        alert("Failed to generate speech. Please try again.");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to generate speech.");
    } finally {
      setIsLoadingAudio(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15, x: isUser ? 5 : -5 }}
      animate={{ opacity: 1, y: 0, x: 0 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className={cn(
        'group flex w-full gap-4 px-4 py-8 md:px-6 md:py-10 mx-auto max-w-4xl',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <div className={cn(
        'flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-xl border transition-all duration-200',
        isUser 
          ? 'bg-indigo-50 border-indigo-100 dark:bg-indigo-500/10 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 shadow-sm' 
          : cn(
              'bg-white border-gray-100 dark:bg-gray-800 dark:border-gray-700 shadow-sm',
              isStreaming && 'animate-avatar-glow bg-transparent border-transparent'
            )
      )}>
        {isUser ? <User className="h-5 w-5" /> : <BotIcon className={cn("h-5 w-5 text-indigo-600 dark:text-indigo-400", isStreaming && "animate-pulse")} />}
      </div>
      
      <div className={cn(
        'relative flex w-full flex-col gap-2 min-w-0',
        isUser ? 'items-end' : 'items-start'
      )}>
        <div className={cn(
          'prose dark:prose-invert prose-p:leading-relaxed prose-pre:p-0 max-w-none break-words w-full transition-all duration-300',
          isUser 
            ? 'bg-indigo-50/50 dark:bg-indigo-500/5 text-gray-900 dark:text-white px-5 py-3 rounded-2xl rounded-tr-sm inline-block w-fit max-w-[85%] border border-indigo-100/30 dark:border-indigo-500/10 shadow-sm' 
            : 'bg-white/40 dark:bg-gray-800/20 border border-gray-100/50 dark:border-gray-800/40 px-5 py-4 rounded-2xl rounded-tl-sm w-full text-gray-900 dark:text-gray-200 shadow-sm hover:shadow-md'
        )}>
          {!isUser ? (
            <div className="markdown-body w-full overflow-x-hidden">
              <Markdown 
                remarkPlugins={[remarkGfm]}
                components={{
                  pre({ node, ...props }) {
                    return <CodeWrapper isCodeMode={isCodeMode} onSaveSnippet={onSaveSnippet} {...props} />
                  },
                  code({ node, className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '');
                    return !match ? (
                      <code className="bg-amber-50 text-amber-600 border border-amber-200/60 dark:bg-amber-500/10 dark:text-amber-300 font-mono text-[0.875em] rounded-md px-1.5 py-0.5 whitespace-pre-wrap break-words dark:border-amber-500/20 shadow-sm" {...props}>
                        {children}
                      </code>
                    ) : (
                      <SyntaxHighlighter
                        style={vscDarkPlus as any}
                        language={match[1]}
                        PreTag="div"
                        customStyle={{ margin: 0, padding: 0, background: 'transparent' }}
                        {...props}
                      >
                        {String(children).replace(/\n$/, '')}
                      </SyntaxHighlighter>
                    )
                  }
                }}
              >
                {message.content + (isStreaming ? ' \u2588' : '')}
              </Markdown>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {message.attachments && message.attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {message.attachments.map((att, i) => (
                    <div key={i} className="flex flex-col gap-1 items-start max-w-[200px]">
                      {att.mimeType.startsWith('image/') ? (
                        <div className="rounded-lg overflow-hidden border border-indigo-400/30">
                          <img src={`data:${att.mimeType};base64,${att.data}`} alt="attachment" className="max-h-[150px] object-cover" />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl bg-gray-100 dark:bg-gray-800 px-3 py-2 text-sm border border-gray-200 dark:border-gray-800 w-full group/file hover:border-indigo-400 transition-colors">
                          <div className="p-1.5 bg-indigo-500/10 rounded-lg">
                            <FileText size={16} className="text-indigo-500" />
                          </div>
                          <span className="truncate text-xs font-semibold text-gray-700 dark:text-gray-300">{att.name || 'Attachment'}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {isEditing ? (
                <div className="flex flex-col gap-2 w-full min-w-[200px] md:min-w-[400px]">
                  <textarea
                    ref={editInputRef}
                    value={editedContent}
                    onChange={(e) => setEditedContent(e.target.value)}
                    className="w-full bg-indigo-700 border border-indigo-400/40 rounded-xl p-3 text-sm text-white placeholder-indigo-300/50 focus:outline-none focus:ring-2 focus:ring-white/30 resize-none min-h-[100px] shadow-inner"
                    placeholder="Edit your message..."
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        handleSaveEdit();
                      }
                      if (e.key === 'Escape') {
                        handleCancelEdit();
                      }
                    }}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleCancelEdit}
                      className="px-3 py-1.5 rounded-lg bg-indigo-800/50 hover:bg-indigo-800 text-xs text-indigo-100 transition-all flex items-center gap-1.5 border border-indigo-400/20"
                    >
                      <X size={14} /> Cancel
                    </button>
                    <button
                      onClick={handleSaveEdit}
                      className="px-4 py-1.5 rounded-lg bg-white text-indigo-600 hover:bg-indigo-50 text-xs font-bold transition-all flex items-center gap-1.5 shadow-lg shadow-indigo-900/40"
                    >
                      <CheckCircle size={14} /> Save & Resend
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                <Markdown 
                  remarkPlugins={[remarkGfm]}
                  components={{
                    code({ node, inline, className, children, ...props }: any) {
                      const match = /language-(\w+)/.exec(className || '');
                      const lang = match ? match[1] : '';
                      
                      if (lang === 'mermaid') {
                        return <Mermaid chart={String(children).replace(/\n$/, '')} />;
                      }
                      
                      if (lang === 'chart' || lang === 'json-chart') {
                        try {
                          const dataItems = JSON.parse(String(children));
                          return <DataChart data={dataItems.data} type={dataItems.type} />;
                        } catch (e) {
                          return <code>{children}</code>;
                        }
                      }

                      return !inline ? (
                        <CodeWrapper isCodeMode={isCodeMode} onSaveSnippet={onSaveSnippet} {...props}>
                          <SyntaxHighlighter
                            style={vscDarkPlus as any}
                            language={lang}
                            PreTag="div"
                            customStyle={{ margin: 0, padding: 0, background: 'transparent' }}
                            {...props}
                          >
                            {String(children).replace(/\n$/, '')}
                          </SyntaxHighlighter>
                        </CodeWrapper>
                      ) : (
                        <code className={cn("px-1.5 py-0.5 bg-amber-50 border border-amber-200/60 text-amber-600 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300 rounded text-sm font-mono shadow-sm", className)} {...props}>
                          {children}
                        </code>
                      );
                    }
                  }}
                >
                  {message.content}
                </Markdown>
              </div>
              )}
            </div>
          )}
        </div>
        
        {isUser && !isEditing && !isStreaming && (
          <div className="flex items-center gap-2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={onFavorite}
              className={cn(
                "flex items-center gap-1.5 text-xs transition-colors px-2 py-1 rounded-md",
                message.isFavorite 
                  ? "text-yellow-500 bg-yellow-500/10" 
                  : "text-gray-400 dark:text-gray-500 hover:text-yellow-500 dark:hover:text-yellow-400"
              )}
              title={message.isFavorite ? "Unfavorite" : "Favorite"}
            >
              <Star size={13} className={message.isFavorite ? "fill-yellow-500" : ""} />
              {message.isFavorite ? 'Favorited' : 'Favorite'}
            </button>
            <button
              onClick={handleEdit}
              className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors px-2 py-1 rounded-md"
              title="Edit message"
            >
              <Edit2 size={13} />
              Edit
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors px-2 py-1 rounded-md"
              title="Copy message"
            >
              {copied ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {onRestore && (
              <button
                onClick={onRestore}
                className="flex items-center gap-1.5 text-xs text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors px-2 py-1 rounded-md"
                title="Restore chat to this message"
              >
                <History size={13} />
                Restore
              </button>
            )}
          </div>
        )}

        {!isUser && !isStreaming && (
          <div className="flex items-center gap-2 mt-2 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={onFavorite}
              className={cn(
                "flex items-center gap-1.5 text-xs transition-colors px-2 py-1.5 rounded-md",
                message.isFavorite 
                  ? "text-yellow-500 bg-yellow-500/10" 
                  : "text-gray-500 dark:text-gray-400 hover:text-yellow-500 dark:hover:text-yellow-400 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-700/50"
              )}
            >
              <Star size={13} className={message.isFavorite ? "fill-yellow-500" : ""} />
              {message.isFavorite ? 'Favorited' : 'Favorite'}
            </button>
            <button
              onClick={handlePlayAudio}
              disabled={isLoadingAudio}
              className={cn(
                "flex items-center gap-1.5 text-xs transition-colors px-2 py-1.5 rounded-md",
                isPlaying 
                  ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-700/50",
                isLoadingAudio && "opacity-50 cursor-not-allowed"
              )}
            >
              {isPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-3.5 w-3.5" />}
              {isLoadingAudio ? 'Loading...' : isPlaying ? 'Stop' : 'Listen'}
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-700/50 px-2 py-1.5 rounded-md"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-green-500 dark:text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {onRestore && (
              <button
                onClick={onRestore}
                className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-700/50 px-2 py-1.5 rounded-md"
                title="Restore chat to this message"
              >
                <History className="h-3.5 w-3.5" />
                Restore
              </button>
            )}
            {isLatestAiMessage && onRegenerate && (
              <button
                onClick={onRegenerate}
                className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors bg-gray-100 hover:bg-gray-200 dark:bg-gray-800/50 dark:hover:bg-gray-700/50 px-2 py-1.5 rounded-md"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
