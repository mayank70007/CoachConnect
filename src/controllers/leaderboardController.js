const User = require('../models/User');

async function getLeaderboard(req, res) {
  const topXP = await User.find({ role: { $ne: 'trainer' } }, { name: 1, xp: 1, currentStreak: 1, longestStreak: 1 })
    .sort({ xp: -1 })
    .limit(10)
    .lean();
  const topStreak = await User.find({ role: { $ne: 'trainer' } }, { name: 1, xp: 1, currentStreak: 1, longestStreak: 1 })
    .sort({ currentStreak: -1, xp: -1 })
    .limit(10)
    .lean();

  res.render('leaderboard', { title: 'Leaderboard', topXP, topStreak });
}

module.exports = { getLeaderboard };
