export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  isFavorite?: boolean;
  attachments?: {
    mimeType: string;
    data: string; // Base64 encoded data
    name: string;
  }[];
}

export interface ChatFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
  isPinned?: boolean;
  folderId?: string | null;
  config?: {
    temperature?: number;
    customSystemPrompt?: string;
  };
}

export interface Snippet {
  id: string;
  title: string;
  code: string;
  language: string;
  createdAt: number;
}

const STORAGE_KEY = 'copilot_chats';
const FOLDERS_KEY = 'copilot_folders';

export function loadChats(): ChatSession[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Failed to load chats from localStorage', e);
    return [];
  }
}

export function saveChats(chats: ChatSession[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch (e) {
    console.error('Failed to save chats to localStorage', e);
  }
}

export function loadFolders(): ChatFolder[] {
  try {
    const data = localStorage.getItem(FOLDERS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    console.error('Failed to load folders from localStorage', e);
    return [];
  }
}

export function saveFolders(folders: ChatFolder[]) {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
  } catch (e) {
    console.error('Failed to save folders to localStorage', e);
  }
}
