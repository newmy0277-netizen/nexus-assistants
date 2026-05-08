import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDocs, deleteDoc, writeBatch, query, where, getDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ChatSession, Message, Snippet, ChatFolder } from './storage';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const loginWithGoogle = async () => {
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error: any) {
    if (error?.message?.includes('auth/unauthorized-domain')) {
      alert(`The domain ${window.location.hostname} is not authorized in Firebase.\n\nTo fix this: Go to Firebase Console -> Authentication -> Settings -> Authorized domains, and add this domain.`);
    } else {
      console.error('Error signing in with Google', error);
      alert('Error signing in with Google: ' + (error?.message || 'Unknown error'));
    }
  }
};

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Error signing out', error);
  }
};

export const saveSnippetToCloud = async (user: User, snippet: Snippet) => {
  if (!user) return;
  try {
    const snippetRef = doc(db, 'snippets', snippet.id);
    await setDoc(snippetRef, {
      userId: user.uid,
      title: snippet.title,
      code: snippet.code,
      language: snippet.language,
      createdAt: snippet.createdAt
    });
  } catch (error) {
    console.error('Failed to save snippet to cloud', error);
  }
};

export const deleteSnippetFromCloud = async (user: User, snippetId: string) => {
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'snippets', snippetId));
  } catch (error) {
    console.error('Failed to delete snippet from cloud', error);
  }
};

export const loadSnippetsFromCloud = async (user: User): Promise<Snippet[]> => {
  if (!user) return [];
  try {
    const snippetsQuery = query(collection(db, 'snippets'), where('userId', '==', user.uid));
    const snippetsSnapshot = await getDocs(snippetsQuery);
    const snippets: Snippet[] = [];
    
    snippetsSnapshot.forEach((doc) => {
      const data = doc.data();
      snippets.push({
        id: doc.id,
        title: data.title,
        code: data.code,
        language: data.language,
        createdAt: data.createdAt
      });
    });

    return snippets.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error('Failed to load snippets from cloud', error);
    return [];
  }
};

export const saveFolderToCloud = async (user: User, folder: ChatFolder) => {
  if (!user) return;
  try {
    const folderRef = doc(db, 'folders', folder.id);
    await setDoc(folderRef, {
      userId: user.uid,
      name: folder.name,
      createdAt: folder.createdAt
    });
  } catch (error) {
    console.error('Failed to save folder to cloud', error);
  }
};

export const deleteFolderFromCloud = async (user: User, folderId: string) => {
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'folders', folderId));
  } catch (error) {
    console.error('Failed to delete folder from cloud', error);
  }
};

export const loadFoldersFromCloud = async (user: User): Promise<ChatFolder[]> => {
  if (!user) return [];
  try {
    const foldersQuery = query(collection(db, 'folders'), where('userId', '==', user.uid));
    const foldersSnapshot = await getDocs(foldersQuery);
    return foldersSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as ChatFolder[];
  } catch (error) {
    console.error('Failed to load folders from cloud', error);
    return [];
  }
};

export const syncChatToCloud = async (user: User, chat: ChatSession) => {
  if (!user) return;
  try {
    const chatRef = doc(db, 'chats', chat.id);
    await setDoc(chatRef, {
      userId: user.uid,
      title: chat.title,
      updatedAt: chat.updatedAt,
      isPinned: !!chat.isPinned,
      folderId: chat.folderId || null
    });

    // We use a batch to write messages, limiting to 500 per batch. For chats < 500, this is perfect.
    const batch = writeBatch(db);
    const messagesRef = collection(db, 'chats', chat.id, 'messages');
    
    // To simplify and not delete existing, we just setDoc for all. 
    // For production, you'd calculate diffs if possible.
    chat.messages.forEach((msg) => {
      const msgDoc = doc(messagesRef, msg.id);
      batch.set(msgDoc, {
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        isFavorite: !!msg.isFavorite, // Sync favorite status too
        ...(msg.attachments && { attachments: msg.attachments })
      });
    });

    await batch.commit();
  } catch (error) {
    console.error('Failed to sync chat to cloud', error);
  }
};

export const deleteChatFromCloud = async (user: User, chatId: string) => {
  if (!user) return;
  try {
    await deleteDoc(doc(db, 'chats', chatId));
  } catch (error) {
    console.error('Failed to delete chat from cloud', error);
  }
};

export const loadChatsFromCloud = async (user: User): Promise<ChatSession[]> => {
  if (!user) return [];
  try {
    const chatsQuery = query(collection(db, 'chats'), where('userId', '==', user.uid));
    const chatsSnapshot = await getDocs(chatsQuery);
    const chats: ChatSession[] = [];
    
    for (const chatDoc of chatsSnapshot.docs) {
      const chatData = chatDoc.data();
      const messagesSnapshot = await getDocs(collection(db, 'chats', chatDoc.id, 'messages'));
      
      const messages = messagesSnapshot.docs.map(msgDoc => ({
        id: msgDoc.id,
        ...msgDoc.data()
      })) as Message[];
      
      messages.sort((a, b) => a.timestamp - b.timestamp);
      
      chats.push({
        id: chatDoc.id,
        title: chatData.title,
        updatedAt: chatData.updatedAt,
        isPinned: !!chatData.isPinned,
        folderId: chatData.folderId,
        messages
      });
    }
    
    return chats.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    console.error('Failed to load chats from cloud', error);
    return [];
  }
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  bio?: string;
  location?: string;
  title?: string;
  photoURL?: string;
  updatedAt: number;
  role?: 'admin' | 'user' | 'guest';
}

export const saveUserProfileToCloud = async (profile: UserProfile) => {
  try {
    const profileRef = doc(db, 'profiles', profile.uid);
    await setDoc(profileRef, { ...profile, role: profile.role || 'user' }, { merge: true });
  } catch (error) {
    console.error('Failed to save profile to cloud', error);
  }
};

export const loadUserProfileFromCloud = async (uid: string): Promise<UserProfile | null> => {
  try {
    const profileSnap = await getDoc(doc(db, 'profiles', uid));
    if (profileSnap.exists()) {
      const data = profileSnap.data() as UserProfile;
      return { ...data, role: data.role || 'user' };
    }
    return null;
  } catch (error) {
    console.error('Failed to load profile from cloud', error);
    return null;
  }
};
