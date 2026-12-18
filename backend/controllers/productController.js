import Product from '../models/Product.js';
import Maintenance from '../models/Maintenance.js';
import { deleteFileFromGridFS } from '../services/documentService.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import {
  CATEGORIES,
  MAX_WARRANTY_MONTHS,
  cleanString,
  escapeRegex,
  getBody,
  parseDateField,
  parseNonNegativeInteger,
  parseNonNegativeNumber,
  queryString,
  requireObjectId,
} from '../utils/validationUtils.js';
import {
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

  // Always recalculate the expiry from the final purchase date + duration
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
  if (!DB_SORTS[sort] && !EXPIRY_SORTS.includes(sort)) {
    throw new AppError(`sort must be one of: ${[...Object.keys(DB_SORTS), ...EXPIRY_SORTS].join(', ')}`, 400);
  }

  let query = Product.find(filter).lean();
  if (DB_SORTS[sort]) {
    query = query.sort(DB_SORTS[sort]);
    if (sort.startsWith('name')) query = query.collation({ locale: 'en', strength: 2 }); // case-insensitive
  }
  const products = await query;

  // Expiry sorts happen in JS so products WITHOUT a warranty always come last
  if (EXPIRY_SORTS.includes(sort)) {
    const direction = sort === 'expiry_asc' ? 1 : -1;
    products.sort((a, b) => {
      if (!a.warrantyExpiryDate && !b.warrantyExpiryDate) return 0;
      if (!a.warrantyExpiryDate) return 1;
      if (!b.warrantyExpiryDate) return -1;
      return (a.warrantyExpiryDate - b.warrantyExpiryDate) * direction;
    });
  }

  res.json({
    success: true,
    message: 'Products fetched successfully',
    data: { count: products.length, products: products.map((p) => serializeProduct(p, today)) },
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

  const fileIds = [product.invoiceDocument?.fileId, product.warrantyDocument?.fileId].filter(Boolean);
  const results = await Promise.all(fileIds.map((id) => deleteFileFromGridFS(id)));

  res.json({
    success: true,
    message: 'Product and related data deleted successfully',
    data: { deletedMaintenanceRecords, deletedDocuments: results.filter(Boolean).length },
  });
});