import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'superaccesssecret123!';

export interface SocketWithUser extends Socket {
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

let io: Server;
// Keep track of active users by mapping userId -> Set of their socket IDs
const onlineUsers = new Map<string, Set<string>>();

export const initSocket = (server: any) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  // Socket authentication middleware
  io.use((socket: SocketWithUser, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error('Authentication error: Token missing'));
    }
    try {
      const decoded = jwt.verify(token as string, JWT_ACCESS_SECRET) as { id: string; email: string; name: string };
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: SocketWithUser) => {
    const user = socket.user;
    if (!user) return;

    // Track user presence
    if (!onlineUsers.has(user.id)) {
      onlineUsers.set(user.id, new Set());
    }
    onlineUsers.get(user.id)!.add(socket.id);

    socket.on('join_project', ({ projectId }) => {
      socket.join(`project_${projectId}`);
      // Notify other members of the user's online presence
      io.to(`project_${projectId}`).emit('member_online', { userId: user.id, projectId });
    });

    socket.on('leave_project', ({ projectId }) => {
      socket.leave(`project_${projectId}`);
      // Send offline event if they have no other sockets in this project (handled dynamically)
    });

    socket.on('cursor_move', ({ projectId, position }) => {
      socket.to(`project_${projectId}`).emit('cursor_move', {
        projectId,
        userId: user.id,
        userName: user.name,
        position
      });
    });

    socket.on('disconnecting', () => {
      // Find all rooms this socket is currently in
      socket.rooms.forEach((room) => {
        if (room.startsWith('project_')) {
          const projectId = room.split('_')[1];
          // Check if user has other sockets still in the room
          const userSockets = onlineUsers.get(user.id);
          if (userSockets && userSockets.size <= 1) {
            // This is their last socket, broadcast offline
            socket.to(room).emit('member_offline', { userId: user.id, projectId });
          }
        }
      });
    });

    socket.on('disconnect', () => {
      const userSockets = onlineUsers.get(user.id);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(user.id);
        }
      }
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

// Check if a user is online
export const isUserOnline = (userId: string): boolean => {
  return onlineUsers.has(userId) && (onlineUsers.get(userId)?.size || 0) > 0;
};
