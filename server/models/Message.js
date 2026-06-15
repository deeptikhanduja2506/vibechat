const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // 1-on-1 logic
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation' }, // Group logic
  
  message: { type: String },
  messageType: { type: String, enum: ['text', 'image', 'pdf', 'docx'], default: 'text' },
  fileUrl: { type: String },
  
  seenStatus: { type: Boolean, default: false },
  
  // NEW: Edit & Delete flags
  isEdited: { type: Boolean, default: false },
  isDeleted: { type: Boolean, default: false },
  
  // NEW: Disappearing messages
  isDisappearing: { type: Boolean, default: false },
  expiresAt: { type: Date } // Will be set once seenStatus becomes true
}, { timestamps: true });

// TTL index for expiring messages. If expiresAt is set and time has passed, mongo deletes it.
messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Message', messageSchema);
