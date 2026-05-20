import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../services/api';
import AppShell from '../components/AppShell';
import PriorityBadge from '../components/PriorityBadge';
import AvatarStack from '../components/AvatarStack';
import { useAuthStore } from '../store/authStore';
import { 
  Folder, 
  CheckCircle, 
  AlertTriangle, 
  Calendar,
  Layers,
  ArrowRight,
  TrendingUp,
  MessageSquare,
  FileCheck
} from 'lucide-react';

interface Summary {
  totalProjects: number;
  totalAssignedTasks: number;
  overdueTasks: number;
  completedThisWeek: number;
}

interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  priority: string;
  projectId: string;
  projectName: string;
  projectEmoji: string;
  columnName: string;
  commentCount: number;
  subtasks: { id: string; done: boolean }[];
  assignees: { id: string; name: string; avatarUrl: string | null }[];
}

interface Activity {
  id: string;
  action: string;
  meta: any;
  createdAt: string;
  actor: { name: string; avatarUrl: string | null };
  project: { name: string };
  task?: { id: string; title: string };
}

// Relative time utility for feed
const formatRelativeTime = (dateStr: string) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'JUST NOW';
  if (diffMins < 60) return `${diffMins}M AGO`;
  if (diffHours < 24) return `${diffHours}H AGO`;
  if (diffDays === 1) return 'YESTERDAY';
  return `${diffDays}D AGO`;
};

