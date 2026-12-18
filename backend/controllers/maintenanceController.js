import Maintenance from '../models/Maintenance.js';
import Product from '../models/Product.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import {
  MAINTENANCE_STATUSES,
  cleanString,
  getBody,
  parseDateField,
  parseNonNegativeNumber,
  queryString,
  requireObjectId,
  roundMoney,
} from '../utils/validationUtils.js';
import { diffInDays, formatDateOnly, todayUTC } from '../utils/warrantyUtils.js';

const POPULATE_PRODUCT = { path: 'productId', select: 'productName brand' };

// Converts a record into the API shape, adding the dynamic fields isOverdue / daysUntilService
const serializeMaintenance = (record, today) => {
  const r = typeof record.toObject === 'function' ? record.toObject() : record;
  const populated = r.productId && r.productId._id ? r.productId : null;
  const days = diffInDays(today, r.serviceDate);
  return {
    _id: String(r._id),
    userId: String(r.userId),
    productId: String(populated ? populated._id : r.productId),
    product: populated
      ? { _id: String(populated._id), productName: populated.productName, brand: populated.brand }
      : null,
    serviceDate: formatDateOnly(r.serviceDate),
    serviceCost: r.serviceCost,
    description: r.description,
    nextServiceDate: formatDateOnly(r.nextServiceDate),
    status: r.status,
    isOverdue: r.status === 'upcoming' && days < 0,
    daysUntilService: r.status === 'upcoming' ? days : null, // negative = days overdue
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
};

// Builds validated fields. On update, missing fields keep their existing values.
const buildMaintenanceData = (body, existing) => {
  const today = todayUTC();
  const has = (key) => body[key] !== undefined;

  const merged = existing
    ? {
        serviceDate: existing.serviceDate,
        serviceCost: existing.serviceCost,
        description: existing.description,
        nextServiceDate: existing.nextServiceDate,
        status: existing.status,
      }
    : { serviceCost: 0, nextServiceDate: null };

  if (!existing || has('serviceDate')) merged.serviceDate = parseDateField(body.serviceDate, 'Service date');
  if (has('serviceCost')) merged.serviceCost = parseNonNegativeNumber(body.serviceCost, 'Service cost');
  if (!existing || has('description')) {
    merged.description = cleanString(body.description, 'Description', { required: true, max: 500 });
  }
  if (has('nextServiceDate')) {
    merged.nextServiceDate =
      body.nextServiceDate === null || body.nextServiceDate === ''
        ? null
        : parseDateField(body.nextServiceDate, 'Next service date');
  }
  if (!existing || has('status')) {
    if (!MAINTENANCE_STATUSES.includes(body.status)) {
      throw new AppError(`Status must be one of: ${MAINTENANCE_STATUSES.join(', ')}`, 400);
    }
    merged.status = body.status;
  }

  // Cross-field rules (checked on the final merged values)
  if (merged.status === 'completed' && merged.serviceDate > today) {
    throw new AppError(
      'A completed service cannot have a future service date. Send the actual service date (YYYY-MM-DD).',
      400
    );
  }
  if (merged.nextServiceDate && merged.nextServiceDate <= merged.serviceDate) {
    throw new AppError('Next service date must be later than the service date', 400);
  }
  return merged;
};

const findOwnedRecord = async (req) => {
  requireObjectId(req.params.id, 'maintenance ID');
  const record = await Maintenance.findOne({ _id: req.params.id, userId: req.user._id });
  if (!record) throw new AppError('Maintenance record not found', 404);
  return record;
};

export const createMaintenance = asyncHandler(async (req, res) => {
  const body = getBody(req);
  requireObjectId(body.productId, 'product ID');
  // Ownership check: the product must belong to the logged-in user
  const product = await Product.findOne({ _id: body.productId, userId: req.user._id }).select('_id');
  if (!product) throw new AppError('Product not found', 404);

  const data = buildMaintenanceData(body, null);
  const record = await Maintenance.create({ ...data, userId: req.user._id, productId: product._id });
  await record.populate(POPULATE_PRODUCT);

  res.status(201).json({
    success: true,
    message: 'Maintenance record added successfully',
    data: { record: serializeMaintenance(record, todayUTC()) },
  });
});

export const getMaintenanceRecords = asyncHandler(async (req, res) => {
  const today = todayUTC();
  const productId = queryString(req.query.productId, 'productId');
  const status = queryString(req.query.status, 'status');
  const overdue = queryString(req.query.overdue, 'overdue');
  const sort = queryString(req.query.sort, 'sort') || 'date_desc';

  const filter = { userId: req.user._id };
  if (productId) filter.productId = requireObjectId(productId, 'product ID');
  if (status) {
    if (!MAINTENANCE_STATUSES.includes(status)) {
      throw new AppError(`status must be one of: ${MAINTENANCE_STATUSES.join(', ')}`, 400);
    }
    filter.status = status;
  }
  if (overdue !== undefined) {
    if (!['true', 'false'].includes(overdue)) throw new AppError('overdue must be "true" or "false"', 400);
    if (overdue === 'true') {
      if (filter.status && filter.status !== 'upcoming') {
        throw new AppError('overdue=true can only be combined with status=upcoming', 400);
      }
      filter.status = 'upcoming';
      filter.serviceDate = { $lt: today };
    }
  }
  if (!['date_asc', 'date_desc'].includes(sort)) throw new AppError('sort must be date_asc or date_desc', 400);
  const dir = sort === 'date_asc' ? 1 : -1;

  const records = await Maintenance.find(filter).sort({ serviceDate: dir, _id: dir }).populate(POPULATE_PRODUCT);
  const items = records.map((r) => serializeMaintenance(r, today));

  // Summary of the (filtered) result. Expenses count COMPLETED records only.
  const summary = {
    totalCompletedExpense: roundMoney(
      items.filter((i) => i.status === 'completed').reduce((sum, i) => sum + i.serviceCost, 0)
    ),
    completedCount: items.filter((i) => i.status === 'completed').length,
    upcomingCount: items.filter((i) => i.status === 'upcoming' && !i.isOverdue).length,
    overdueCount: items.filter((i) => i.isOverdue).length,
  };

  res.json({
    success: true,
    message: 'Maintenance records fetched successfully',
    data: { count: items.length, summary, records: items },
  });
});

export const getMaintenanceById = asyncHandler(async (req, res) => {
  const record = await findOwnedRecord(req);
  await record.populate(POPULATE_PRODUCT);
  res.json({
    success: true,
    message: 'Maintenance record fetched successfully',
    data: { record: serializeMaintenance(record, todayUTC()) },
  });
});

export const updateMaintenance = asyncHandler(async (req, res) => {
  const body = getBody(req);
  const record = await findOwnedRecord(req);

  if (body.productId !== undefined && String(body.productId) !== String(record.productId)) {
    throw new AppError('A maintenance record cannot be moved to another product', 400);
  }
  Object.assign(record, buildMaintenanceData(body, record));
  await record.save();
  await record.populate(POPULATE_PRODUCT);

  res.json({
    success: true,
    message: 'Maintenance record updated successfully',
    data: { record: serializeMaintenance(record, todayUTC()) },
  });
});

export const deleteMaintenance = asyncHandler(async (req, res) => {
  const record = await findOwnedRecord(req);
  await Maintenance.deleteOne({ _id: record._id, userId: req.user._id });
  res.json({ success: true, message: 'Maintenance record deleted successfully', data: {} });
});