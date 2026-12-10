const mongoose = require('mongoose');
const { GROUPS } = require('../utils/blood');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  phone: { type: String, required: true, trim: true },
  bloodGroup: { type: String, enum: GROUPS, required: true },
  city: { type: String, required: true, trim: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  isAvailable: { type: Boolean, default: true },
  lastDonation: { type: Date, default: null },
  avatar: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
