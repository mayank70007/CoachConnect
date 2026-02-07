const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { getTasksPage, completeTask } = require('../controllers/tasksController');

router.get('/', ensureAuth, getTasksPage);
router.post('/complete', ensureAuth, completeTask);

module.exports = router;
