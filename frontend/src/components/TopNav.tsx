import React, { useState } from 'react';
import { Menu, Search, Bell } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Link } from 'react-router-dom';
import NotificationDropdown from './NotificationDropdown';
import SearchPalette from './SearchPalette';

interface TopNavProps {
  onMenuClick: () => void;
  title?: string;
  projectEmoji?: string;
  projectColor?: string;
}

interface Notification {
  id: string;
  type: string;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
}

export const TopNav: React.FC<TopNavProps> = ({ 
  onMenuClick, 
  title, 
  projectEmoji, 
  projectColor 
}) => {
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: notifications } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications');
      return res.data;
    },
    refetchInterval: 30000 // refetch every 30s as fallback
  });

  const unreadCount = notifications?.filter(n => !n.read).length || 0;

  // React to Cmd+K shortcut
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="md:hidden p-2 hover:bg-bg border border-transparent hover:border-border text-muted hover:text-primary transition-all"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Project Details Title */}
          {title ? (
            <div className="flex items-center gap-2">
              {projectEmoji && <span className="text-xl select-none">{projectEmoji}</span>}
              <h2 className="font-heading font-bold text-sm tracking-wide text-primary">{title}</h2>
              {projectColor && (
                <span 
                  className="w-2.5 h-2.5 ml-1 border border-border" 
                  style={{ backgroundColor: projectColor }}
                />
              )}
            </div>
          ) : (
            <h2 className="font-heading font-bold text-sm tracking-wide text-primary">WORKSPACE HOME</h2>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Global Search trigger */}
          <button
            onClick={() => setIsSearchOpen(true)}
            className="hidden sm:flex items-center gap-8 bg-bg border border-border hover:border-accent/40 px-3 py-1.5 text-xs text-muted hover:text-primary transition-all font-mono"
          >
            <div className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-muted/60" />
              <span>Search tasks...</span>
            </div>
            <kbd className="bg-card border border-border/80 px-1 py-0.5 text-[10px] text-muted/40 font-mono">
              Ctrl+K
            </kbd>
          </button>

          <button
            onClick={() => setIsSearchOpen(true)}
            className="sm:hidden p-2 hover:bg-bg border border-transparent hover:border-border text-muted hover:text-primary transition-all"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Notifications bell icon */}
          <div className="relative">
            <button
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              className={`p-2 border transition-all hover:bg-bg ${
                isNotifOpen 
                  ? 'border-accent text-accent bg-accent/5' 
                  : 'border-transparent text-muted hover:text-primary hover:border-border'
              }`}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-accent text-white font-mono font-bold text-[9px] flex items-center justify-center border border-card">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <NotificationDropdown 
                notifications={notifications || []} 
                onClose={() => setIsNotifOpen(false)} 
              />
            )}
          </div>
        </div>
      </header>

      {/* Cmd+K Search Modal */}
      {isSearchOpen && (
        <SearchPalette onClose={() => setIsSearchOpen(false)} />
      )}
    </>
  );
};
export default TopNav;
