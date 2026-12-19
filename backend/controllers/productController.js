import Product from '../models/Product.js';
import Maintenance from '../models/Maintenance.js';
import { deleteFileFromGridFS, getUserStorageUsage } from '../services/documentService.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import {
  CATEGORIES,
  MAX_WARRANTY_MONTHS,
  cleanString,
  escapeRegex,
  getBody,
  isPlainObject,
  parseDateField,
  parseNonNegativeInteger,
  parseNonNegativeNumber,
  queryString,
  requireObjectId,
} from '../utils/validationUtils.js';
import {
  EXTENDED_WARRANTY_STATUSES,
  OVERALL_WARRANTY_STATUSES,
  WARRANTY_STATUSES,
  calculateWarrantyExpiry,
  serializeProduct,
  todayUTC,
  warrantyStatusFilter,
} from '../utils/warrantyUtils.js';

// Supported ?sort= values (default: newest)
const DB_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name_asc: { productName: 1 },
  name_desc: { productName: -1 },
};
const EXPIRY_SORTS = ['expiry_asc', 'expiry_desc'];

// Validates and builds extended warranty fields while preserving any existing certificate metadata
const buildExtendedWarrantyData = (extBody, existingExt = null) => {
  if (!isPlainObject(extBody)) {
    throw new AppError('Extended warranty data must be a JSON object', 400);
  }
  const today = todayUTC();
  const provider = cleanString(extBody.provider, 'Warranty provider', { required: true, max: 100 });
  const planName = cleanString(extBody.planName, 'Warranty plan name', { max: 100 });
  const purchaseDate = parseDateField(extBody.purchaseDate, 'Extended warranty purchase date');
  if (purchaseDate > today) {
    throw new AppError('Extended warranty purchase date cannot be in the future', 400);
  }
  const cost = parseNonNegativeNumber(extBody.cost, 'Extended warranty cost');
  const coverageStartDate = parseDateField(extBody.coverageStartDate, 'Coverage start date');
  const coverageEndDate = parseDateField(extBody.coverageEndDate, 'Coverage end date');
  if (coverageEndDate < coverageStartDate) {
    throw new AppError('Coverage end date cannot be before the coverage start date', 400);
  }
  const policyNumber = cleanString(extBody.policyNumber, 'Policy number', { max: 80 });
  const notes = cleanString(extBody.notes, 'Extended warranty notes', { max: 1000 });

  const result = {
    provider,
    planName,
    purchaseDate,
    cost,
    coverageStartDate,
    coverageEndDate,
    policyNumber,
    notes,
  };

  if (existingExt?.document?.fileId) {
    result.document = existingExt.document;
  }

  return result;
};

// Reads ONLY allowlisted fields. userId / warrantyExpiryDate / documents sent by the client are ignored.
const buildProductData = (body, existing) => {
  const creating = !existing;
  const has = (key) => body[key] !== undefined;
  const today = todayUTC();
  const data = {};

  if (creating || has('productName')) {
    data.productName = cleanString(body.productName, 'Product name', { required: true, max: 100 });
  }
  if (creating || has('brand')) data.brand = cleanString(body.brand, 'Brand', { required: true, max: 60 });
  if (creating || has('category')) {
    if (!CATEGORIES.includes(body.category)) {
      throw new AppError(`Category must be one of: ${CATEGORIES.join(', ')}`, 400);
    }
    data.category = body.category;
  }
  if (has('modelNumber')) data.modelNumber = cleanString(body.modelNumber, 'Model number', { max: 60 });
  if (has('serialNumber')) data.serialNumber = cleanString(body.serialNumber, 'Serial number', { max: 60 });
  if (creating || has('purchaseDate')) {
    const purchaseDate = parseDateField(body.purchaseDate, 'Purchase date');
    if (purchaseDate > today) throw new AppError('Purchase date cannot be in the future', 400);
    data.purchaseDate = purchaseDate;
  }
  if (creating || has('purchasePrice')) {
    data.purchasePrice = parseNonNegativeNumber(body.purchasePrice, 'Purchase price');
  }
  if (creating || has('warrantyDuration')) {
    data.warrantyDuration = parseNonNegativeInteger(body.warrantyDuration, 'Warranty duration (months)', {
      max: MAX_WARRANTY_MONTHS,
    });
  }
  if (has('notes')) data.notes = cleanString(body.notes, 'Notes', { max: 1000 });

  // Optional extended warranty on create/update (existing document metadata is always preserved)
  if (has('extendedWarranty') && body.extendedWarranty !== null) {
    data.extendedWarranty = buildExtendedWarrantyData(body.extendedWarranty, existing?.extendedWarranty);
  }

  // Always recalculate the original expiry from the final purchase date + duration
  const finalPurchaseDate = data.purchaseDate ?? existing?.purchaseDate;
  const finalDuration = data.warrantyDuration ?? existing?.warrantyDuration;
  data.warrantyExpiryDate = calculateWarrantyExpiry(finalPurchaseDate, finalDuration);

  return data;
};

