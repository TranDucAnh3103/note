const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  actions: { type: [mongoose.Schema.Types.Mixed], required: true },
  status: { type: String, default: 'pending' },
  result: mongoose.Schema.Types.Mixed,
});

module.exports = mongoose.model('AiChatProposal', schema);
