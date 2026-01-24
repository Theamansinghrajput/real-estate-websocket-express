const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema({
  // The person who started the chat (Buyer)
  creatorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  // The person receiving the inquiry (Vendor/Agent)
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  // Used for fast querying: "Find all chats I am part of"
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  }],
  // Reference to the Property this chat is about
  propertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property", 
    required: false // Optional, in case of general inquiries
  },
  leadId:{
    type:mongoose.Schema.Types.ObjectId,
    ref:'Lead',
    required:false,
  },
  supportId:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"Support"

  },
  lastMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "ChatMessage"
  },

  lastMessageAt: {
    type: Date,
    default: Date.now
  }
}, { 
  timestamps: true, 
  versionKey: false 
});

// INDEXES: This makes your app stay fast even with 100,000+ users
conversationSchema.index({ participants: 1 }); 
conversationSchema.index({ lastMessageAt: -1 });

module.exports = mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);