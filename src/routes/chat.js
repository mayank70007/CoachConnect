const express = require('express');
const router = express.Router();
const { ensureJwt } = require('../middleware/jwtAuth');
const { ensureAuth } = require('../middleware/auth');
const chatController = require('../controllers/chatController');

router.get('/', ensureAuth, (req, res) => {
  res.render('chat', { title: 'Chat', currentUser: req.user });
});

router.get('/trainee/:traineeId', ensureAuth, chatController.gettraineeProfile);

router.get('/trainer/:trainerId', ensureAuth, chatController.gettrainerProfile);

router.get('/trainers', ensureJwt, chatController.gettrainers);

router.get('/users', ensureJwt, chatController.getAllUsers);

router.get('/history/:otherUserId', ensureJwt, chatController.getChatHistory);

router.get('/conversations', ensureJwt, chatController.getConversations);

router.put('/read/:otherUserId', ensureJwt, chatController.markAsRead);

router.get('/unread-count', ensureJwt, chatController.getUnreadCount);

router.post('/history/:receiverId', ensureJwt, chatController.sendMessage);

router.put('/task/:messageId/complete', ensureJwt, chatController.completeTask);

router.get('/trainee/:traineeId/progress', ensureJwt, chatController.gettraineeProgress);

router.get('/my-tasks', ensureJwt, chatController.getMyTasks);

router.get('/trainer/:trainerId/tasks', ensureJwt, chatController.getTasksFromtrainer);

module.exports = router;