// Finds a product only if it belongs to the logged-in user (otherwise 404)
const findOwnedProduct = async (req) => {
  requireObjectId(req.params.id, 'product ID');
  const product = await Product.findOne({ _id: req.params.id, userId: req.user._id });
  if (!product) throw new AppError('Product not found', 404);
  return product;
};

export const createProduct = asyncHandler(async (req, res) => {
  const data = buildProductData(getBody(req), null);
  const product = await Product.create({ ...data, userId: req.user._id });
  res.status(201).json({
    success: true,
    message: 'Product added successfully',
    data: { product: serializeProduct(product) },
  });
});

export const getProducts = asyncHandler(async (req, res) => {
  const today = todayUTC();
  const search = queryString(req.query.search, 'search');
  const category = queryString(req.query.category, 'category');
  const warrantyStatus = queryString(req.query.warrantyStatus, 'warrantyStatus');
  const overallStatus = queryString(req.query.overallStatus, 'overallStatus');
  const extendedWarrantyStatus = queryString(req.query.extendedWarrantyStatus, 'extendedWarrantyStatus');
  const hasExtendedWarranty = queryString(req.query.hasExtendedWarranty, 'hasExtendedWarranty');
  const sort = queryString(req.query.sort, 'sort') || 'newest';

  const filter = { userId: req.user._id };

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ productName: regex }, { brand: regex }];
  }
  if (category) {
    if (!CATEGORIES.includes(category)) throw new AppError(`category must be one of: ${CATEGORIES.join(', ')}`, 400);
    filter.category = category;
  }
  if (warrantyStatus) {
    if (!WARRANTY_STATUSES.includes(warrantyStatus)) {
      throw new AppError(`warrantyStatus must be one of: ${WARRANTY_STATUSES.join(', ')}`, 400);
    }
    Object.assign(filter, warrantyStatusFilter(warrantyStatus, today));
  }
  if (overallStatus && !OVERALL_WARRANTY_STATUSES.includes(overallStatus)) {
    throw new AppError(`overallStatus must be one of: ${OVERALL_WARRANTY_STATUSES.join(', ')}`, 400);
  }
  if (extendedWarrantyStatus && !EXTENDED_WARRANTY_STATUSES.includes(extendedWarrantyStatus)) {
    throw new AppError(
      `extendedWarrantyStatus must be one of: ${EXTENDED_WARRANTY_STATUSES.join(', ')}`,
      400
    );
  }
  if (hasExtendedWarranty !== undefined) {
    if (!['true', 'false'].includes(hasExtendedWarranty)) {
      throw new AppError('hasExtendedWarranty must be "true" or "false"', 400);
    }
    filter.extendedWarranty = hasExtendedWarranty === 'true' ? { $ne: null } : null;
  }
  if (!DB_SORTS[sort] && !EXPIRY_SORTS.includes(sort)) {
    throw new AppError(`sort must be one of: ${[...Object.keys(DB_SORTS), ...EXPIRY_SORTS].join(', ')}`, 400);
  }

  let query = Product.find(filter).lean();
  if (DB_SORTS[sort]) {
    query = query.sort(DB_SORTS[sort]);
    if (sort.startsWith('name')) query = query.collation({ locale: 'en', strength: 2 }); // case-insensitive
  }
  const products = await query;

  let serialized = products.map((p) => serializeProduct(p, today));

  // Dynamic coverage status filters computed from actual UTC dates
  if (overallStatus) {
    serialized = serialized.filter((p) => p.overallWarrantyStatus === overallStatus);
  }
  if (extendedWarrantyStatus) {
    serialized = serialized.filter((p) => p.extendedWarrantyStatus === extendedWarrantyStatus);
  }

  // Expiry sorts use effectiveWarrantyEndDate so products WITHOUT any coverage always come last
  if (EXPIRY_SORTS.includes(sort)) {
    const direction = sort === 'expiry_asc' ? 1 : -1;
    serialized.sort((a, b) => {
      if (!a.effectiveWarrantyEndDate && !b.effectiveWarrantyEndDate) return 0;
      if (!a.effectiveWarrantyEndDate) return 1;
      if (!b.effectiveWarrantyEndDate) return -1;
      return a.effectiveWarrantyEndDate.localeCompare(b.effectiveWarrantyEndDate) * direction;
    });
  }

  res.json({
    success: true,
    message: 'Products fetched successfully',
    data: { count: serialized.length, products: serialized },
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req);
  res.json({ success: true, message: 'Product fetched successfully', data: { product: serializeProduct(product) } });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req);
  const data = buildProductData(getBody(req), product);
  Object.assign(product, data);
  await product.save(); // runs schema validators
  res.json({ success: true, message: 'Product updated successfully', data: { product: serializeProduct(product) } });
});

