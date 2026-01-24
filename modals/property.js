const mongoose = require("mongoose");
const { Schema } = mongoose;

// --- Sub-Schemas ---

// Nearby Amenity Schema
const NearbyAmenitySchema = new Schema({
  title: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  distance: { type: String, required: true, trim: true }
}, { _id: false });

// Property Specification Schema
const PropertySpecificationSchema = new Schema({
  title: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  size: { type: String, required: true, trim: true }
}, { _id: false });

// Price History Schema
const PriceHistorySchema = new Schema({
  price: { type: Number, required: true },
  date: { type: Date, required: true, default: Date.now },
  reason: { type: String, required: true }
}, { _id: false });

// --- Main Property Schema ---

const PropertySchema = new Schema(
  {
    title: { 
      type: String, 
      required: true, 
      trim: true,
      maxlength: 200 
    },
    propertyType: {
      type: String,
      required: true,
      enum: ["villa", "apartment", "townhouse", "penthouse", "office"],
    },
    status: {
      type: String,
      required: true,
      enum: ["available", "sold", "reserved", "off_market"],
      default: "available",
    },
    price: { 
      type: Number, 
      required: true, 
      min: 0 
    },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    projectStatus: {
      type: String,
      required: true,
      enum: ["completed", "construction", "off_plan", "ready"],
    },
    
    // Details
    sizeSqft: { type: Number, min: 0 },
    bedrooms: { type: Number, min: 0 },
    bathrooms: { type: Number, min: 0 },
    yearBuilt: { type: String },
    garage: { type: String, trim: true },
    parkingSpaces: { type: Number, min: 0 },
    highlight: { 
      type: String, 
      enum: ["featured", "hot", "new", ""], 
      default: "" 
    },
    
    features: [{ type: String, trim: true }],
    amenities: [{ type: String, trim: true }],
    
    propertySpecification: { 
      type: [PropertySpecificationSchema], 
      default: [] 
    },
    
    pricePerSqft: { type: Number, min: 0 },
    priceHistory: [PriceHistorySchema],
    
    province: {
      type: String,
      required: true,
      enum: ["dubai", "abudhabi", "sharjah"],
    },
    nearbyAmenities: { 
      type: [NearbyAmenitySchema], 
      default: [] 
    },

    // System / Relationship Fields
    vendorId: { 
      type: Schema.Types.ObjectId, 
      ref: "User", 
      required: true,
      index: true 
    },
    leadId: [{
      type: Schema.Types.ObjectId,
      ref: "Lead",
      default: []
    }],
    mediaId: [{ 
      type: Schema.Types.ObjectId, 
      ref: "FileMedia",
      default: [] 
    }],
    description: { type: String, trim: true },
    state: { type: String, default: "UAE", trim: true },
    images: [{ type: String }],
    slug: { 
      type: String, 
      unique: true, 
      sparse: true,
      trim: true 
    },
    isFeatured: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// --- VIRTUALS ---

PropertySchema.virtual('formattedPrice').get(function() {
  return this.price?.toLocaleString('en-US', {
    style: 'currency',
    currency: 'AED',
    minimumFractionDigits: 0
  });
});

PropertySchema.virtual('formattedPricePerSqft').get(function() {
  if (!this.pricePerSqft) return '';
  return this.pricePerSqft.toLocaleString('en-US', {
    style: 'currency',
    currency: 'AED',
    minimumFractionDigits: 0
  });
});

// --- INDEXES ---

PropertySchema.index({ status: 1, isFeatured: 1 });
PropertySchema.index({ propertyType: 1, province: 1 });
PropertySchema.index({ price: 1 });
PropertySchema.index({ vendorId: 1, createdAt: -1 });
PropertySchema.index({ city: 1, area: 1 });
PropertySchema.index({ projectStatus: 1, propertyType: 1 });
PropertySchema.index({ highlight: 1, createdAt: -1 });

// --- MIDDLEWARE ---

// Pre-save for Slugs and Calculations
PropertySchema.pre("save", async function (next) {
  try {
    // 1. Slug Generation
    if (!this.slug && this.title) {
      const baseSlug = this.title
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/--+/g, '-')
        .trim();
      
      const PropertyModel = mongoose.model("Property");
      let slug = baseSlug;
      let counter = 1;
      
      while (await PropertyModel.findOne({ slug, _id: { $ne: this._id } })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }
      this.slug = slug;
    }

    // 2. Price Per Sqft Calculation
    if (this.price && this.sizeSqft && this.sizeSqft > 0) {
      this.pricePerSqft = Math.round(this.price / this.sizeSqft);
    }

    // 3. Price History Update
    if (this.isModified("price") && !this.isNew) {
      if (!this.priceHistory) this.priceHistory = [];
      
      const lastPrice = this.priceHistory.length > 0 
        ? this.priceHistory[this.priceHistory.length - 1].price 
        : null;
      
      if (lastPrice !== this.price) {
        this.priceHistory.push({
          price: this.price,
          date: new Date(),
          reason: "Price updated",
        });
      }
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

// --- EXPORT ---

// Safety pattern to prevent OverwriteModelError
module.exports = mongoose.models.Property || mongoose.model("Property", PropertySchema);