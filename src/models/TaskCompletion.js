const mongoose = require('mongoose');

const taskCompletionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    taskKey: { type: String, required: true },
    date: { type: Date, required: true, index: true }, // start of day
    xp: { type: Number, required: true }
  },
  { timestamps: true }
);

taskCompletionSchema.index({ user: 1, taskKey: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('TaskCompletion', taskCompletionSchema);