// Adds or updates extended warranty information while preserving any uploaded certificate
export const upsertExtendedWarranty = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req);
  const hadExisting = Boolean(product.extendedWarranty);
  const nextExt = buildExtendedWarrantyData(getBody(req), product.extendedWarranty);
  product.extendedWarranty = nextExt;
  await product.save();

  res.status(hadExisting ? 200 : 201).json({
    success: true,
    message: hadExisting
      ? 'Extended warranty updated successfully'
      : 'Extended warranty added successfully',
    data: { product: serializeProduct(product) },
  });
});

// Removes extended warranty info and deletes its GridFS certificate if present
export const removeExtendedWarranty = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req);
  if (!product.extendedWarranty) {
    throw new AppError('No extended warranty found for this product', 404);
  }

  const certFileId = product.extendedWarranty.document?.fileId || null;
  product.extendedWarranty = null;
  await product.save();

  const certificateDeleted = certFileId ? await deleteFileFromGridFS(certFileId) : false;
  const storage = await getUserStorageUsage(req.user._id);

  res.json({
    success: true,
    message: certFileId && !certificateDeleted
      ? 'Extended warranty removed. Storage cleanup will be retried manually.'
      : 'Extended warranty removed successfully',
    data: {
      product: serializeProduct(product),
      deletedCertificate: Boolean(certificateDeleted),
      storage,
    },
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findOwnedProduct(req);

  // 1) Delete the product itself. 2) Delete related data. Steps 2-3 are best-effort (no cross-collection transaction).
  await Product.deleteOne({ _id: product._id, userId: req.user._id });

  let deletedMaintenanceRecords = 0;
  try {
    const result = await Maintenance.deleteMany({ productId: product._id, userId: req.user._id });
    deletedMaintenanceRecords = result.deletedCount;
  } catch (err) {
    console.error('Failed to delete maintenance records for product:', err.message);
  }

  const fileIds = [
    product.invoiceDocument?.fileId,
    product.warrantyDocument?.fileId,
    product.extendedWarranty?.document?.fileId,
  ].filter(Boolean);
  const results = await Promise.all(fileIds.map((id) => deleteFileFromGridFS(id)));

  res.json({
    success: true,
    message: 'Product and related data deleted successfully',
    data: { deletedMaintenanceRecords, deletedDocuments: results.filter(Boolean).length },
  });
});
