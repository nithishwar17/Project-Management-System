import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../services/api';
import AppShell from '../components/AppShell';
import { useAuthStore } from '../store/authStore';
import { 
  FolderPlus, 
  Trash2, 
  Archive, 
  Settings, 
  Users, 
  UserPlus, 
  Plus, 
  Grid3X3,
  Calendar,
  ExternalLink
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Project {
  id: string;
  name: string;
  description: string | null;
  color: string;
  emoji: string;
  archived: boolean;
  createdAt: string;
  members: {
    role: string;
    user: { id: string; name: string; email: string; avatarUrl: string | null };
  }[];
}

export const Projects: React.FC = () => {
  const queryClient = useQueryClient();
  const [inviteEmails, setInviteEmails] = useState<Record<string, string>>({});
  const [isInviteOpen, setIsInviteOpen] = useState<Record<string, boolean>>({});

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: async () => {
      const res = await api.get('/projects');
      return res.data;
    }
  });

  const inviteMutation = useMutation({
    mutationFn: async ({ projectId, email }: { projectId: string; email: string }) => {
      await api.post(`/projects/${projectId}/members/invite`, { email });
    },
    onSuccess: (_, variables) => {
      toast.success(`Invitation sent to ${variables.email}!`);
      setInviteEmails(prev => ({ ...prev, [variables.projectId]: '' }));
      setIsInviteOpen(prev => ({ ...prev, [variables.projectId]: false }));
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Failed to send invitation.');
    }
  });

  const archiveMutation = useMutation({
    mutationFn: async ({ projectId, archive }: { projectId: string; archive: boolean }) => {
      await api.patch(`/projects/${projectId}`, { archived: archive });
    },
    onSuccess: (_, variables) => {
      toast.success(variables.archive ? 'Project archived' : 'Project restored');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await api.delete(`/projects/${projectId}`);
    },
    onSuccess: () => {
      toast.success('Project deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });

  const currentUser = useAuthStore(state => state.user);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-heading font-extrabold text-xl tracking-wide text-primary">
              WORKSPACES
            </h1>
            <p className="text-xs text-muted font-mono mt-1">
              MANAGE AND ACCESS YOUR TEAM BOARDS.
            </p>
          </div>
          <Link
            to="/projects/new"
            className="brutalist-btn text-xs font-bold"
          >
            <FolderPlus className="w-4 h-4" />
            <span>INITIALIZE PROJECT</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-muted font-mono">LOADING PROJECTS LIST...</div>
        ) : !projects || projects.length === 0 ? (
          <div className="p-16 text-center text-muted italic font-mono bg-card border border-dashed border-border flex flex-col items-center justify-center gap-4">
            <p>No project workspaces found. Get started by creating your first workspace.</p>
            <Link to="/projects/new" className="brutalist-btn text-xs font-bold">
              CREATE A PROJECT
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {projects.map((p) => {
              const myRole = p.members.find(m => m.user.id === currentUser?.id)?.role || 'member';
              const canAdmin = myRole === 'owner' || myRole === 'admin';

              return (
                <div
                  key={p.id}
                  className={`brutalist-card flex flex-col justify-between p-5 min-h-[220px] ${
                    p.archived ? 'opacity-60 grayscale' : ''
                  }`}
                >
                  <div>
                    {/* Header */}
                    <div className="flex justify-between items-start gap-4">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl select-none">{p.emoji}</span>
                        <div>
                          <Link
                            to={`/projects/${p.id}`}
                            className="font-heading font-bold text-base text-primary hover:text-accent hover:underline break-words block"
                          >
                            {p.name}
                          </Link>
                          <span className="text-[9px] font-mono text-muted/60 uppercase">
                            ROLE: {myRole}
                          </span>
                        </div>
                      </div>
                      <span 
                        className="w-3.5 h-3.5 border border-border" 
                        style={{ backgroundColor: p.color }}
                      />
                    </div>

                    {/* Description */}
                    <p className="text-xs text-muted font-mono mt-4 mb-5 line-clamp-2 h-8 leading-relaxed">
                      {p.description || 'No description provided.'}
                    </p>
                  </div>

                  <div>
                    {/* Members stack & actions */}
                    <div className="flex items-center justify-between border-t border-border pt-4 text-[10px] font-mono">
                      <div className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-muted/50" />
                        <span className="text-muted/80">{p.members.length} MEMBERS</span>
                      </div>

                      <div className="flex items-center gap-1">
                        {/* Invite button */}
                        {canAdmin && !p.archived && (
                          <div className="relative">
                            <button
                              onClick={() => setIsInviteOpen(prev => ({ ...prev, [p.id]: !prev[p.id] }))}
                              className="p-1.5 border border-border hover:border-accent hover:bg-accent/5 text-muted hover:text-accent"
                              title="Invite Member"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </button>

                            {isInviteOpen[p.id] && (
                              <>
                                <div className="fixed inset-0 z-40" onClick={() => setIsInviteOpen(prev => ({ ...prev, [p.id]: false }))} />
                                <div className="absolute right-0 bottom-full mb-2 w-64 bg-card border border-border p-3 shadow-lg z-50">
                                  <label className="block text-[8px] text-muted font-bold tracking-widest mb-1.5">
                                    INVITE MEMBER (EMAIL)
                                  </label>
                                  <div className="flex gap-2">
                                    <input
                                      type="email"
                                      placeholder="colleague@acme.com"
                                      className="flex-1 brutalist-input text-[10px] py-1 px-2"
                                      value={inviteEmails[p.id] || ''}
                                      onChange={(e) => setInviteEmails(prev => ({ ...prev, [p.id]: e.target.value }))}
                                    />
                                    <button
                                      onClick={() => inviteMutation.mutate({ projectId: p.id, email: inviteEmails[p.id] || '' })}
                                      className="bg-accent hover:bg-accent/90 text-white px-2 text-[10px]"
                                    >
                                      SEND
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        )}

                        {/* Archive Toggle */}
                        {myRole === 'owner' && (
                          <button
                            onClick={() => archiveMutation.mutate({ projectId: p.id, archive: !p.archived })}
                            className="p-1.5 border border-border hover:border-warning hover:bg-warning/5 text-muted hover:text-warning"
                            title={p.archived ? 'Restore Board' : 'Archive Board'}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete Project */}
                        {myRole === 'owner' && (
                          <button
                            onClick={() => {
                              if (confirm('Are you sure you want to permanently delete this project? This will delete all columns, tasks, comments, and activities.')) {
                                deleteMutation.mutate(p.id);
                              }
                            }}
                            className="p-1.5 border border-border hover:border-danger hover:bg-danger/5 text-muted hover:text-danger"
                            title="Delete Board"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Link to Board */}
                        <Link
                          to={`/projects/${p.id}`}
                          className="p-1.5 border border-border hover:border-accent hover:bg-accent/5 text-muted hover:text-accent"
                          title="Open Board Workspace"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
export default Projects;
