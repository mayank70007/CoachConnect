const dayjs = require('dayjs');
const { getTasks, pickDailyTask, findTaskByKey } = require('../utils/tasks');
const TaskCompletion = require('../models/TaskCompletion');
const { assignBadges, updateStreaks } = require('../utils/gamify');

function startOfDay(date = new Date()) {
  return dayjs(date).startOf('day').toDate();
}

async function getTasksPage(req, res) {
  const allTasks = getTasks();
  const daily = pickDailyTask(new Date());

  const today = startOfDay();
  const completions = await TaskCompletion.find({ user: req.user._id, date: today });
  const completedKeys = new Set(completions.map(c => c.taskKey));

  res.render('tasks', {
    title: 'Daily Tasks',
    dailyTask: daily,
    tasks: allTasks,
    completedKeys
  });
}

async function completeTask(req, res) {
  try {
    const { key } = req.body;
    const task = findTaskByKey(key);
    if (!task) {
      return res.redirect('/tasks');
    }

    const today = startOfDay();

    await TaskCompletion.create({
      user: req.user._id,
      taskKey: key,
      date: today,
      xp: task.xp
    });

    req.user.xp += task.xp;
    updateStreaks(req.user, today);
    assignBadges(req.user);
    await req.user.save();

  } catch (err) {
    if (err && err.code === 11000) {
    } else {
      console.error(err);
    }
  }
  res.redirect('/tasks');
}

module.exports = { getTasksPage, completeTask };
