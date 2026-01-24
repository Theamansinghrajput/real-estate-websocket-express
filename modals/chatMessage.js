const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema({
  conversationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Conversation",
    required: true,
    index: true 
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  text: {
    type: String,
    required: function() { return this.messageType === 'text'; },
    trim: true,
    maxLength: 2000 
  },
  messageType: {
    type: String,
    enum: ["text", "image", "document", "property_link"],
    default: "text"
  },
  fileUrl: String,
  status: {
    type: String,
    enum: ["sent", "delivered", "seen"],
    default: "sent"
  },
  // Useful for your real estate app
  relatedProperty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property" 
  }
}, { 
  timestamps: true,
  versionKey: false 
});

// Optimization: Fast retrieval for chat history
chatMessageSchema.index({ conversationId: 1, createdAt: 1 });

// FIX FOR OverwriteModelError:
module.exports = mongoose.models.ChatMessage || mongoose.model("ChatMessage", chatMessageSchema);