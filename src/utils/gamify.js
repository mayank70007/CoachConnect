const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
dayjs.extend(utc);
dayjs.extend(timezone);
const DEFAULT_TZ = dayjs.tz.guess();
dayjs.tz.setDefault(DEFAULT_TZ);

function calculateXP(durationMinutes) {
  const blocks = Math.ceil(durationMinutes / 30);
  return blocks * 10;
}

function updateStreaks(user, workoutDate = new Date()) {
  const last = user.lastWorkoutDate ? dayjs(user.lastWorkoutDate).tz(DEFAULT_TZ).startOf('day') : null;
  const current = dayjs(workoutDate).tz(DEFAULT_TZ).startOf('day');

  if (!last) {
    user.currentStreak = 1;
  } else {
    const diff = current.diff(last, 'day');
    if (diff === 0) {
    } else if (diff === 1) {
      user.currentStreak += 1;
    } else if (diff > 1) {
      user.currentStreak = 1; // reset
    }
  }

  if (user.currentStreak > user.longestStreak) {
    user.longestStreak = user.currentStreak;
  }
  user.lastWorkoutDate = workoutDate;
}

function assignBadges(user) {
  const newBadges = new Set(user.badges);
  if (user.xp >= 100 && !newBadges.has('Bronze')) newBadges.add('Bronze');
  if (user.xp >= 500 && !newBadges.has('Silver')) newBadges.add('Silver');
  if (user.xp >= 1000 && !newBadges.has('Gold')) newBadges.add('Gold');
  if (user.xp >= 2500 && !newBadges.has('Platinum')) newBadges.add('Platinum');
  if (user.xp >= 5000 && !newBadges.has('Diamond')) newBadges.add('Diamond');
  user.badges = Array.from(newBadges);
}

module.exports = { calculateXP, updateStreaks, assignBadges };
