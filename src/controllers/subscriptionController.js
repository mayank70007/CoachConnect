const Subscription = require('../models/Subscription');
const User = require('../models/User');

exports.getAlltrainersForSubscription = async (req, res) => {
  try {
    const trainers = await User.find({ role: 'trainer' })
      .select('name email specialty experience consultationFees avatarUrl')
      .sort('name');
    
    const trainersWithFees = trainers.map(doc => {
      const trainer = doc.toObject();
      if (!trainer.consultationFees) {
        trainer.consultationFees = {
          sevenDay: 500,
          oneMonth: 1500,
          threeMonth: 3500
        };
      }
      return trainer;
    });
    
    const activeSubscriptions = await Subscription.find({
      trainee: req.user._id,
      status: 'active'
    }).select('trainer');
    
    const subscribedtrainerIds = activeSubscriptions.map(sub => sub.trainer.toString());
    
    res.json({ 
      success: true, 
      trainers: trainersWithFees,
      subscribedtrainerIds 
    });
  } catch (err) {
    console.error('Error fetching trainers:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch trainers' });
  }
};

exports.getMySubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find({
      trainee: req.user._id,
      status: 'active'
    })
      .populate('trainer', 'name specialty email avatarUrl')
      .sort('-createdAt');
    
    const Message = require('../models/Message');
    for (let sub of subscriptions) {
      await sub.updateDaysRemaining();
      
      const unreadCount = await Message.countDocuments({
        sender: sub.trainer._id,
        receiver: req.user._id,
        read: false
      });
      
      const unreadTaskCount = await Message.countDocuments({
        sender: sub.trainer._id,
        receiver: req.user._id,
        read: false,
        isTask: true
      });
      
      sub._doc.unreadCount = unreadCount;
      sub._doc.unreadTaskCount = unreadTaskCount;
    }
    
    res.json({ success: true, subscriptions });
  } catch (err) {
    console.error('Error fetching subscriptions:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch subscriptions' });
  }
};

exports.purchaseSubscription = async (req, res) => {
  try {
    const { trainerId, plan } = req.body;
    
    if (!trainerId || !plan) {
      return res.status(400).json({ success: false, error: 'trainer ID and plan are required' });
    }
    
    const trainer = await User.findById(trainerId);
    if (!trainer || trainer.role !== 'trainer') {
      return res.status(404).json({ success: false, error: 'trainer not found' });
    }
    
    const existingSubscription = await Subscription.findOne({
      trainee: req.user._id,
      trainer: trainerId,
      status: 'active'
    });
    
    if (existingSubscription) {
      return res.status(400).json({ success: false, error: 'You already have an active subscription with this trainer' });
    }
    

    let days, price;
    switch (plan) {
      case '7-day':
        days = 7;
        price = trainer.consultationFees.sevenDay;
        break;
      case '1-month':
        days = 30;
        price = trainer.consultationFees.oneMonth;
        break;
      case '3-month':
        days = 90;
        price = trainer.consultationFees.threeMonth;
        break;
      default:
        return res.status(400).json({ success: false, error: 'Invalid plan' });
    }
    
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);
    
    const subscription = await Subscription.create({
      trainee: req.user._id,
      trainer: trainerId,
      plan,
      price,
      endDate,
      daysRemaining: days
    });
    
    const populatedSubscription = await Subscription.findById(subscription._id)
      .populate('trainer', 'name specialty email avatarUrl');
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user_${trainerId}`).emit('newSubscription', {
        trainee: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email
        },
        subscription: populatedSubscription,
        message: `${req.user.name} subscribed to your consultation (${plan})`
      });
    }
    
    res.json({ 
      success: true, 
      message: 'Subscription purchased successfully',
      subscription: populatedSubscription 
    });
  } catch (err) {
    console.error('Error purchasing subscription:', err);
    res.status(500).json({ success: false, error: 'Failed to purchase subscription' });
  }
};

exports.checkSubscription = async (req, res) => {
  try {
    const { trainerId } = req.params;
    
    const subscription = await Subscription.findOne({
      trainee: req.user._id,
      trainer: trainerId,
      status: 'active'
    });
    
    if (!subscription) {
      return res.json({ success: true, hasSubscription: false });
    }
    
    await subscription.updateDaysRemaining();
    
    const isValid = subscription.isValid();
    
    res.json({ 
      success: true, 
      hasSubscription: isValid,
      daysRemaining: subscription.daysRemaining,
      subscription 
    });
  } catch (err) {
    console.error('Error checking subscription:', err);
    res.status(500).json({ success: false, error: 'Failed to check subscription' });
  }
};

module.exports = exports;
