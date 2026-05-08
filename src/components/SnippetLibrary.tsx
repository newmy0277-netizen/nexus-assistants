import React, { useState } from 'react';
import { Search, Trash2, Copy, Check, Clock, Code, X } from 'lucide-react';
import { Snippet } from '../lib/storage';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface SnippetLibraryProps {
  snippets: Snippet[];
  onDelete: (id: string) => void;
  onClose: () => void;
  onSelect: (snippet: Snippet) => void;
}

export function SnippetLibrary({ snippets, onDelete, onClose, onSelect }: SnippetLibraryProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredSnippets = snippets.filter(s => 
    s.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.language.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCopy = (snippet: Snippet) => {
    navigator.clipboard.writeText(snippet.code);
    setCopiedId(snippet.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="flex flex-col h-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-xl overflow-hidden"
    >
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 rounded-lg">
            <Code size={18} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <h2 className="font-semibold text-gray-900 dark:text-white">Code Library</h2>
        </div>
        <button 
          onClick={onClose}
          className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-full text-gray-500 transition-colors"
        >
          <X size={20} />
        </button>
      </div>

      <div className="p-4 bg-white dark:bg-gray-900">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search snippets..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 dark:bg-gray-800 border-none rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all dark:text-gray-200"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filteredSnippets.length === 0 ? (
          <div className="text-center py-10">
            <div className="inline-flex p-4 bg-gray-100 dark:bg-gray-800 rounded-full mb-3">
              <Code size={30} className="text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">No snippets found</p>
          </div>
        ) : (
          filteredSnippets.map((snippet) => (
            <div 
              key={snippet.id}
              className="group relative bg-gray-50 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700/50 rounded-xl p-3 hover:border-indigo-500/30 transition-all cursor-pointer"
              onClick={() => onSelect(snippet)}
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1">{snippet.title}</h3>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded uppercase font-bold tracking-wider italic">
                      {snippet.language}
                    </span>
                    <span className="text-[10px] text-gray-400 flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(snippet.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(snippet);
                    }}
                    className="p-1.5 hover:bg-white dark:hover:bg-gray-700 rounded-lg text-gray-500 hover:text-gray-900 dark:hover:text-white transition-all"
                  >
                    {copiedId === snippet.id ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(snippet.id);
                    }}
                    className="p-1.5 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg text-gray-500 hover:text-red-500 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <pre className="text-[11px] font-mono text-gray-500 dark:text-gray-400 bg-gray-100/50 dark:bg-gray-900/50 p-2 rounded-lg overflow-hidden line-clamp-3">
                {snippet.code}
              </pre>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}
