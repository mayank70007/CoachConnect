const User = require('../models/User');
const Workout = require('../models/Workout');
const TaskCompletion = require('../models/TaskCompletion');

async function getProfile(req, res) {
  res.render('profile', { title: 'Your Profile' });
}

async function postProfile(req, res) {
  const { name } = req.body;
  try {
    if (!name || !name.trim()) {
      return res.redirect('/profile');
    }
    const update = { name: name.trim() };
    if (req.file && req.file.filename) {
      update.avatarUrl = `/uploads/${req.file.filename}`;
    }
    await User.findByIdAndUpdate(req.user._id, update, { new: true });
    res.redirect('/profile');
  } catch (err) {
    console.error(err);
    res.redirect('/profile');
  }
}

module.exports = { getProfile, postProfile };

async function deleteAccount(req, res) {
  try {
    const userId = req.user && req.user._id;
    if (!userId) return res.redirect('/');

    await Promise.all([
      Workout.deleteMany({ user: userId }),
      TaskCompletion.deleteMany({ user: userId })
    ]);
    await User.deleteOne({ _id: userId });

    if (res.clearCookie) res.clearCookie('token');
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    return res.redirect('/profile');
  }
}

module.exports.deleteAccount = deleteAccount;
