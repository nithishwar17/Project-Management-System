import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { 
  UserCheck, 
  AtSign, 
  AlertTriangle, 
  ArrowRightLeft, 
  MessageSquare,
  CheckCheck
} from 'lucide-react';

interface Notification {
  id: string;
  type: string;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
}

interface NotificationDropdownProps {
  notifications: Notification[];
  onClose: () => void;
}

// Relative time formatter helper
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
  if (diffDays < 7) return `${diffDays}D AGO`;
  return date.toLocaleDateString().toUpperCase();
};

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({ 
  notifications, 
  onClose 
}) => {
  const queryClient = useQueryClient();

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.patch('/notifications/read-all');
    },
    onSuccess: () => {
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
        return <AlertTriangle className="w-4 h-4 text-danger" />;
      case 'moved':
        return <ArrowRightLeft className="w-4 h-4 text-success" />;
      case 'commented':
        return <MessageSquare className="w-4 h-4 text-accent" />;
      default:
        return <MessageSquare className="w-4 h-4 text-muted" />;
    }
  };

  return (
    <>
      {/* Click-away overlay */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-card border border-border shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] z-50 overflow-hidden font-mono text-xs">
        <div className="p-3 border-b border-border flex items-center justify-between bg-bg/50">
          <span className="font-heading font-bold text-[10px] tracking-wider text-muted">NOTIFICATIONS</span>
          {notifications.some(n => !n.read) && (
            <button
              onClick={() => markAllReadMutation.mutate()}
              className="flex items-center gap-1 text-[10px] text-accent hover:underline font-bold"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>MARK ALL AS READ</span>
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-muted italic">No notifications yet.</div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3 transition-colors ${
                  n.read ? 'bg-transparent text-muted' : 'bg-accent/5 text-primary border-l-2 border-l-accent'
                }`}
              >
                <div className="flex gap-3 items-start">
                  <div className="mt-0.5 p-1 bg-bg border border-border">{getIcon(n.type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="leading-relaxed">
                      {n.link ? (
                        <Link
                          to={n.link}
                          onClick={() => {
                            if (!n.read) markReadMutation.mutate(n.id);
                            onClose();
                          }}
                          className="hover:underline hover:text-accent font-medium break-words"
                        >
                          {n.message}
                        </Link>
                      ) : (
                        <span className="break-words">{n.message}</span>
                      )}
                    </p>
                    <span className="text-[9px] text-muted/60 block mt-1 tracking-wider">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  {!n.read && (
                    <button
                      onClick={() => markReadMutation.mutate(n.id)}
                      className="text-[9px] text-accent hover:underline shrink-0"
                    >
                      READ
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
};
export default NotificationDropdown;
