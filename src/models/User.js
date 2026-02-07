const mongoose = require('mongoose');

const BadgeLevels = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    role: { type: String, enum: ['user', 'trainer'], default: 'user' },
    specialty: { type: String, default: '' },
    experience: { type: Number, default: 0 }, // Years of experience for trainers
    consultationFees: {
      sevenDay: { type: Number, default: 500 },
      oneMonth: { type: Number, default: 1500 },
      threeMonth: { type: Number, default: 3500 }
    },
    xp: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastWorkoutDate: { type: Date },
    badges: { type: [String], enum: BadgeLevels, default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
