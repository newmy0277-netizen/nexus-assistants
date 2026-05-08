import React, { useState, useEffect, useRef } from 'react';
import { User, Mail, MapPin, Briefcase, Calendar, Edit3, Save, X, Camera, ShieldCheck, Zap, Globe } from 'lucide-react';
import { UserProfile, saveUserProfileToCloud, loadUserProfileFromCloud } from '../lib/firebase';
import { User as FirebaseUser } from 'firebase/auth';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

interface ProfileProps {
  user: FirebaseUser | null;
  onBack: () => void;
}

export function Profile({ user, onBack }: ProfileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<UserProfile>({
    uid: user?.uid || '',
    displayName: user?.displayName || 'Nexus User',
    email: user?.email || '',
    photoURL: user?.photoURL || '',
    updatedAt: Date.now(),
    bio: '',
    location: '',
    title: '',
    role: 'user'
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchProfile = async () => {
      const data = await loadUserProfileFromCloud(user.uid);
      if (data) {
        setProfile(data);
      }
      setIsLoading(false);
    };
    fetchProfile();
  }, [user.uid]);

  const handleSave = async () => {
    setIsLoading(true);
    const updatedProfile = { ...profile, updatedAt: Date.now() };
    await saveUserProfileToCloud(updatedProfile);
    setIsEditing(false);
    setIsLoading(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 800000) {
      alert("Image is too large. Please select an image under 800KB for the Matrix memory constraints.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfile(prev => ({ ...prev, photoURL: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const triggerFileSelect = () => {
    if (isEditing) {
      fileInputRef.current?.click();
    }
  };

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-gray-50 dark:bg-black/20">
        <h2 className="text-2xl font-bold mb-4">Unauthorized Access</h2>
        <p className="text-gray-500 mb-6 font-mono">ENCRYPTION MISMATCH: IDENTITY NOT VERIFIED</p>
        <button 
          onClick={onBack}
          className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20"
        >
          RE-ESTABLISH CONNECTION
        </button>
      </div>
    );
  }

  if (isLoading && !isEditing) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white dark:bg-[#0A0A0A]">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 border-4 border-indigo-500/20 rounded-full" />
          <div className="absolute inset-0 border-4 border-t-indigo-600 rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex-1 h-full overflow-y-auto bg-gray-50/50 dark:bg-transparent relative"
    >
      <div className="min-h-full flex flex-col">
        {/* Immersive Header */}
        <div className="h-64 md:h-80 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-indigo-600 to-purple-800" />
          <div className="absolute inset-0 futuristic-mesh opacity-40 mix-blend-overlay" />
          <div className="absolute inset-0 grid-pattern opacity-30" />
          
          <div className="absolute inset-0 bg-gradient-to-t from-gray-50 dark:from-[#0A0A0A] to-transparent" />

          {/* Header Controls */}
          <div className="absolute top-6 left-6 z-30">
            <button 
              onClick={onBack}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-xl border border-white/20 transition-all group"
              title="Go Back"
            >
              <X size={20} className="group-hover:scale-110 transition-transform" />
            </button>
          </div>

          <div className="absolute top-6 right-6 z-30 flex gap-3">
             {isEditing ? (
                <>
                  <button 
                    onClick={() => setIsEditing(false)}
                    className="px-6 py-2.5 rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-all font-bold backdrop-blur-md"
                  >
                    CANCEL
                  </button>
                  <button 
                    onClick={handleSave}
                    className="flex items-center gap-2 px-8 py-2.5 bg-white text-indigo-600 rounded-xl shadow-2xl hover:bg-indigo-50 transition-all font-black uppercase tracking-wider"
                  >
                    <Save size={18} /> SYNC CHANGES
                  </button>
                </>
              ) : (
                <button 
                  onClick={() => setIsEditing(true)}
                  className="flex items-center gap-2 px-8 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl transition-all font-black uppercase tracking-wider backdrop-blur-md"
                >
                  <Edit3 size={18} /> EDIT DATA
                </button>
              )}
          </div>
        </div>

        {/* Profile Content Wrapper */}
        <div className="px-6 md:px-12 lg:px-24 -mt-32 md:-mt-40 pb-20 relative z-20 flex flex-col items-center">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileSelect} 
            accept="image/*" 
            className="hidden" 
          />
          {/* Main Profile Info Card */}
          <div className="w-full max-w-6xl space-y-8">
            <div className="flex flex-col md:flex-row items-center md:items-end gap-8">
              <div 
                className={cn("relative group", isEditing && "cursor-pointer")}
                onClick={triggerFileSelect}
              >
                <div className="w-48 h-48 md:w-56 md:h-56 rounded-[2.5rem] border-8 border-white dark:border-[#0A0A0A] overflow-hidden shadow-[0_32px_64px_-16px_rgba(0,0,0,0.3)] bg-gray-200 dark:bg-gray-800">
                  <img 
                    src={profile.photoURL || `https://ui-avatars.com/api/?name=${profile.displayName}&background=6366f1&color=fff&size=512`} 
                    alt="Profile" 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  {isEditing && (
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex flex-col items-center gap-2">
                        <Camera size={40} className="text-white" />
                        <span className="text-white text-[10px] font-black uppercase tracking-widest">Upload Image</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="absolute -bottom-2 -right-2 p-3 bg-green-500 text-white rounded-2xl shadow-xl border-4 border-white dark:border-[#0A0A0A]">
                  <Zap size={20} fill="white" />
                </div>
              </div>

              <div className="flex-1 text-center md:text-left pb-4">
                {isEditing ? (
                  <div className="mb-4">
                    <input 
                      type="text"
                      value={profile.displayName}
                      onChange={e => setProfile({...profile, displayName: e.target.value})}
                      className="bg-gray-50/10 dark:bg-white/5 border-b-4 border-white dark:border-indigo-500 text-3xl md:text-5xl font-black text-gray-900 dark:text-white outline-none w-full max-w-lg"
                      placeholder="Enter new identity..."
                    />
                    <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-widest mt-2">New Identity Designation</p>
                  </div>
                ) : (
                  <h1 className="text-4xl md:text-6xl font-black text-gray-900 dark:text-white tracking-tight leading-none mb-4">
                    {profile.displayName}
                  </h1>
                )}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
                  {isEditing ? (
                    <div className="flex items-center gap-2 px-4 py-2 bg-indigo-600/10 rounded-full border border-indigo-600/20">
                      <ShieldCheck size={14} className="text-indigo-500" />
                      <select 
                        value={profile.role}
                        onChange={e => setProfile({...profile, role: e.target.value as any})}
                        className="bg-transparent text-xs font-black uppercase tracking-[0.2em] outline-none text-indigo-600 dark:text-indigo-400"
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                        <option value="guest">Guest</option>
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-4 py-2 bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-mono text-xs font-black uppercase tracking-[0.2em] rounded-full border border-indigo-600/20">
                      <ShieldCheck size={14} /> {profile.role?.toUpperCase() || 'USER'}
                    </div>
                  )}
                  <div className="flex items-center gap-2 px-4 py-2 bg-purple-600/10 text-purple-600 dark:text-purple-400 font-mono text-xs font-black uppercase tracking-[0.2em] rounded-full border border-purple-600/20">
                    <Globe size={14} /> Global Access
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Bio & Details */}
              <div className="lg:col-span-2 space-y-8">
                <section className="p-8 md:p-12 rounded-[2.5rem] bg-white dark:bg-gray-900/50 border border-white dark:border-gray-800/50 shadow-xl backdrop-blur-md">
                  <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.3em] mb-8 flex items-center gap-3">
                    <div className="h-1 w-8 bg-indigo-500 rounded-full" /> Narrative
                  </h3>
                  {isEditing ? (
                    <textarea 
                      value={profile.bio}
                      onChange={e => setProfile({...profile, bio: e.target.value})}
                      placeholder="Input your neural narrative..."
                      className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-3xl p-6 text-gray-900 dark:text-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all min-h-[200px] text-lg leading-relaxed"
                    />
                  ) : (
                    <p className="text-gray-800 dark:text-gray-200 leading-relaxed text-xl md:text-2xl font-medium italic opacity-90">
                      "{profile.bio || "The Nexus awaits your neural signature. Initialize your narrative to begin."}"
                    </p>
                  )}
                </section>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  <section className="p-8 rounded-[2.5rem] bg-white dark:bg-gray-900/50 border border-white dark:border-gray-800/50 shadow-lg">
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.3em] mb-4">Functional Role</h3>
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-indigo-500/10 rounded-2xl">
                        <Briefcase size={24} className="text-indigo-500" />
                      </div>
                      <div className="flex flex-col flex-1">
                        {isEditing ? (
                          <input 
                            type="text" 
                            value={profile.title}
                            onChange={e => setProfile({...profile, title: e.target.value})}
                            className="bg-transparent border-none outline-none text-gray-900 dark:text-white font-bold text-lg"
                            placeholder="e.g. System Architect"
                          />
                        ) : (
                          <span className="text-gray-900 dark:text-white font-bold text-xl">{profile.title || "Explorer"}</span>
                        )}
                        <span className="text-[10px] text-gray-500 uppercase font-black tracking-widest mt-0.5">Current Designation</span>
                      </div>
                    </div>
                  </section>
                  
                  <section className="p-8 rounded-[2.5rem] bg-white dark:bg-gray-900/50 border border-white dark:border-gray-800/50 shadow-lg">
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.3em] mb-4">Neural Territory</h3>
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-purple-500/10 rounded-2xl">
                        <MapPin size={24} className="text-purple-500" />
                      </div>
                      <div className="flex flex-col flex-1">
                        {isEditing ? (
                          <input 
                            type="text" 
                            value={profile.location}
                            onChange={e => setProfile({...profile, location: e.target.value})}
                            className="bg-transparent border-none outline-none text-gray-900 dark:text-white font-bold text-lg"
                            placeholder="e.g. Digital Frontier"
                          />
                        ) : (
                          <span className="text-gray-900 dark:text-white font-bold text-xl">{profile.location || "Native Citizen"}</span>
                        )}
                        <span className="text-[10px] text-gray-500 uppercase font-black tracking-widest mt-0.5">Matrix Geolocation</span>
                      </div>
                    </div>
                  </section>
                </div>
              </div>

              {/* Sidebar Stats */}
              <div className="space-y-8">
                <div className="p-8 rounded-[2.5rem] bg-gray-900 text-white shadow-2xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 blur-[60px] rounded-full group-hover:bg-indigo-500/40 transition-colors" />
                  <h3 className="text-xs font-black text-indigo-400 uppercase tracking-[0.3em] mb-8">Metadata</h3>
                  
                  <div className="space-y-8">
                    <div className="flex items-center gap-5">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <Mail size={18} className="text-gray-400" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Signal Source</span>
                        <span className="text-sm font-medium truncate">{profile.email}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <Calendar size={18} className="text-gray-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Entry Cycle</span>
                        <span className="text-sm font-medium">{new Date(profile.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="pt-8 border-t border-white/10">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] text-indigo-400 font-black uppercase tracking-[0.2em]">Sync Status</span>
                        <span className="text-[10px] text-green-400 font-black">99.9% UPTIME</span>
                      </div>
                      <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: "99.9%" }}
                          transition={{ duration: 1.5, ease: "easeOut" }}
                          className="h-full bg-gradient-to-r from-indigo-500 to-purple-500" 
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-8 rounded-[2.5rem] bg-white dark:bg-gray-900/50 border border-white dark:border-gray-800 shadow-xl overflow-hidden">
                   <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mb-6">Capabilities</h3>
                   <div className="flex flex-wrap gap-2.5">
                      {['Neural Sync', 'Data Refraction', 'Quantum Logic', 'Flow State', 'Void Walker'].map(tag => (
                        <span key={tag} className="px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-300 border border-gray-100 dark:border-gray-700/50 transition-colors hover:border-indigo-500/50 cursor-default">
                          {tag.toUpperCase()}
                        </span>
                      ))}
                   </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
