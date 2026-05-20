import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';

interface CursorPosition {
  x: number;
  y: number;
}

interface RemoteCursor {
  userId: string;
  userName: string;
  position: CursorPosition;
}

interface SocketContextType {
  socket: Socket | null;
  onlineMembers: string[]; // List of user IDs currently online in this project
  remoteCursors: Record<string, RemoteCursor>; // userId -> RemoteCursor
  joinProject: (projectId: string) => void;
  leaveProject: (projectId: string) => void;
  sendCursorMove: (projectId: string, position: CursorPosition) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accessToken, user, isAuthenticated } = useAuthStore();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineMembers, setOnlineMembers] = useState<string[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const newSocket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket']
    });

    newSocket.on('connect', () => {
      console.log('Socket.io client connected.');
    });

    // Handle real-time query invalidations
    newSocket.on('task_created', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('task_updated', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('task_deleted', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('task_moved', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('column_created', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('column_updated', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('column_deleted', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('columns_reordered', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('comment_added', ({ taskId, comment }) => {
      queryClient.invalidateQueries({ queryKey: ['comments', taskId] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
      if (comment.author.id !== user?.id) {
        toast.success(`New comment from ${comment.author.name}`, { icon: '💬' });
      }
    });

    newSocket.on('comment_updated', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('comment_deleted', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('subtask_created', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('subtask_updated', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('subtask_deleted', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('task_assignee_added', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('task_assignee_removed', ({ taskId }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      queryClient.invalidateQueries({ queryKey: ['task', taskId] });
    });

    newSocket.on('member_added', ({ name }) => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
      toast.success(`${name} joined the project!`);
    });

    newSocket.on('member_removed', () => {
      queryClient.invalidateQueries({ queryKey: ['project'] });
    });

    newSocket.on('notification_new', ({ userId, notification }) => {
      if (userId === user?.id) {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
        toast(notification.message, { icon: '🔔' });
      }
    });

    // Real-time presence updates
    newSocket.on('member_online', ({ userId }) => {
      setOnlineMembers((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    });

    newSocket.on('member_offline', ({ userId }) => {
      setOnlineMembers((prev) => prev.filter((id) => id !== userId));
      setRemoteCursors((prev) => {
        const copy = { ...prev };
        delete copy[userId];
        return copy;
      });
    });

    newSocket.on('cursor_move', ({ userId, userName, position }) => {
      setRemoteCursors((prev) => ({
        ...prev,
        [userId]: { userId, userName, position }
      }));
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [isAuthenticated, accessToken, queryClient, user?.id]);

  const joinProject = (projectId: string) => {
    if (socket) {
      socket.emit('join_project', { projectId });
      setOnlineMembers([user?.id || '']);
      setRemoteCursors({});
    }
  };

  const leaveProject = (projectId: string) => {
    if (socket) {
      socket.emit('leave_project', { projectId });
      setOnlineMembers([]);
      setRemoteCursors({});
    }
  };

  const sendCursorMove = (projectId: string, position: CursorPosition) => {
    if (socket) {
      socket.emit('cursor_move', { projectId, position });
    }
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineMembers,
        remoteCursors,
        joinProject,
        leaveProject,
        sendCursorMove
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
