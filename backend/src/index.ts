import express from 'express';
import http from 'http';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

// Load env variables
dotenv.config();

import { initSocket } from './sockets/socket.manager';
import authRouter from './routes/auth.routes';
import projectRouter from './routes/project.routes';
import columnRouter, { projectColumnRouter } from './routes/column.routes';
import taskRouter, { columnTaskRouter } from './routes/task.routes';
import commentRouter, { taskCommentRouter } from './routes/comment.routes';
import notificationRouter from './routes/notification.routes';
import searchRouter from './routes/search.routes';
import dashboardRouter from './routes/dashboard.routes';
import { prisma } from './config/db';

const app = express();
const server = http.createServer(app);

// Port configuration
const PORT = process.env.PORT || 5000;

// CORS configuration
const corsOptions = {
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE']
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

// Initialize Sockets
initSocket(server);

// Mounting Routes
app.use('/api/auth', authRouter);
app.use('/api/projects', projectRouter);
app.use('/api/projects/:id/columns', projectColumnRouter);
app.use('/api/columns', columnRouter);
app.use('/api/columns/:id/tasks', columnTaskRouter);
app.use('/api/tasks', taskRouter);
app.use('/api/tasks/:id/comments', taskCommentRouter);
app.use('/api/comments', commentRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/search', searchRouter);
app.use('/api/dashboard', dashboardRouter);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled Error:', err);
  return res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  });
});

// Start Server
const startServer = async () => {
  try {
    // Check DB Connection
    await prisma.$connect();
    console.log('Successfully connected to the database.');

    server.listen(PORT, () => {
      console.log(`Server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
