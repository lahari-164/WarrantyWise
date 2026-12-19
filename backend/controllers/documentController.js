import env from '../config/env.js';
import Product from '../models/Product.js';
import {
  deleteFileFromGridFS,
  getUserStorageUsage,
  openDownloadStream,
  uploadFileToGridFS,
  validateUploadedFile,
} from '../services/documentService.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { DOCUMENT_TYPES, requireObjectId } from '../utils/validationUtils.js';
import { serializeDocument } from '../utils/warrantyUtils.js';

const FIELD_BY_TYPE = {
  invoice: 'invoiceDocument',
  warranty: 'warrantyDocument',
  'extended-warranty': 'extendedWarranty.document',
};

const LABEL_BY_TYPE = {
  invoice: 'invoice',
  warranty: 'warranty',
  'extended-warranty': 'extended warranty',
};

const readDocFromProduct = (product, type) => {
  if (type === 'extended-warranty') return product.extendedWarranty?.document || null;
  return product[FIELD_BY_TYPE[type]] || null;
};

// Validates :id and :type and loads the product only if it belongs to the user
const loadProductAndType = async (req) => {
  const { id, type } = req.params;
  requireObjectId(id, 'product ID');
  if (!DOCUMENT_TYPES.includes(type)) {
    throw new AppError('Document type must be "invoice", "warranty", or "extended-warranty"', 400);
  }
  const product = await Product.findOne({ _id: id, userId: req.user._id });
  if (!product) throw new AppError('Product not found', 404);
  return { product, type, field: FIELD_BY_TYPE[type], label: LABEL_BY_TYPE[type] };
};

export const uploadDocument = asyncHandler(async (req, res) => {
  const { product, type, field, label } = await loadProductAndType(req);

  if (type === 'extended-warranty' && !product.extendedWarranty) {
    throw new AppError(
      'Add extended warranty information before uploading an extended warranty certificate',
      400
    );
  }

  const file = req.file;

  // 1) Validate the NEW file first (extension, real signature, size)
  const { contentType, fileName } = validateUploadedFile(file);

  // 2) Quota check (a replaced file's old size is credited back)
  const oldDoc = readDocFromProduct(product, type);
  const usage = await getUserStorageUsage(req.user._id);
  if (usage.usedBytes - (oldDoc?.size || 0) + file.size > env.storageQuotaBytes) {
    throw new AppError(
      `Storage quota exceeded. Used ${usage.usedBytes} of ${env.storageQuotaBytes} bytes. Delete a document to free space.`,
      413
    );
  }

  // 3) Store the new file in GridFS
  const newFileId = await uploadFileToGridFS(file, {
    fileName,
    contentType,
    userId: req.user._id,
    productId: product._id,
    type,
  });

  // 4) Point the product at the new file. If this fails, remove the new file again.
  const metadata = { fileId: newFileId, fileName, contentType, size: file.size, uploadedAt: new Date() };
  try {
    const result = await Product.updateOne(
      { _id: product._id, userId: req.user._id },
      { $set: { [field]: metadata } }
    );
    if (result.matchedCount === 0) throw new AppError('Product not found', 404);
  } catch (err) {
    await deleteFileFromGridFS(newFileId);
    throw err;
  }

  // 5) Only now delete the old file (if deletion fails it stays as an unreferenced orphan)
  if (oldDoc?.fileId) await deleteFileFromGridFS(oldDoc.fileId);

  const storage = await getUserStorageUsage(req.user._id);
  res.status(oldDoc ? 200 : 201).json({
    success: true,
    message: oldDoc
      ? `${label} document replaced successfully`
      : `${label} document uploaded successfully`,
    data: { type, document: serializeDocument(metadata), storage },
  });
});

// Streams the file from GridFS. disposition = "inline" (view) or "attachment" (download)
const sendDocument = async (req, res, next, disposition) => {
  const { product, type, label } = await loadProductAndType(req);
  const doc = readDocFromProduct(product, type);
  if (!doc) throw new AppError(`No ${label} document uploaded for this product`, 404);

  res.setHeader('Content-Type', doc.contentType);
  res.setHeader('Content-Length', doc.size);
  res.setHeader(
    'Content-Disposition',
    `${disposition}; filename="${doc.fileName}"; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`
  );
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const stream = openDownloadStream(doc.fileId);
  stream.on('error', (err) => {
    console.error('GridFS read error:', err.message);
    if (!res.headersSent) {
      ['Content-Type', 'Content-Length', 'Content-Disposition'].forEach((h) => res.removeHeader(h));
      next(new AppError('Document could not be read from storage', 404));
    } else {
      res.destroy();
    }
  });
  res.on('close', () => stream.destroy());
  stream.pipe(res);
};

export const viewDocument = asyncHandler((req, res, next) => sendDocument(req, res, next, 'inline'));
export const downloadDocument = asyncHandler((req, res, next) => sendDocument(req, res, next, 'attachment'));

export const deleteDocument = asyncHandler(async (req, res) => {
  const { product, type, field, label } = await loadProductAndType(req);
  const doc = readDocFromProduct(product, type);
  if (!doc) throw new AppError(`No ${label} document uploaded for this product`, 404);

  // Remove the reference first, then the file (a failed file delete only leaves an unreferenced orphan)
  await Product.updateOne({ _id: product._id, userId: req.user._id }, { $unset: { [field]: '' } });
  const fileDeleted = await deleteFileFromGridFS(doc.fileId);

  const storage = await getUserStorageUsage(req.user._id);
  res.json({
    success: true,
    message: fileDeleted
      ? `${label} document deleted successfully`
      : `${label} document removed. Storage cleanup will be retried manually.`,
    data: { type, storage },
  });
});
