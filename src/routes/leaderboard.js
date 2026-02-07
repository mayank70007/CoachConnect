const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { getLeaderboard } = require('../controllers/leaderboardController');

router.get('/', ensureAuth, getLeaderboard);

module.exports = router;
