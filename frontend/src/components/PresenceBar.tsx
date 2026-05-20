import React from 'react';
import { useSocket } from '../context/SocketContext';

interface PresenceBarProps {
  members: Array<{ userId: string; name: string; avatarUrl?: string }>;
}

export const PresenceBar: React.FC<PresenceBarProps> = ({ members }) => {
  const { onlineMembers } = useSocket();

  // Find members who are online (excluding or including current user)
  const onlineList = members.filter((m) => onlineMembers.includes(m.userId));

  if (onlineList.length === 0) return null;

  return (
    <div className="fixed bottom-0 right-0 left-0 md:left-64 h-8 bg-card border-t border-border flex items-center justify-between px-4 z-30 text-[10px] font-mono tracking-wider">
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-1.5 bg-success rounded-full animate-pulse"></span>
        <span className="text-muted">COLLABORATORS ONLINE:</span>
        <div className="flex items-center gap-1">
          {onlineList.map((m, idx) => (
            <span key={m.userId} className="text-primary font-bold">
              {m.name.split(' ')[0].toUpperCase()}
              {idx < onlineList.length - 1 ? ',' : ''}
            </span>
          ))}
          <span className="text-muted ml-1">
            {onlineList.length === 1 ? 'IS' : 'ARE'} VIEWING THIS BOARD
          </span>
        </div>
      </div>
      <div className="text-muted hidden md:block">
        SYNCING REAL-TIME WORKSPACESTATE
      </div>
    </div>
  );
};
export default PresenceBar;
