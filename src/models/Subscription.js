const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
  trainee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  trainer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  plan: {
    type: String,
    enum: ['7-day', '1-month', '3-month'],
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  daysRemaining: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled'],
    default: 'active'
  }
}, {
  timestamps: true
});

subscriptionSchema.methods.isValid = function() {
  return this.status === 'active' && new Date() <= this.endDate;
};

subscriptionSchema.methods.updateDaysRemaining = function() {
  const now = new Date();
  if (now > this.endDate) {
    this.status = 'expired';
    this.daysRemaining = 0;
  } else {
    const diffTime = this.endDate - now;
    this.daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
  return this.save();
};

module.exports = mongoose.model('Subscription', subscriptionSchema);
