const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  ticketId: {
    type: String,
    unique: true,
    required: true,
    default: () => `TKT-${Math.floor(1000 + Math.random() * 9000)}` 
  },

  // THE REPORTER: Can be a Buyer or a Vendor
  raisedBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  userRole: { 
    type: String, 
    enum: ['buyer', 'vendor'], 
    required: true 
  },

  // THE TARGET: Who is the complaint against? (Optional)
  targetUser: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },

  // THE CONTEXT: Is this about a specific Property or a specific Lead?
  relatedModel: { 
    type: String, 
    required: true, 
    enum: ['Lead', 'Property'] 
  },
  relatedId: { 
    type: mongoose.Schema.Types.ObjectId, 
    required: true, 
    refPath: 'relatedModel' 
  },

  // CONTENT
  subject: { type: String, required: true, trim: true },
  issueCategory: { 
    type: String, 
    required: true 
    // Examples: 'unresponsive_vendor', 'invalid_lead', 'pricing_mismatch'
  },
  description: { type: String, required: true },
  attachments: [{ type: String }], // URLs for screenshots

  // ADMIN CONTROLS
  status: { 
    type: String, 
    enum: ['pending', 'in-progress', 'resolved', 'closed'], 
    default: 'pending' 
  },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high', 'urgent'], 
    default: 'medium' 
  },
  adminNotes: { type: String } // Internal notes only admin can see
  
}, { timestamps: true });

const Ticket = mongoose.model('Ticket', ticketSchema);