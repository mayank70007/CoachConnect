const Message = require('../models/Message');
const User = require('../models/User');

exports.gettrainers = async (req, res) => {
  try {
    const trainers = await User.find({ role: 'trainer' })
      .select('name email specialty avatarUrl experience consultationFees')
      .sort('name');
    
    const Subscription = require('../models/Subscription');
    const activeSubscriptions = await Subscription.find({
      trainee: req.user._id,
      status: 'active'
    }).select('trainer');
    
    const subscribedtrainerIds = activeSubscriptions.map(sub => sub.trainer.toString());
    
    const Message = require('../models/Message');
    const trainersWithUnread = await Promise.all(trainers.map(async (trainer) => {
      const unreadCount = await Message.countDocuments({
        sender: trainer._id,
        receiver: req.user._id,
        read: false
      });
      return {
        ...trainer.toObject(),
        unreadCount
      };
    }));
    
    res.json({ success: true, trainers: trainersWithUnread, subscribedtrainerIds });
  } catch (err) {
    console.error('Error fetching trainers:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch trainers' });
  }
};

exports.getAllUsers = async (req, res) => {
  try {
    if (req.user.role !== 'trainer') {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }
    
    const Subscription = require('../models/Subscription');
    
    const activeSubscriptions = await Subscription.find({
      trainer: req.user._id,
      status: 'active'
    }).select('trainee');
    
    const traineeIds = activeSubscriptions.map(sub => sub.trainee);
    
    const users = await User.find({ 
      role: 'user',
      _id: { $in: traineeIds }
    })
      .select('name email avatarUrl xp currentStreak longestStreak lastWorkoutDate')
      .sort('-xp');
      
    const Message = require('../models/Message');
    const usersWithUnread = await Promise.all(users.map(async (user) => {
      const unreadCount = await Message.countDocuments({
        sender: user._id,
        receiver: req.user._id,
        read: false
      });
      return {
        ...user.toObject(),
        unreadCount,
        hasNewSubscription: false
      };
    }));
    
    res.json({ success: true, users: usersWithUnread });
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch users' });
  }
};

exports.getChatHistory = async (req, res) => {
  try {
    const { otherUserId } = req.params;
    const currentUserId = req.user._id;

    const messages = await Message.find({
      $or: [
        { sender: currentUserId, receiver: otherUserId },
        { sender: otherUserId, receiver: currentUserId }
      ]
    })
      .populate('sender', 'name avatarUrl role')
      .populate('receiver', 'name avatarUrl role')
      .sort('createdAt')
      .limit(100);

    res.json({ success: true, messages });
  } catch (err) {
    console.error('Error fetching chat history:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch chat history' });
  }
};

exports.getConversations = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const sentMessages = await Message.find({ sender: currentUserId }).distinct('receiver');
    const receivedMessages = await Message.find({ receiver: currentUserId }).distinct('sender');
    
    const uniqueUserIds = [...new Set([...sentMessages.map(id => id.toString()), ...receivedMessages.map(id => id.toString())])];

    const conversations = [];
    for (const userId of uniqueUserIds) {
      const lastMessage = await Message.findOne({
        $or: [
          { sender: currentUserId, receiver: userId },
          { sender: userId, receiver: currentUserId }
        ]
      })
        .sort('-createdAt')
        .populate('sender', 'name avatarUrl role')
        .populate('receiver', 'name avatarUrl role');

      const otherUser = await User.findById(userId).select('name avatarUrl role specialty');
      
      if (otherUser && lastMessage) {
        conversations.push({
          user: otherUser,
          lastMessage: lastMessage.message,
          lastMessageTime: lastMessage.createdAt,
          unreadCount: await Message.countDocuments({
            sender: userId,
            receiver: currentUserId,
            read: false
          })
        });
      }
    }

    conversations.sort((a, b) => b.lastMessageTime - a.lastMessageTime);
    res.json({ success: true, conversations });
  } catch (err) {
    console.error('Error fetching conversations:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch conversations' });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const { otherUserId } = req.params;
    const currentUserId = req.user._id;

    await Message.updateMany(
      { sender: otherUserId, receiver: currentUserId, read: false },
      { read: true }
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Error marking messages as read:', err);
    res.status(500).json({ success: false, error: 'Failed to mark messages as read' });
  }
};

