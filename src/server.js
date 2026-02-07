require('dotenv').config();
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const morgan = require('morgan');
const methodOverride = require('method-override');
const { connectDB } = require('./utils/db');
const { verifyToken } = require('./utils/jwt');
const User = require('./models/User');
const Message = require('./models/Message');
const redisClient = require('./utils/redis');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("❌ MONGO_URI is not defined");
  process.exit(1);
}

connectDB(MONGO_URI);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use('/static', express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(morgan('dev'));

app.use(async (req, res, next) => {
  res.locals.success = [];
  res.locals.error = [];
  res.locals.justLoggedIn = false;
  res.locals.greetingName = '';
  try {
    const cookieHeader = req.headers.cookie || '';
    let token = null;
    const auth = req.headers.authorization || '';
    const parts = auth.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') token = parts[1];
    if (!token) {
      const match = cookieHeader.match(/(?:^|; )token=([^;]+)/);
      token = match ? decodeURIComponent(match[1]) : null;
    }
    if (token) {
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub);
      res.locals.currentUser = user || null;
      res.locals.greetingName = user ? user.name : '';
      req.user = user || null;
    } else {
      res.locals.currentUser = null;
    }
  } catch (e) {
    res.locals.currentUser = null;
  }
  next();
});

io.use(async (socket, next) => {
  try {
    console.log('Socket.IO auth attempt:', { 
      hasAuth: !!socket.handshake.auth,
      hasToken: !!socket.handshake.auth.token 
    });
    
    const token = socket.handshake.auth.token;
    if (!token) {
      console.error('Socket.IO: No token provided');
      return next(new Error('Authentication error: No token'));
    }
    
    const payload = verifyToken(token);
    console.log('Socket.IO: Token verified for user:', payload.sub);
    
    const user = await User.findById(payload.sub);
    if (!user) {
      console.error('Socket.IO: User not found:', payload.sub);
      return next(new Error('User not found'));
    }
    
    socket.userId = user._id.toString();
    socket.userName = user.name;
    socket.userRole = user.role;
    console.log('Socket.IO: User authenticated:', socket.userName);
    next();
  } catch (err) {
    console.error('Socket.IO auth error:', err.message);
    next(new Error('Authentication error: ' + err.message));
  }
});

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.userName} (${socket.userId})`);
  
  socket.join(`user_${socket.userId}`);
  console.log(`${socket.userName} joined notification room: user_${socket.userId}`);
  
  socket.on('join_chat', (otherUserId) => {
    const room = [socket.userId, otherUserId].sort().join('_');
    socket.join(room);
    console.log(`${socket.userName} joined room: ${room}`);
  });

  socket.on('send_message', async (data) => {
    try {
      const { receiverId, message } = data;
      const newMessage = await Message.create({
        sender: socket.userId,
        receiver: receiverId,
        message: message.trim()
      });
      
      const populatedMessage = await Message.findById(newMessage._id)
        .populate('sender', 'name avatarUrl role')
        .populate('receiver', 'name avatarUrl role');

      const room = [socket.userId, receiverId].sort().join('_');
      io.to(room).emit('receive_message', populatedMessage);
      io.to(`user_${receiverId}`).emit('receive_message', populatedMessage);
      
      console.log(`Message sent from ${socket.userName} to receiver ${receiverId} in room ${room} and user_${receiverId}`);
    } catch (err) {
      console.error('Error sending message:', err);
      socket.emit('message_error', { error: 'Failed to send message' });
    }
  });

  socket.on('task_completed', async (data) => {
    try {
      const { taskId, trainerId } = data;
      console.log(`Task ${taskId} completed by ${socket.userName}, notifying trainer ${trainerId}`);
      
      io.to(`user_${trainerId}`).emit('task_update', {
        taskId,
        traineeId: socket.userId,
        traineeName: socket.userName,
        action: 'completed'
      });
    } catch (err) {
      console.error('Error notifying task completion:', err);
    }
  });
  
  socket.on('task_assigned', async (data) => {
    try {
      const { traineeId } = data;
      console.log(`Task assigned by ${socket.userName} to trainee ${traineeId}`);
      
      io.to(`user_${traineeId}`).emit('task_update', {
        trainerId: socket.userId,
        trainerName: socket.userName,
        action: 'assigned'
      });
    } catch (err) {
      console.error('Error notifying task assignment:', err);
    }
  });

  socket.on('messages_read', async (data) => {
    try {
      const { otherUserId } = data;
      console.log(`${socket.userName} marked messages from ${otherUserId} as read`);
      
      io.to(`user_${otherUserId}`).emit('messages_read_by', {
        userId: socket.userId,
        userName: socket.userName
      });
    } catch (err) {
      console.error('Error notifying messages read:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.userName}`);
  });
});

app.set('io', io);
const indexRoutes = require('./routes/index');
const authRoutes = require('./routes/auth');
const workoutRoutes = require('./routes/workouts');
const leaderboardRoutes = require('./routes/leaderboard');
const profileRoutes = require('./routes/profile');
const tasksRoutes = require('./routes/tasks');
const chatRoutes = require('./routes/chat');
const subscriptionRoutes = require('./routes/subscriptions');

app.use('/', indexRoutes);
app.use('/auth', authRoutes);
app.use('/workouts', workoutRoutes);
app.use('/leaderboard', leaderboardRoutes);
app.use('/profile', profileRoutes);
app.use('/tasks', tasksRoutes);
app.use('/chat', chatRoutes);
app.use('/subscriptions', subscriptionRoutes);

app.use((req, res) => {
  res.status(404).render('404', { title: 'Not Found' });
});

function startServer(startPort, attempts = 0) {
  const httpServer = server.listen(startPort, () => {
    console.log(`Server running on http://localhost:${startPort}`);
  });
  httpServer.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && attempts < 5) {
      const nextPort = startPort + 1;
      console.warn(`Port ${startPort} in use. Trying ${nextPort}...`);
      startServer(nextPort, attempts + 1);
    } else {
      console.error('Failed to start server:', err);
      process.exit(1);
    }
  });
}

startServer(Number(PORT));