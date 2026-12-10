const mongoose = require('mongoose');

module.exports = mongoose.model('Notification', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['emergency', 'response', 'status', 'system'], default: 'system' },
  title: { type: String, required: true },
  message: { type: String, required: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodRequest' },
  read: { type: Boolean, default: false }
}, { timestamps: true }));
