const express = require('express');
const router = express.Router();
const { ensureJwt } = require('../middleware/jwtAuth');
const { ensureGuest } = require('../middleware/auth');
const { apiRegister, apiRegistertrainer, apiLogin, apiMe, logout } = require('../controllers/authController');

router.post('/api/register', apiRegister);
router.post('/api/register-trainer', apiRegistertrainer);
router.post('/api/login', apiLogin);
router.get('/api/me', ensureJwt, apiMe);
router.post('/api/logout', logout);

router.get('/login', ensureGuest, (req, res) => res.render('auth/login', { title: 'Login' }));
router.get('/register', ensureGuest, (req, res) => res.render('auth/register', { title: 'Register' }));
router.get('/register-trainer', ensureGuest, (req, res) => res.render('auth/registertrainer', { title: 'Register as trainer' }));

module.exports = router;