export const Dashboard: React.FC = () => {
  const user = useAuthStore(state => state.user);

  // Queries
  const { data: summary, isLoading: sumLoading } = useQuery<Summary>({
    queryKey: ['dashboard-summary'],
    queryFn: async () => {
      const res = await api.get('/dashboard/summary');
      return res.data;
    }
  });

  const { data: myTasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ['my-tasks'],
    queryFn: async () => {
      const res = await api.get('/dashboard/my-tasks');
      return res.data;
    }
  });

  const { data: activities, isLoading: actsLoading } = useQuery<Activity[]>({
    queryKey: ['dashboard-activity'],
    queryFn: async () => {
      const res = await api.get('/dashboard/activity');
      return res.data;
    }
  });

  const formatActivityMessage = (act: Activity) => {
    const actorName = act.actor.name.split(' ')[0].toUpperCase();
    const taskTitle = act.task?.title ? `"${act.task.title}"` : '';

    switch (act.action) {
      case 'create_project':
        return `${actorName} CREATED WORKSPACE "${act.meta.projectName}"`;
      case 'invite_user':
        return `${actorName} INVITED MEMBER "${act.meta.inviteeName}"`;
      case 'create_task':
        return `${actorName} CREATED TASK ${taskTitle}`;
      case 'update_task':
        return `${actorName} UPDATED DETAILS ON TASK ${taskTitle}`;
      case 'move_task':
        return `${actorName} MOVED TASK ${taskTitle} TO "${act.meta.toColumnName}"`;
      case 'added_comment':
        return `${actorName} COMMENTED ON ${taskTitle}`;
      case 'assigned_user':
        return `${actorName} ASSIGNED USER TO ${taskTitle}`;
      case 'unassigned_user':
        return `${actorName} UNASSIGNED USER FROM ${taskTitle}`;
      default:
        return `${actorName} PERFORMED AN ACTION`;
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-card border border-border p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-[4px_4px_0px_0px_rgba(124,111,255,0.1)]">
          <div>
            <h1 className="font-heading font-extrabold text-xl tracking-wide text-primary">
              WELCOME BACK, {user?.name.toUpperCase()}
            </h1>
            <p className="text-xs text-muted font-mono mt-1">
              ALL WORKSPACES ARE OPERATIONAL AND HEALTHY.
            </p>
          </div>
          <div className="text-[10px] text-muted font-mono bg-bg border border-border px-3 py-1.5 flex items-center gap-2">
            <span className="w-2 h-2 bg-success rounded-full animate-pulse"></span>
            <span>SYSTEM MONITOR: OK</span>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 */}
          <div className="brutalist-card p-4">
            <div className="flex justify-between items-center text-muted mb-2">
              <span className="text-[9px] font-bold tracking-widest font-mono">WORKSPACE PROJECTS</span>
              <Folder className="w-4 h-4 text-accent" />
            </div>
            <div className="text-2xl font-heading font-black text-primary">
              {sumLoading ? '...' : summary?.totalProjects}
            </div>
            <p className="text-[9px] text-muted/60 mt-1 font-mono">ACTIVE BOARDS LISTED</p>
          </div>

          {/* Card 2 */}
          <div className="brutalist-card p-4">
            <div className="flex justify-between items-center text-muted mb-2">
              <span className="text-[9px] font-bold tracking-widest font-mono">TASKS ASSIGNED</span>
              <Layers className="w-4 h-4 text-accent" />
            </div>
            <div className="text-2xl font-heading font-black text-primary">
              {sumLoading ? '...' : summary?.totalAssignedTasks}
            </div>
            <p className="text-[9px] text-muted/60 mt-1 font-mono">PENDING PERSONAL ISSUES</p>
          </div>

          {/* Card 3 */}
          <div className="brutalist-card p-4 border-l-danger/30">
            <div className="flex justify-between items-center text-muted mb-2">
              <span className="text-[9px] font-bold tracking-widest font-mono">OVERDUE TICKETS</span>
              <AlertTriangle className="w-4 h-4 text-danger animate-pulse" />
            </div>
            <div className="text-2xl font-heading font-black text-danger">
              {sumLoading ? '...' : summary?.overdueTasks}
            </div>
            <p className="text-[9px] text-muted/60 mt-1 font-mono">PAST TARGET DURATION</p>
          </div>

          {/* Card 4 */}
          <div className="brutalist-card p-4">
            <div className="flex justify-between items-center text-muted mb-2">
              <span className="text-[9px] font-bold tracking-widest font-mono">SOLVED THIS WEEK</span>
              <CheckCircle className="w-4 h-4 text-success" />
            </div>
            <div className="text-2xl font-heading font-black text-success">
              {sumLoading ? '...' : summary?.completedThisWeek}
            </div>
            <p className="text-[9px] text-muted/60 mt-1 font-mono">ARCHIVED STATUS DONE</p>
          </div>
        </div>

        {/* Content Splitter */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Area: My Tasks */}
          <div className="lg:col-span-2 brutalist-card p-5">
            <div className="flex items-center justify-between border-b border-border pb-4 mb-4">
              <h2 className="font-heading font-bold text-xs tracking-wider text-muted uppercase">
                My Assigned Tasks ({myTasks?.length || 0})
              </h2>
              <Link to="/projects" className="text-[10px] text-accent font-bold hover:underline flex items-center gap-1">
                <span>VIEW ALL</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {tasksLoading ? (
              <div className="p-8 text-center text-muted font-mono">LOADING ASSIGNED TASKS...</div>
            ) : !myTasks || myTasks.length === 0 ? (
              <div className="p-12 text-center text-muted italic font-mono bg-bg/20 border border-dashed border-border/80">
                You have no assigned tasks. Select a project to begin.
              </div>
            ) : (
              <div className="space-y-2">
                {myTasks.map((t) => {
                  const doneSubtasks = t.subtasks.filter(s => s.done).length;
                  const totalSubtasks = t.subtasks.length;

                  return (
                    <div
                      key={t.id}
                      className="p-3 bg-card border border-border/70 hover:border-accent/40 flex items-center justify-between gap-4 font-mono text-xs group transition-all"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1.5 text-[9px] text-muted">
                          <span>{t.projectEmoji}</span>
                          <span className="font-bold tracking-widest">{t.projectName.toUpperCase()}</span>
                          <span>/</span>
                          <span className="uppercase">{t.columnName}</span>
                        </div>

                        <Link
                          to={`/projects/${t.projectId}?task=${t.id}`}
                          className="font-bold text-primary hover:text-accent truncate block text-sm"
                        >
                          {t.title}
                        </Link>

                        <div className="flex items-center gap-4 mt-2">
                          <PriorityBadge priority={t.priority} />
                          
                          {t.dueDate && (
                            <div className="flex items-center gap-1 text-[10px] text-muted">
                              <Calendar className="w-3.5 h-3.5 text-muted/60" />
                              <span>{new Date(t.dueDate).toLocaleDateString()}</span>
                            </div>
                          )}

                          {totalSubtasks > 0 && (
                            <div className="flex items-center gap-1 text-[10px] text-muted">
                              <FileCheck className="w-3.5 h-3.5 text-muted/60" />
                              <span>{doneSubtasks}/{totalSubtasks} SUBTASKS</span>
                            </div>
                          )}

                          {t.commentCount > 0 && (
                            <div className="flex items-center gap-1 text-[10px] text-muted">
                              <MessageSquare className="w-3.5 h-3.5 text-muted/60" />
                              <span>{t.commentCount}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <AvatarStack members={t.assignees} max={3} />
                        
                        <Link
                          to={`/projects/${t.projectId}?task=${t.id}`}
                          className="p-1.5 border border-border group-hover:border-accent bg-bg group-hover:bg-accent/5 text-muted group-hover:text-accent transition-all"
                          title="Open in Board"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Area: Activities */}
          <div className="brutalist-card p-5">
            <h2 className="font-heading font-bold text-xs tracking-wider text-muted uppercase border-b border-border pb-4 mb-4">
              WORKSPACE ACTIVITY FEED
            </h2>

            {actsLoading ? (
              <div className="p-8 text-center text-muted font-mono">LOADING ACTIVITY...</div>
            ) : !activities || activities.length === 0 ? (
              <div className="p-8 text-center text-muted italic font-mono">No recent activity</div>
            ) : (
              <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
                {activities.map((act) => (
                  <div key={act.id} className="flex gap-3 text-[11px] font-mono leading-relaxed border-b border-border/40 pb-3 last:border-b-0">
                    <img
                      className="w-6 h-6 border border-border shrink-0"
                      src={act.actor.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(act.actor.name)}&background=7C6FFF&color=fff`}
                      alt={act.actor.name}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-primary break-words">
                        {formatActivityMessage(act)}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-[9px] text-muted/60">
                        <span className="font-bold">{act.project.name.toUpperCase()}</span>
                        <span>•</span>
                        <span>{formatRelativeTime(act.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </AppShell>
  );
};
export default Dashboard;
