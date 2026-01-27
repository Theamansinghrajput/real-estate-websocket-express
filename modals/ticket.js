const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * DEFINE THE SCHEMA
 */
const ticketSchema = new Schema(
  {
    ticketId: {
      type: String,
      unique: true,
      required: true,
      // Generates TKT-1000 to TKT-9999
      default: () => `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
    },
    raisedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Polymorphic Relationship Logic
    relatedModel: {
      type: String,
      required: true,
      default: 'other',
      enum: ['Property', 'Lead', 'other'],
    },
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Property',
    },
    leadId: {
      type: Schema.Types.ObjectId,
      ref: 'Lead',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'open', 'resolved', 'closed'],
      default: 'pending',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    adminNotes: {
      type: String,
    },
  },
  { 
    timestamps: true // Automatically adds createdAt and updatedAt
  }
);

/**
 * INDEXING & MODEL EXPORT
 */
// Indexing for faster dashboard queries
ticketSchema.index({ ticketId: 1, status: 1 });

const Ticket = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);

module.exports = Ticket;