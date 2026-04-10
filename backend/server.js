const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const authRoutes = require('./routes/auth');
const postRoutes = require('./routes/posts');
const commentRoutes = require('./routes/comments');
const uploadRoutes = require('./routes/upload');
const adminRoutes = require('./routes/admin');
const reportRoutes = require('./routes/reports');
const notificationRoutes = require('./routes/notifications');
const path = require('path');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');

const app = express();

// Standard Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Security Middleware
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));

const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, 
  max: 1000, // Increased for active development / HMR
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

app.use('/uploads', express.static(path.join(__dirname, '/uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);

const http = require('http');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*', // Allow all for MVP, or process.env.FRONTEND_URL
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Configure Socket globally so controllers can easily emit
global.io = io;

const userSockets = new Map(); // Map user ID to Socket ID
global.userSockets = userSockets;

io.on('connection', (socket) => {
  const userId = socket.handshake.query.userId;
  if (userId) {
    userSockets.set(userId, socket.id);
  }

  socket.on('join_post', (postId) => {
    // Leave previous post rooms to avoid false counts
    Array.from(socket.rooms).forEach(room => {
      if (room.startsWith('post_')) {
        socket.leave(room);
        const roomName = room;
        setTimeout(() => {
            const count = io.sockets.adapter.rooms.get(roomName)?.size || 0;
            io.to(roomName).emit('viewer_count_update', count);
        }, 100);
      }
    });

    const roomName = `post_${postId}`;
    socket.join(roomName);
    
    setTimeout(() => {
        const count = io.sockets.adapter.rooms.get(roomName)?.size || 0;
        io.to(roomName).emit('viewer_count_update', count);
    }, 100);
  });

  socket.on('leave_post', (postId) => {
    const roomName = `post_${postId}`;
    socket.leave(roomName);
    setTimeout(() => {
        const count = io.sockets.adapter.rooms.get(roomName)?.size || 0;
        io.to(roomName).emit('viewer_count_update', count);
    }, 100);
  });

  socket.on('send_clap', (postId) => {
    socket.to(`post_${postId}`).emit('receive_clap');
  });

  socket.on('disconnecting', () => {
    Array.from(socket.rooms).forEach(room => {
      if (room.startsWith('post_')) {
        const roomName = room;
        setTimeout(() => {
            const count = io.sockets.adapter.rooms.get(roomName)?.size || 0;
            io.to(roomName).emit('viewer_count_update', count);
        }, 100);
      }
    });
  });

  socket.on('disconnect', () => {
    if (userId) userSockets.delete(userId);
  });
});

mongoose
  .connect(process.env.MONGO_URI || 'mongodb://localhost:27017/blogging-platform')
  .then(() => {
    console.log('Connected to MongoDB');
    // Important: Listen on the server object, not app
    server.listen(PORT, () => console.log(`Server & WebSockets running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
  });
