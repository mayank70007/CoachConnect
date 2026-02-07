const Workout = require('../models/Workout');

async function getHome(req, res) {
  res.render('index', { title: 'Fitness Tracker' });
}

async function getDashboard(req, res) {
  if (req.user.role === 'trainer') {
    return res.render('trainerDashboard', { title: 'trainer Dashboard' });
  }
  
  const workouts = await Workout.find({ user: req.user._id }).sort({ date: -1 }).limit(10);
  const latest = workouts && workouts.length ? workouts[0].date : null;
  if (latest && (!req.user.lastWorkoutDate || latest > req.user.lastWorkoutDate)) {
    const { updateStreaks, assignBadges } = require('../utils/gamify');
    updateStreaks(req.user, latest);
    assignBadges(req.user);
    await req.user.save();
  }
  res.render('dashboard', { title: 'Dashboard', workouts });
}

module.exports = { getHome, getDashboard };
