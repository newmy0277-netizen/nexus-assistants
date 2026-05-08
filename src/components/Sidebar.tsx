import React from "react";
import {
  Plus,
  MessageSquare,
  Trash2,
  PanelLeftClose,
  PanelLeft,
  Settings,
  Hexagon,
  Cloud,
  LogIn,
  LogOut,
  Search,
  Star,
  Folder,
  FolderPlus,
  Pin,
  PinOff,
  MoreVertical,
  ChevronRight,
  ChevronDown,
  FolderInput,
} from "lucide-react";
import { ChatSession, ChatFolder } from "../lib/storage";
import { cn } from "../lib/utils";
import { User } from "firebase/auth";
import { LanguagePicker } from "./LanguagePicker";
import { UI_STRINGS } from "../constants";

interface SidebarProps {
  chats: ChatSession[];
  folders: ChatFolder[];
  activeChatId: string | null;
  onSelectChat: (id: string | null) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  onTogglePinChat: (id: string) => void;
  onMoveChatToFolder: (chatId: string, folderId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onDeleteFolder: (id: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  currentView: "chat" | "settings" | "profile";
  onSetView: (view: "chat" | "settings" | "profile") => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
  isSyncing: boolean;
  language: string;
  setLanguage: (lang: string) => void;
}

export function Sidebar({
  chats,
  folders,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onTogglePinChat,
  onMoveChatToFolder,
  onCreateFolder,
  onDeleteFolder,
  isOpen,
  setIsOpen,
  currentView,
  onSetView,
  user,
  onLogin,
  onLogout,
  isSyncing,
  language,
  setLanguage,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = React.useState(false);
  const [expandedFolders, setExpandedFolders] = React.useState<
    Record<string, boolean>
  >({});
  const [showNewFolderInput, setShowNewFolderInput] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [activeMenuChat, setActiveMenuChat] = React.useState<string | null>(
    null,
  );

  const t = UI_STRINGS[language] || UI_STRINGS.en;

  const toggleFolder = (id: string) => {
    setExpandedFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim());
      setNewFolderName("");
      setShowNewFolderInput(false);
    }
  };

  // Filter and Search chats
  const filteredChats = chats.filter((chat) => {
    const matchesSearch =
      chat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      chat.messages.some((m) =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase()),
      );

    if (showFavoritesOnly) {
      return matchesSearch && chat.messages.some((m) => m.isFavorite);
    }
    return matchesSearch;
  });

  const pinnedChats = filteredChats
    .filter((c) => c.isPinned)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const unpinnedChats = filteredChats.filter((c) => !c.isPinned);

  const folderChatsGrouped = folders.reduce(
    (acc, folder) => {
      acc[folder.id] = unpinnedChats
        .filter((c) => c.folderId === folder.id)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      return acc;
    },
    {} as Record<string, ChatSession[]>,
  );

