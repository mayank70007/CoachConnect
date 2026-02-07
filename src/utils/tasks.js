const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
dayjs.extend(utc);
dayjs.extend(timezone);

const TASKS = [
  { key: 'run_30', title: 'Run 30 minutes', description: 'Get outside or hop on a treadmill for a solid 30-minute run.', xp: 50, type: 'cardio' },
  { key: 'walk_45', title: 'Walk 45 minutes', description: 'Take a long walk and clear your mind.', xp: 35, type: 'cardio' },
  { key: 'yoga_20', title: 'Yoga 20 minutes', description: 'Stretch, breathe, and reset your body.', xp: 30, type: 'mobility' },
  { key: 'hiit_15', title: 'HIIT 15 minutes', description: 'Short and intense to boost metabolism.', xp: 45, type: 'cardio' },
  { key: 'cycle_40', title: 'Cycle 40 minutes', description: 'Hop on a bike indoors or outdoors.', xp: 50, type: 'cardio' },
  { key: 'swim_20', title: 'Swim 20 minutes', description: 'Hit the pool and get those laps in.', xp: 55, type: 'cardio' },
  { key: 'strength_upper', title: 'Upper Body Strength', description: 'Push-ups, rows, presses—focus on upper body.', xp: 60, type: 'strength' },
  { key: 'strength_lower', title: 'Lower Body Strength', description: 'Squats, lunges, deadlifts—build those legs.', xp: 60, type: 'strength' },
  { key: 'core_10', title: 'Core Blast 10 minutes', description: 'Planks, crunches, leg raises—feel the burn.', xp: 25, type: 'core' },
  { key: 'steps_8k', title: '8,000 Steps', description: 'Hit at least 8K steps today.', xp: 40, type: 'general' },
  { key: 'hydrate_2l', title: 'Hydrate 2L', description: 'Drink two liters of water today.', xp:10, type: 'wellness' },
];

function getTasks() {
  return TASKS;
}

function pickDailyTask(seedDate = new Date()) {
  const start = dayjs(seedDate).startOf('day');
  const seed = parseInt(start.format('YYYYMMDD'), 10);
  const idx = seed % TASKS.length;
  return TASKS[idx];
}

function findTaskByKey(key) {
  return TASKS.find(t => t.key === key);
}

module.exports = { getTasks, pickDailyTask, findTaskByKey };
