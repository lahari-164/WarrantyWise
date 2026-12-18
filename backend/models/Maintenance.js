import mongoose from 'mongoose';
import { MAINTENANCE_STATUSES } from '../utils/validationUtils.js';

const maintenanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    serviceDate: { type: Date, required: [true, 'Service date is required'] },
    serviceCost: { type: Number, min: [0, 'Service cost cannot be negative'], default: 0 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 500 },
    nextServiceDate: { type: Date, default: null },
    status: { type: String, enum: MAINTENANCE_STATUSES, default: 'upcoming' },
  },
  { timestamps: true, collection: 'maintenances' }
);

maintenanceSchema.index({ userId: 1, productId: 1, serviceDate: -1 });
maintenanceSchema.index({ userId: 1, status: 1, serviceDate: 1 });

export default mongoose.model('Maintenance', maintenanceSchema);