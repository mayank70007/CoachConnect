const express = require('express');
const router = express.Router();
const { ensureAuth, ensureGuest } = require('../middleware/auth');
const { getHome, getDashboard } = require('../controllers/indexController');

router.get('/', ensureGuest, getHome);
router.get('/dashboard', ensureAuth, getDashboard);

router.get('/log', ensureAuth, (req, res) => res.redirect('/workouts/log'));

module.exports = router;
