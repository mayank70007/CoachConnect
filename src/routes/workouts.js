const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { listWorkouts, createWorkout, deleteWorkout, getLogWorkoutPage, logWorkout } = require('../controllers/workoutController');

router.get('/', ensureAuth, listWorkouts);
router.post('/', ensureAuth, createWorkout);
router.get('/log', ensureAuth, getLogWorkoutPage);
router.post('/log', ensureAuth, logWorkout);
router.delete('/:id', ensureAuth, deleteWorkout);

module.exports = router;
