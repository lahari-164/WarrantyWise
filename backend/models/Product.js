import mongoose from 'mongoose';
import { CATEGORIES, MAX_WARRANTY_MONTHS } from '../utils/validationUtils.js';

// Metadata about a file stored in GridFS (embedded, no separate _id)
const documentSchema = new mongoose.Schema(
  {
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true },
    contentType: { type: String, required: true, enum: ['application/pdf', 'image/jpeg', 'image/png'] },
    size: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Optional extended warranty purchased separately from manufacturer coverage
const extendedWarrantySchema = new mongoose.Schema(
  {
    provider: { type: String, required: [true, 'Warranty provider is required'], trim: true, maxlength: 100 },
    planName: { type: String, trim: true, maxlength: 100, default: '' },
    purchaseDate: { type: Date, required: [true, 'Extended warranty purchase date is required'] },
    cost: { type: Number, required: [true, 'Extended warranty cost is required'], min: 0 }, // INR (0 allowed)
    coverageStartDate: { type: Date, required: [true, 'Coverage start date is required'] },
    coverageEndDate: { type: Date, required: [true, 'Coverage end date is required'] },
    policyNumber: { type: String, trim: true, maxlength: 80, default: '' },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    document: { type: documentSchema },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productName: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 100 },
    brand: { type: String, required: [true, 'Brand is required'], trim: true, maxlength: 60 },
    category: { type: String, required: [true, 'Category is required'], enum: CATEGORIES },
    modelNumber: { type: String, trim: true, maxlength: 60, default: '' },
    serialNumber: { type: String, trim: true, maxlength: 60, default: '' },
    purchaseDate: { type: Date, required: [true, 'Purchase date is required'] },
    purchasePrice: { type: Number, required: [true, 'Purchase price is required'], min: 0 }, // INR
    warrantyDuration: {
      type: Number,
      required: [true, 'Warranty duration is required'],
      min: 0,
      max: MAX_WARRANTY_MONTHS,
      validate: { validator: Number.isInteger, message: 'Warranty duration must be a whole number of months' },
    },
    warrantyExpiryDate: { type: Date, default: null }, // null = no warranty. Always calculated by the backend.
    invoiceDocument: { type: documentSchema },
    warrantyDocument: { type: documentSchema },
    extendedWarranty: { type: extendedWarrantySchema, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true, collection: 'products' }
);

// Indexes for the common user-specific queries
productSchema.index({ userId: 1, createdAt: -1 });
productSchema.index({ userId: 1, warrantyExpiryDate: 1 });
productSchema.index({ userId: 1, category: 1 });
productSchema.index({ userId: 1, 'extendedWarranty.coverageEndDate': 1 });

export default mongoose.model('Product', productSchema);
