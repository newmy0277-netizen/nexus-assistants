import React from 'react';
import { Shield, Key, Moon, Bell, Database, MonitorSmartphone, Info, ArrowLeft } from 'lucide-react';
import { Theme } from '../hooks/useTheme';
import { UI_STRINGS } from '../constants';

interface SettingsProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  onBack: () => void;
  language: string;
}

export function Settings({ theme, setTheme, onBack, language }: SettingsProps) {
  const t = UI_STRINGS[language] || UI_STRINGS.en;
  
  return (
    <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#0A0A0A] text-gray-900 dark:text-gray-200">
      <div className="max-w-4xl mx-auto p-6 md:p-10">
        <div className="flex items-center gap-3 mb-6">
          <button 
            onClick={onBack}
            className="p-2 -ml-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all group"
            aria-label="Go back"
          >
            <ArrowLeft className="group-hover:-translate-x-1 transition-transform" />
          </button>
          <span className="text-sm font-medium text-gray-400 dark:text-gray-500">{t.back}</span>
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2 tracking-tight">{t.settings}</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-10 text-sm">Manage your application preferences and configuration.</p>
        
        <div className="space-y-8">
          
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-500 mb-4 px-1">{t.account}</h2>
            <div className="bg-white dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-indigo-50 dark:bg-gray-800 rounded-lg">
                    <Key size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 dark:text-gray-200">API Key</div>
                    <div className="text-sm text-gray-500">Gemini API Key configuration</div>
                  </div>
                </div>
                <div className="text-sm text-green-600 dark:text-green-400 font-medium px-3 py-1 bg-green-100 dark:bg-green-400/10 rounded-full border border-green-200 dark:border-green-400/20">
                  Configured
                </div>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-900/30 text-sm text-gray-600 dark:text-gray-400">
                <p>Your API key is securely injected by AI Studio at runtime from user secrets. It is never exposed to the client interface.</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-500 mb-4 px-1">{t.application}</h2>
            <div className="bg-white dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800 gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-indigo-50 dark:bg-gray-800 rounded-lg">
                    <MonitorSmartphone size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 dark:text-gray-200">{t.theme}</div>
                    <div className="text-sm text-gray-500">Appearance of the app</div>
                  </div>
                </div>
                <select 
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as Theme)}
                  className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm rounded-lg px-3 py-2 text-gray-900 dark:text-white outline-none focus:border-indigo-500 transition-colors cursor-pointer w-full sm:w-auto"
                >
                  <option value="system">System Default</option>
                  <option value="dark">Dark Mode</option>
                  <option value="light">Light Mode</option>
                </select>
              </div>
              
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-indigo-50 dark:bg-gray-800 rounded-lg">
                    <Database size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 dark:text-gray-200">Chat History</div>
                    <div className="text-sm text-gray-500">Manage your local conversation data</div>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    if (window.confirm('Are you sure you want to delete all chat history? This cannot be undone.')) {
                      localStorage.removeItem('copilot_chats');
                      window.location.reload();
                    }
                  }}
                  className="px-4 py-2 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 rounded-lg text-sm font-medium bg-red-50 hover:bg-red-100 dark:bg-transparent dark:hover:bg-red-500/10 transition-colors"
                >
                  {t.clear_data}
                </button>
              </div>
            </div>
          </section>
          
          <section>
            <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-500/20 rounded-2xl flex gap-4 items-start shadow-inner">
              <Info className="text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" size={20} />
              <div className="text-sm text-indigo-900 dark:text-indigo-200/80 leading-relaxed">
                <strong>Nexus Assistants</strong> is a cutting-edge demonstration of generative AI integrations utilizing the Gemini 3.1 Pro model. Chat data is stored locally in your browser to ensure absolute privacy and fast page loads.
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}
