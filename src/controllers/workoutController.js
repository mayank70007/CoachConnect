const Workout = require('../models/Workout');
const User = require('../models/User');
const { calculateXP, updateStreaks, assignBadges } = require('../utils/gamify');

async function listWorkouts(req, res) {
  const workouts = await Workout.find({ user: req.user._id }).sort({ date: -1 }).limit(20);
  res.render('dashboard', { title: 'Dashboard', workouts });
}

async function createWorkout(req, res) {
  try {
    const { type, durationMinutes, calories, date } = req.body;
    const duration = parseInt(durationMinutes, 10);
    const cal = parseInt(calories || '0', 10);
    const workoutDate = date ? new Date(date) : new Date();

    if (!type || !duration || duration <= 0) {
      return res.redirect('/dashboard');
    }

  await Workout.create({ user: req.user._id, type, durationMinutes: duration, calories: cal, date: workoutDate });

  const xp = cal > 0 ? Math.max(1, Math.round(cal / 100)) : calculateXP(duration);
    req.user.xp += xp;
    updateStreaks(req.user, workoutDate);
    assignBadges(req.user);
    await req.user.save();

    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.redirect('/dashboard');
  }
}

async function deleteWorkout(req, res) {
  try {
    const workout = await Workout.findOne({ _id: req.params.id, user: req.user._id });
    if (!workout) {
      return res.redirect('/dashboard');
    }
    await workout.deleteOne();
  } catch (err) {
    console.error(err);
  }
  res.redirect('/dashboard');
}

function getLogWorkoutPage(req, res) {
  res.render('log', { title: 'Log Workout' });
}

async function logWorkout(req, res) {
  try {
    const { type, duration, date, notes, calories } = req.body;
    const durationMinutes = parseInt(duration, 10);
    const cal = parseInt(calories || '0', 10);

    if (!type || !date) {
      return res.redirect('/workouts/log');
    }

    const workoutDate = new Date(date);
    const durationToSave = (!durationMinutes || durationMinutes <= 0) ? 1 : durationMinutes;

    await Workout.create({
      user: req.user._id,
      type,
      durationMinutes: durationToSave,
      date: workoutDate,
      calories: cal,
      notes
    });

    const xp = cal > 0 ? Math.max(1, Math.round(cal / 100)) : calculateXP(durationMinutes);
    req.user.xp += xp;
    updateStreaks(req.user, workoutDate);
    assignBadges(req.user);
    await req.user.save();

    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.redirect('/workouts/log');
  }
}

module.exports = {
  listWorkouts,
  createWorkout,
  deleteWorkout,
  getLogWorkoutPage,
  logWorkout
};
