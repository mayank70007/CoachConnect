const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const { getProfile, postProfile, deleteAccount } = require('../controllers/profileController');
const upload = require('../middleware/upload');

router.get('/', ensureAuth, getProfile);
router.post('/', ensureAuth, upload.single('avatar'), postProfile);
router.post('/delete', ensureAuth, deleteAccount);

module.exports = router;