exports.getUnreadCount = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const count = await Message.countDocuments({
      receiver: currentUserId,
      read: false
    });
    res.json({ success: true, count });
  } catch (err) {
    console.error('Error getting unread count:', err);
    res.status(500).json({ success: false, error: 'Failed to get unread count' });
  }
};

exports.sendMessage = async (req, res) => {
  try {
    const { receiverId } = req.params;
    const { message, isTask } = req.body;
    const senderId = req.user._id;

    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: 'Message is required' });
    }

    const newMessage = await Message.create({
      sender: senderId,
      receiver: receiverId,
      message: message.trim(),
      isTask: isTask || false,
      taskCompleted: false
    });

    const populatedMessage = await Message.findById(newMessage._id)
      .populate('sender', 'name avatarUrl role')
      .populate('receiver', 'name avatarUrl role');

    res.json({ success: true, message: populatedMessage });
  } catch (err) {
    console.error('Error sending message:', err);
    res.status(500).json({ success: false, error: 'Failed to send message' });
  }
};

exports.completeTask = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);
    
    if (!message) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    if (message.receiver.toString() !== userId.toString()) {
      return res.status(403).json({ success: false, error: 'Not authorized' });
    }

    message.taskCompleted = true;
    await message.save();

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'name avatarUrl role')
      .populate('receiver', 'name avatarUrl role');

    res.json({ success: true, message: populatedMessage });
  } catch (err) {
    console.error('Error completing task:', err);
    res.status(500).json({ success: false, error: 'Failed to complete task' });
  }
};

exports.gettraineeProfile = async (req, res) => {
  try {
    console.log('trainee Profile Request:', {
      user: req.user ? req.user.name : 'No user',
      role: req.user ? req.user.role : 'No role',
      traineeId: req.params.traineeId
    });
    
    if (!req.user) {
      console.log('No user found, redirecting to login');
      return res.redirect('/auth/login');
    }
    
    if (req.user.role !== 'trainer') {
      console.log('User is not a trainer, access denied');
      return res.status(403).render('404', { 
        title: 'Access Denied',
        currentUser: req.user
      });
    }

    const { traineeId } = req.params;
    const trainee = await User.findById(traineeId).select('-password');

    if (!trainee) {
      console.log('trainee not found:', traineeId);
      return res.status(404).render('404', { 
        title: 'trainee Not Found',
        currentUser: req.user
      });
    }

    console.log('Rendering trainee profile for:', trainee.name);
    res.render('traineeProfile', {
      trainee,
      currentUser: req.user,
      title: `${trainee.name} - trainee Profile`
    });
  } catch (err) {
    console.error('Error loading trainee profile:', err);
    res.status(500).render('404', { 
      title: 'Error',
      currentUser: req.user
    });
  }
};

