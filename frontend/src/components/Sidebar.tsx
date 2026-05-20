import React from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { 
  LayoutDashboard, 
  FolderKanban, 
  Bell, 
  LogOut, 
  Plus, 
  Settings,
  FolderDot
} from 'lucide-react';

interface Project {
  id: string;
  name: string;
  emoji: string;
  color: string;
  archived: boolean;
}

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, setIsOpen }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const { data: projects } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data;
    }
  });

  const activeProjects = projects?.filter(p => !p.archived) || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-2 text-sm border font-mono transition-all ${
      isActive
        ? 'border-accent bg-accent/10 text-accent font-bold shadow-[2px_2px_0px_0px_rgba(124,111,255,0.1)]'
        : 'border-transparent text-muted hover:text-primary hover:bg-card/50'
    }`;

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 w-64 bg-card border-r border-border flex flex-col z-50 transform md:transform-none transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Logo */}
        <div className="h-16 border-b border-border flex items-center px-6 gap-3">
          <div className="w-8 h-8 bg-accent flex items-center justify-center font-heading font-extrabold text-white text-lg">
            S
          </div>
          <div>
            <h1 className="font-heading font-bold text-base tracking-wider text-primary">SYNTRA</h1>
            <p className="text-[9px] text-muted tracking-widest font-mono">UTILITY WORKSPACE</p>
          </div>
        </div>

        {/* Navigation Link list */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          <div className="text-[10px] text-muted/60 font-mono tracking-widest font-bold px-4 mb-2">
            WORKSPACE
          </div>
          
          <NavLink to="/dashboard" onClick={() => setIsOpen(false)} className={navItemClass}>
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </NavLink>

          <NavLink to="/projects" onClick={() => setIsOpen(false)} className={navItemClass}>
            <FolderKanban className="w-4 h-4" />
            <span>Projects</span>
          </NavLink>

          <NavLink to="/notifications" onClick={() => setIsOpen(false)} className={navItemClass}>
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
          </NavLink>

          {/* Project List Subsection */}
          <div className="pt-6">
            <div className="text-[10px] text-muted/60 font-mono tracking-widest font-bold px-4 mb-2 flex items-center justify-between">
              <span>ACTIVE PROJECTS</span>
              <Link to="/projects/new" onClick={() => setIsOpen(false)} className="hover:text-accent" title="Create New Project">
                <Plus className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-1">
              {activeProjects.length === 0 ? (
                <p className="text-xs text-muted/50 px-4 py-2 italic font-mono">No active projects</p>
              ) : (
                activeProjects.map((p) => (
                  <NavLink
                    key={p.id}
                    to={`/projects/${p.id}`}
                    onClick={() => setIsOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-4 py-1.5 text-xs font-mono transition-all border ${
                        isActive
                          ? 'border-l-accent border-y-transparent border-r-transparent bg-accent/5 text-primary font-bold'
                          : 'border-transparent text-muted hover:text-primary hover:bg-card/30'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span>{p.emoji}</span>
                      <span className="truncate">{p.name}</span>
                    </div>
                    <span 
                      className="w-1.5 h-1.5 shrink-0" 
                      style={{ backgroundColor: p.color }}
                    />
                  </NavLink>
                ))
              )}
            </div>
          </div>
        </nav>

        {/* User Card bottom strip */}
        <div className="p-4 border-t border-border bg-bg/50">
          <div className="flex items-center gap-3">
            <img
              className="w-10 h-10 border border-border bg-card object-cover"
              src={user?.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || '')}&background=7C6FFF&color=fff`}
              alt={user?.name}
            />
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-primary truncate font-mono">{user?.name}</h4>
              <p className="text-[10px] text-muted truncate font-mono">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 border border-transparent hover:border-border hover:bg-card text-muted hover:text-danger transition-all"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
