const mongoose = require('mongoose')

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
    },
    firstName: {
      type: String,
      trim: true,
    },
    lastName: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ["buyer", "vendor", "admin"],
      default: "buyer",
    },
    status: {
      type: String,
      default: "active",
    },
    avatarUrl: String,
    isVerified: {
      type: Boolean,
      default: false,
    },
    preferences: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
    title: String,
    department: String,
    bio: String,
    languages: [String],
    specializations: [String],
    licenseNumber: String,
    experience: {
      type: Number,
      min: 0,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
    },
    totalDeals: {
      type: Number,
      default: 0,
    },
    totalSales: {
      type: Number,
      default: 0,
    },
    commissionRate: {
      type: Number,
      min: 0,
      max: 100,
    },
    workingHours: {
      monday: { start: String, end: String, available: { type: Boolean, default: false } },
      tuesday: { start: String, end: String, available: { type: Boolean, default: false } },
      wednesday: { start: String, end: String, available: { type: Boolean, default: false } },
      thursday: { start: String, end: String, available: { type: Boolean, default: false } },
      friday: { start: String, end: String, available: { type: Boolean, default: false } },
      saturday: { start: String, end: String, available: { type: Boolean, default: false } },
      sunday: { start: String, end: String, available: { type: Boolean, default: false } },
    },
    contactInfo: {
      address: String,
      city: String,
      state: String,
      zipCode: String,
      website: String,
      socialMedia: {
        facebook: String,
        twitter: String,
        linkedin: String,
        instagram: String,
      },
    },
    lastLoginAt: Date,
    Otp: {
      type: Number,
      default: null,
    },
    otpExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Add indexes
UserSchema.index({ role: 1 });
UserSchema.index({ createdAt: -1 });

module.exports =  mongoose.models.User || mongoose.model("User", UserSchema);