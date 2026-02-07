const express = require('express');
const router = express.Router();
const { ensureAuth } = require('../middleware/auth');
const subscriptionController = require('../controllers/subscriptionController');

router.get('/trainers', ensureAuth, subscriptionController.getAlltrainersForSubscription);

router.get('/my-subscriptions', ensureAuth, subscriptionController.getMySubscriptions);

router.post('/purchase', ensureAuth, subscriptionController.purchaseSubscription);

router.get('/check/:trainerId', ensureAuth, subscriptionController.checkSubscription);

module.exports = router;
