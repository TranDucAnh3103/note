const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  status: { type: String, required: true, default: 'pending' },
  plan: mongoose.Schema.Types.Mixed,
  previous: mongoose.Schema.Types.Mixed,
  selection: mongoose.Schema.Types.Mixed,
  leaseUntil: Date,
  leaseToken: mongoose.Schema.Types.ObjectId,
  result: mongoose.Schema.Types.Mixed,
  undoResult: mongoose.Schema.Types.Mixed,
});

module.exports = mongoose.model('AiOrganizeOperation', schema);