exports.gettraineeProgress = async (req, res) => {
  try {
    if (req.user.role !== 'trainer') {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    const { traineeId } = req.params;
    const Workout = require('../models/Workout');

    const tasksCompleted = await Message.countDocuments({
      receiver: traineeId,
      isTask: true,
      taskCompleted: true
    });

    const tasksPending = await Message.countDocuments({
      receiver: traineeId,
      isTask: true,
      taskCompleted: false
    });

    const totalMessages = await Message.countDocuments({
      $or: [
        { sender: traineeId },
        { receiver: traineeId }
      ],
      isTask: false
    });

    const workoutsLogged = await Workout.countDocuments({ user: traineeId });

    const pendingTasks = await Message.find({
      receiver: traineeId,
      isTask: true,
      taskCompleted: false
    })
      .sort('-createdAt')
      .limit(10)
      .select('message createdAt');

    const completedTasks = await Message.find({
      receiver: traineeId,
      isTask: true,
      taskCompleted: true
    })
      .sort('-updatedAt')
      .limit(10)
      .select('message updatedAt');

    const recentWorkouts = await Workout.find({ user: traineeId })
      .sort('-date')
      .limit(10)
      .select('exercise duration xpEarned date');

    const recentTasksActivity = await Message.find({
      receiver: traineeId,
      isTask: true,
      taskCompleted: true
    })
      .sort('-updatedAt')
      .limit(5)
      .select('message updatedAt');

    const recentActivity = [
      ...recentWorkouts.map(w => ({
        type: 'workout',
        name: w.exercise,
        date: w.date,
        xp: w.xpEarned
      })),
      ...recentTasksActivity.map(t => {
        const taskData = typeof t.message === 'string' ? JSON.parse(t.message) : t.message;
        return {
          type: 'task',
          name: taskData.title || 'Task completed',
          date: t.updatedAt,
          xp: 50 // Default XP for task completion
        };
      })
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const allTasks = await Message.find({
      receiver: traineeId,
      isTask: true,
      createdAt: { $gte: thirtyDaysAgo }
    }).select('createdAt taskCompleted updatedAt');
    
    const dailyTaskStats = {};
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().split('T')[0];
      dailyTaskStats[dateKey] = { assigned: 0, completed: 0 };
    }
    
    allTasks.forEach(task => {
      const assignedDate = new Date(task.createdAt).toISOString().split('T')[0];
      if (dailyTaskStats[assignedDate]) {
        dailyTaskStats[assignedDate].assigned++;
      }
      
      if (task.taskCompleted && task.updatedAt) {
        const completedDate = new Date(task.updatedAt).toISOString().split('T')[0];
        if (dailyTaskStats[completedDate]) {
          dailyTaskStats[completedDate].completed++;
        }
      }
    });

    res.json({
      success: true,
      progress: {
        tasksCompleted,
        tasksPending,
        totalMessages,
        workoutsLogged,
        pendingTasks,
        completedTasks,
        recentActivity,
        dailyTaskStats
      }
    });
  } catch (err) {
    console.error('Error fetching trainee progress:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch progress' });
  }
};

exports.getMyTasks = async (req, res) => {
  try {
    const tasks = await Message.find({
      receiver: req.user._id,
      isTask: true
    })
      .populate('sender', 'name specialty avatarUrl')
      .sort('-createdAt');
    
    res.json({ success: true, tasks });
  } catch (err) {
    console.error('Error fetching my tasks:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch tasks' });
  }
};

exports.gettrainerProfile = async (req, res) => {
  try {
    console.log('trainer Profile Request:', {
      user: req.user ? req.user.name : 'No user',
      role: req.user ? req.user.role : 'No role',
      trainerId: req.params.trainerId
    });
    
    if (!req.user) {
      console.log('No user found, redirecting to login');
      return res.redirect('/auth/login');
    }
    
    if (req.user.role === 'trainer') {
      console.log('trainers cannot view this page');
      return res.status(403).render('404', { 
        title: 'Access Denied',
        currentUser: req.user
      });
    }

    const { trainerId } = req.params;
    const trainer = await User.findById(trainerId).select('-password');

    if (!trainer || trainer.role !== 'trainer') {
      console.log('trainer not found:', trainerId);
      return res.status(404).render('404', { 
        title: 'trainer Not Found',
        currentUser: req.user
      });
    }

    console.log('Rendering trainer profile for:', trainer.name);
    res.render('trainerProfileView', {
      trainer,
      currentUser: req.user,
      title: `${trainer.name} - trainer Profile`
    });
  } catch (err) {
    console.error('Error loading trainer profile:', err);
    res.status(500).render('404', { 
      title: 'Error',
      currentUser: req.user
    });
  }
};

exports.getTasksFromtrainer = async (req, res) => {
  try {
    const { trainerId } = req.params;
    
    const tasks = await Message.find({
      sender: trainerId,
      receiver: req.user._id,
      isTask: true
    })
      .populate('sender', 'name specialty avatarUrl')
      .sort('-createdAt');
    
    res.json({ success: true, tasks });
  } catch (err) {
    console.error('Error fetching tasks from trainer:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch tasks' });
  }
};
