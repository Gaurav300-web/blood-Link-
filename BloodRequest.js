const mongoose = require('mongoose');
const { GROUPS } = require('../utils/blood');

const requestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  patientName: { type: String, required: true, trim: true, maxlength: 80 },
  bloodGroup: { type: String, enum: GROUPS, required: true },
  units: { type: Number, min: 1, max: 20, required: true },
  hospital: { type: String, required: true, trim: true, maxlength: 120 },
  city: { type: String, required: true, trim: true },
  contactPhone: { type: String, required: true, trim: true },
  urgency: { type: String, enum: ['critical', 'urgent', 'planned'], default: 'urgent' },
  neededBy: { type: Date },
  note: { type: String, trim: true, maxlength: 500 },
  document: { type: String, default: '' },          // private file name (never exposed directly)
  status: { type: String, enum: ['open', 'fulfilled', 'cancelled'], default: 'open' },
  verified: { type: Boolean, default: false },       // set by admin
  responders: [{
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

requestSchema.index({ status: 1, city: 1, bloodGroup: 1 });

module.exports = mongoose.model('BloodRequest', requestSchema);