  const rootChats = unpinnedChats
    .filter((c) => !c.folderId)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const ChatItem = ({ chat }: { chat: ChatSession }) => (
    <div
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors cursor-pointer",
        activeChatId === chat.id && currentView === "chat"
          ? "bg-indigo-50 text-indigo-700 dark:bg-gray-800 dark:text-white"
          : "text-gray-600 hover:bg-gray-200 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800/50 dark:hover:text-gray-200",
      )}
      onClick={() => {
        onSetView("chat");
        onSelectChat(chat.id);
      }}
    >
      <MessageSquare size={16} className="shrink-0" />
      <div className="truncate flex-1 text-left">{chat.title}</div>
      {chat.isPinned && <Pin size={12} className="text-indigo-500 shrink-0" />}

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onTogglePinChat(chat.id);
          }}
          className="p-1 text-gray-500 hover:text-indigo-600 transition-colors"
          title={chat.isPinned ? "Unpin" : "Pin"}
        >
          {chat.isPinned ? <PinOff size={14} /> : <Pin size={14} />}
        </button>
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActiveMenuChat(activeMenuChat === chat.id ? null : chat.id);
            }}
            className="p-1 text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <MoreVertical size={14} />
          </button>

          {activeMenuChat === chat.id && (
            <div className="fixed sm:absolute right-0 mt-1 w-48 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-[60] py-1">
              <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-gray-400 border-b border-gray-100 dark:border-gray-800">
                Move to
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveChatToFolder(chat.id, null);
                  setActiveMenuChat(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <Folder size={14} /> Root
              </button>
              {folders.map((f) => (
                <button
                  key={f.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveChatToFolder(chat.id, f.id);
                    setActiveMenuChat(null);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  <Folder size={14} /> {f.name}
                </button>
              ))}
              <div className="h-px bg-gray-100 dark:bg-gray-800 my-1" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteChat(chat.id);
                  setActiveMenuChat(null);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => {
            setIsOpen(false);
            setActiveMenuChat(null);
          }}
        />
      )}

      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-gray-50 border-r border-gray-200 dark:bg-gray-950 dark:border-gray-800 transition-transform duration-300 md:relative translate-x-0",
          !isOpen &&
            "-translate-x-full md:translate-x-0 md:w-0 md:border-0 md:opacity-0",
        )}
      >
        {isOpen && (
          <div className="flex h-16 items-center justify-between px-4 mt-2">
            <button
              onClick={() => setIsOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-200 text-gray-500 hover:text-gray-900 dark:hover:bg-gray-800 dark:text-gray-400 dark:hover:text-white transition-colors md:hidden"
            >
              <PanelLeftClose size={20} />
            </button>
            <div
              className="flex items-center gap-3 px-2 font-bold text-gray-900 dark:text-gray-100 hidden md:flex cursor-pointer"
              onClick={() => {
                onSetView("chat");
                onSelectChat(null);
              }}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 shadow-sm shadow-indigo-500/20">
                <Hexagon size={18} className="text-white fill-white/20" />
              </div>
              <span className="text-lg tracking-tight">Nexus</span>
            </div>
            <div className="flex items-center gap-1">
              <LanguagePicker
                currentLang={language}
                onLanguageChange={setLanguage}
                className="hidden md:block"
              />
              <button
                onClick={() => setIsOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-gray-200 text-gray-500 hover:text-gray-900 dark:hover:bg-gray-800 dark:text-gray-400 dark:hover:text-white transition-colors hidden md:flex"
              >
                <PanelLeftClose size={20} />
              </button>
            </div>
          </div>
        )}

        {isOpen && (
          <div className="p-3 space-y-2">
            <button
              onClick={() => {
                onSetView("chat");
                onNewChat();
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-gray-200 bg-white text-gray-900 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 px-3 py-3 text-sm font-medium dark:text-white dark:hover:bg-gray-700 transition-colors shadow-sm"
            >
              <Plus size={18} />
              {t.new_chat}
            </button>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  placeholder="Search chats..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg py-1.5 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
              <button
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                className={cn(
                  "p-2 rounded-lg border transition-colors",
                  showFavoritesOnly
                    ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-500"
                    : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300",
                )}
                title="Filter by favorites"
              >
                <Star
                  size={14}
                  className={showFavoritesOnly ? "fill-current" : ""}
                />
              </button>
            </div>
          </div>
        )}

        {isOpen && (
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 pt-0">
            <div className="space-y-4">
              {/* Pinned Chats */}
              {pinnedChats.length > 0 && (
                <div>
                  <div className="px-3 pb-2 pt-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                    <Pin size={10} /> Pinned
                  </div>
                  <div className="space-y-1">
                    {pinnedChats.map((chat) => (
                      <ChatItem key={chat.id} chat={chat} />
                    ))}
                  </div>
                </div>
              )}

              {/* Folders */}
              <div className="space-y-1">
                <div className="px-3 pb-2 pt-2 flex items-center justify-between group/foldertitle">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    Folders
                  </div>
                  <button
                    onClick={() => setShowNewFolderInput(true)}
                    className="opacity-0 group-hover/foldertitle:opacity-100 p-1 text-gray-400 hover:text-indigo-500 transition-opacity"
                    title="New Folder"
                  >
                    <FolderPlus size={14} />
                  </button>
                </div>

                {showNewFolderInput && (
                  <div className="px-3 py-2 animate-in slide-in-from-top-1 duration-200">
                    <input
                      autoFocus
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCreateFolder();
                        if (e.key === "Escape") setShowNewFolderInput(false);
                      }}
                      onBlur={() =>
                        !newFolderName && setShowNewFolderInput(false)
                      }
                      placeholder="Folder name..."
                      className="w-full bg-white dark:bg-gray-900 border border-indigo-200 dark:border-indigo-500/30 rounded-lg px-2 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                )}

                {folders.map((folder) => (
                  <div key={folder.id} className="space-y-0.5">
                    <div
                      className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer group/folder"
                      onClick={() => toggleFolder(folder.id)}
                    >
                      {expandedFolders[folder.id] ? (
                        <ChevronDown size={14} className="text-gray-400" />
                      ) : (
                        <ChevronRight size={14} className="text-gray-400" />
                      )}
                      <Folder size={14} className="text-indigo-500 shrink-0" />
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300 flex-1 truncate">
                        {folder.name}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteFolder(folder.id);
                        }}
                        className="opacity-0 group-hover/folder:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-opacity"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    {expandedFolders[folder.id] && (
                      <div className="pl-4 space-y-1 animate-in slide-in-from-left-1 duration-200">
                        {folderChatsGrouped[folder.id]?.map((chat) => (
                          <ChatItem key={chat.id} chat={chat} />
                        ))}
                        {folderChatsGrouped[folder.id]?.length === 0 && (
                          <div className="px-4 py-2 text-[10px] text-gray-400 italic">
                            Empty folder
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Recent / Unfoldered */}
              <div>
                <div className="px-3 pb-2 pt-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  Recent
                </div>
                <div className="space-y-1">
                  {rootChats.map((chat) => (
                    <ChatItem key={chat.id} chat={chat} />
                  ))}
                </div>
              </div>

              {filteredChats.length === 0 && (
                <div className="px-3 py-4 text-sm text-gray-500 text-center">
                  No results found
                </div>
              )}
            </div>
          </div>
        )}

        {isOpen && (
          <div className="border-t border-gray-200 dark:border-gray-800 p-3 space-y-1">
            {user ? (
              <div
                onClick={() => onSetView("profile")}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-sm mb-2 cursor-pointer transition-all border",
                  currentView === "profile"
                    ? "bg-indigo-50 border-indigo-200 dark:bg-indigo-500/10 dark:border-indigo-500/30"
                    : "bg-gray-50 dark:bg-gray-800/50 border-transparent hover:bg-gray-100 dark:hover:bg-gray-800",
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  <img
                    src={
                      user.photoURL ||
                      `https://ui-avatars.com/api/?name=${user.email}`
                    }
                    className="w-6 h-6 rounded-full"
                    alt="avatar"
                  />
                  <div className="flex flex-col truncate">
                    <span
                      className={cn(
                        "font-medium truncate text-xs",
                        currentView === "profile"
                          ? "text-indigo-700 dark:text-indigo-400"
                          : "text-gray-900 dark:text-white",
                      )}
                    >
                      {user.displayName || user.email}
                    </span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Cloud
                        size={10}
                        className={
                          isSyncing
                            ? "text-indigo-500 animate-pulse"
                            : "text-green-500"
                        }
                      />
                      {isSyncing ? "Syncing..." : "Synced"}
                    </span>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onLogout();
                  }}
                  className="text-gray-500 hover:text-red-500 transition-colors p-1"
                  title="Logout"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button
                onClick={onLogin}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10 mb-2"
              >
                <LogIn size={18} />
                {t.sign_in}
              </button>
            )}
            <button
              onClick={() => onSetView("settings")}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                currentView === "settings"
                  ? "bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-white"
                  : "text-gray-600 hover:bg-gray-200 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white",
              )}
            >
              <Settings size={18} />
              {t.settings}
            </button>
          </div>
        )}
      </div>

      {/* Button to open sidebar if closed */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed left-4 top-4 z-40 hidden md:flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-gray-900 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:text-white shadow-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          <PanelLeft size={20} />
        </button>
      )}
    </>
  );
}
