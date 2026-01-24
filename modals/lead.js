const mongoose = require("mongoose");
const { Schema } = mongoose;

const LeadSchema = new Schema(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { 
      type: String, 
      required: true, 
      trim: true, 
      lowercase: true 
    },
    phone: { type: String, trim: true },
    leadType: {
      type: String,
      enum: ["inquiry", "viewing_request", "brochure_download", "callback_request", "chat"],
      default: "inquiry",
    },
    source: { type: String, default: "website", trim: true },
    message: { type: String, trim: true },
    propertyId: { type: Schema.Types.ObjectId, ref: "Property" },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    budgetMin: { type: Number, min: 0 },
    budgetMax: { type: Number, min: 0 },
    preferredAreas: [{ type: String, trim: true }],
    propertyTypes: [{ type: String, trim: true }],
    score: { type: Number, default: 0, min: 0, max: 100 },
    qualificationStatus: {
      type: String,
      enum: ["new", "qualified", "unqualified", "contacted", "converted"],
      default: "new",
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    utmSource: { type: String, trim: true },
    utmMedium: { type: String, trim: true },
    utmCampaign: { type: String, trim: true },
    referrer: { type: String, trim: true },
    ipAddress: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    nationality: { type: String, trim: true },
    occupation: { type: String, trim: true },
    company: { type: String, trim: true },
    investmentPurpose: {
      type: String,
      enum: ["primary_residence", "investment", "vacation_home", "commercial"],
    },
    financingRequired: { type: Boolean },
    timeframe: {
      type: String,
      enum: ["immediate", "1_3_months", "3_6_months", "6_12_months", "over_1_year"],
    },
    previousInteractions: [
      {
        type: {
          type: String,
          required: true,
          enum: ["call", "email", "meeting", "whatsapp", "sms"],
        },
        date: { type: Date, required: true },
        notes: { type: String, trim: true },
        outcome: { type: String, trim: true },
        agentId: { type: Schema.Types.ObjectId, ref: "User" },
      },
    ],
    tags: [{ type: String, trim: true }],
    priority: {
      type: String,
      enum: ["low", "medium", "high", "urgent"],
      default: "medium",
    },
    lastContactedAt: { type: Date },
    nextFollowUpAt: { type: Date },
    conversionDate: { type: Date },
    conversionValue: { type: Number, min: 0 },
    leadSource: {
      channel: { type: String, trim: true },
      campaign: { type: String, trim: true },
      medium: { type: String, trim: true },
      content: { type: String, trim: true },
      term: { type: String, trim: true },
    },
    geoLocation: {
      country: { type: String, trim: true },
      city: { type: String, trim: true },
      region: { type: String, trim: true },
      coordinates: [{ type: Number }],
    },
    deviceInfo: {
      device: { type: String, trim: true },
      browser: { type: String, trim: true },
      os: { type: String, trim: true },
      isMobile: { type: Boolean },
    },
  },
  {
    timestamps: true,
  }
);

// --- INDEXES ---
LeadSchema.index({ email: 1 });
LeadSchema.index({ createdAt: -1 });
LeadSchema.index({ qualificationStatus: 1 });
LeadSchema.index({ assignedTo: 1 });
LeadSchema.index({ score: -1 });
LeadSchema.index({ priority: 1 });
LeadSchema.index({ nextFollowUpAt: 1 });
LeadSchema.index({ source: 1 });
LeadSchema.index({ leadType: 1 });
LeadSchema.index({ budgetMin: 1, budgetMax: 1 });
LeadSchema.index({ "geoLocation.country": 1 });
LeadSchema.index({ tags: 1 });

// --- MIDDLEWARE ---
LeadSchema.pre("save", function (next) {
  // Set priority based on score
  if (this.isModified("score")) {
    if (this.score >= 80) this.priority = "urgent";
    else if (this.score >= 60) this.priority = "high";
    else if (this.score >= 40) this.priority = "medium";
    else this.priority = "low";
  }

  // Set next follow-up date based on priority
  if (this.isNew || this.isModified("priority")) {
    const now = new Date();
    switch (this.priority) {
      case "urgent":
        this.nextFollowUpAt = new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes
        break;
      case "high":
        this.nextFollowUpAt = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour
        break;
      case "medium":
        this.nextFollowUpAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
        break;
      default:
        this.nextFollowUpAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
    }
  }

  next(); // Don't forget to call next()
});

// Use the production-ready export pattern
module.exports = mongoose.models.Lead || mongoose.model("Lead", LeadSchema);