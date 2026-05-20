import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../services/api';
import AppShell from '../components/AppShell';
import { 
  UserCheck, 
  AtSign, 
  AlertTriangle, 
  ArrowRightLeft, 
  MessageSquare,
  CheckCheck,
  Check,
  BellRing
} from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Notification {
  id: string;
  type: string;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
}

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

export const Notifications: React.FC = () => {
  const queryClient = useQueryClient();

  const { data: notifications, isLoading } = useQuery<Notification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/notifications');
      return res.data;
    }
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/notifications/read-all');
    },
    onSuccess: () => {
      toast.success('All notifications marked as read.');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    }
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    }
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'assigned':
        return <UserCheck className="w-4 h-4 text-accent" />;
      case 'mentioned':
        return <AtSign className="w-4 h-4 text-warning" />;
      case 'due_soon':
        return <AlertTriangle className="w-4 h-4 text-danger animate-pulse" />;
      case 'moved':
        return <ArrowRightLeft className="w-4 h-4 text-success" />;
      case 'commented':
        return <MessageSquare className="w-4 h-4 text-accent" />;
      default:
        return <BellRing className="w-4 h-4 text-muted" />;
    }
  };

  const unread = notifications?.filter(n => !n.read) || [];
  const read = notifications?.filter(n => n.read) || [];

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-5">
          <div>
            <h1 className="font-heading font-extrabold text-xl tracking-wide text-primary">
              INBOX NOTIFICATIONS
            </h1>
            <p className="text-xs text-muted font-mono mt-1">
              KEEP TRACK OF CHANGES, MENTIONS, AND DATES.
            </p>
          </div>
          {unread.length > 0 && (
            <button
              onClick={() => markAllReadMutation.mutate()}
              className="brutalist-btn text-xs font-bold"
            >
              <CheckCheck className="w-4 h-4" />
              <span>MARK ALL AS READ</span>
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-muted font-mono">LOADING NOTIFICATIONS...</div>
        ) : !notifications || notifications.length === 0 ? (
          <div className="p-16 text-center text-muted italic font-mono bg-card border border-border">
            You have no notifications in your inbox.
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* Unread Section */}
            {unread.length > 0 && (
              <div className="brutalist-card p-5 space-y-3">
                <h2 className="font-heading font-bold text-xs tracking-wider text-accent uppercase border-b border-border pb-3 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-accent" />
                  <span>UNREAD MESSAGES ({unread.length})</span>
                </h2>

                <div className="divide-y divide-border/60">
                  {unread.map((n) => (
                    <div key={n.id} className="py-3 flex items-start gap-4 font-mono text-xs group">
                      <div className="p-1.5 bg-bg border border-border mt-0.5">{getIcon(n.type)}</div>
                      <div className="flex-1 min-w-0 pr-4">
                        <p className="text-primary leading-relaxed text-sm">
                          {n.link ? (
                            <Link
                              to={n.link}
                              onClick={() => markReadMutation.mutate(n.id)}
                              className="hover:underline hover:text-accent font-bold"
                            >
                              {n.message}
                            </Link>
                          ) : (
                            <span>{n.message}</span>
                          )}
                        </p>
                        <span className="text-[9px] text-muted/60 block mt-1 tracking-wider">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      
                      <button
                        onClick={() => markReadMutation.mutate(n.id)}
                        className="p-1 border border-border group-hover:border-accent hover:bg-accent/5 text-muted hover:text-accent transition-all flex items-center gap-1.5 text-[9px] font-bold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">DISMISS</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Read Section */}
            {read.length > 0 && (
              <div className="brutalist-card p-5 space-y-3 opacity-80">
                <h2 className="font-heading font-bold text-xs tracking-wider text-muted uppercase border-b border-border pb-3 mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-muted/65" />
                  <span>PREVIOUSLY READ</span>
                </h2>

                <div className="divide-y divide-border/40">
                  {read.map((n) => (
                    <div key={n.id} className="py-3 flex items-start gap-4 font-mono text-xs">
                      <div className="p-1.5 bg-bg border border-border/80 mt-0.5 opacity-60">{getIcon(n.type)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-muted leading-relaxed">
                          {n.link ? (
                            <Link to={n.link} className="hover:underline hover:text-primary">
                              {n.message}
                            </Link>
                          ) : (
                            <span>{n.message}</span>
                          )}
                        </p>
                        <span className="text-[9px] text-muted/50 block mt-1 tracking-wider">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </AppShell>
  );
};
export default Notifications;
