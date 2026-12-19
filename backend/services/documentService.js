import path from 'path';
import mongoose from 'mongoose';
import env from '../config/env.js';
import { getBucket } from '../config/gridfs.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/appError.js';

const EXTENSION_TYPES = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};
export const ALLOWED_EXTENSIONS = Object.keys(EXTENSION_TYPES);

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

// Detects the REAL file type from its first bytes ("magic numbers")
const detectContentType = (buffer) => {
  if (buffer.length < 8) return null;
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.subarray(0, 8).equals(pngSignature)) return 'image/png';
  return null;
};

// Keeps only safe characters and drops any path parts
const sanitizeFileName = (originalName, ext) => {
  const base = path.parse(path.basename(originalName || '')).name;
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9 _-]/g, '_')
    .replace(/_+/g, '_')
    .trim()
    .slice(0, 80);
  return `${cleaned || 'document'}${ext}`;
};

// Validates extension + real content + size, and returns safe metadata
export const validateUploadedFile = (file) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const expectedType = EXTENSION_TYPES[ext];
  if (!expectedType) throw new AppError('Unsupported file type. Allowed: PDF, JPG, JPEG, PNG', 415);
  if (!file.buffer || file.size === 0) throw new AppError('Uploaded file is empty', 400);
  if (file.size > env.maxDocumentSizeBytes) throw new AppError('File is too large', 413);

  const detectedType = detectContentType(file.buffer);
  if (!detectedType) throw new AppError('File content is not a valid PDF, JPG or PNG', 415);
  if (detectedType !== expectedType) throw new AppError('File content does not match its extension', 415);

  return { contentType: detectedType, fileName: sanitizeFileName(file.originalname, ext) };
};

// Sums document sizes from the product metadata (invoice, original warranty, extended warranty certificate)
export const calculateStorageUsage = (products) => {
  let usedBytes = 0;
  let documentCount = 0;
  for (const p of products) {
    for (const doc of [p.invoiceDocument, p.warrantyDocument, p.extendedWarranty?.document]) {
      if (doc && typeof doc.size === 'number') {
        usedBytes += doc.size;
        documentCount += 1;
      }
    }
  }
  const quotaBytes = env.storageQuotaBytes;
  return {
    usedBytes,
    quotaBytes,
    remainingBytes: Math.max(0, quotaBytes - usedBytes),
    usedPercent: Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10),
    documentCount,
    maxFileSizeBytes: env.maxDocumentSizeBytes,
  };
};

export const getUserStorageUsage = async (userId) => {
  const products = await Product.find({ userId })
    .select('invoiceDocument.size warrantyDocument.size extendedWarranty.document.size')
    .lean();
  return calculateStorageUsage(products);
};

// Streams an in-memory buffer into GridFS and resolves with the new file id
export const uploadFileToGridFS = (file, { fileName, contentType, userId, productId, type }) =>
  new Promise((resolve, reject) => {
    const stream = getBucket().openUploadStream(fileName, {
      metadata: { userId: toObjectId(userId), productId: toObjectId(productId), type, contentType },
    });
    stream.on('error', reject);
    stream.on('finish', () => resolve(stream.id));
    stream.end(file.buffer);
  });

export const openDownloadStream = (fileId) => getBucket().openDownloadStream(toObjectId(fileId));

// Never throws. Returns true if the file is gone, false if deletion failed (orphan possible).
export const deleteFileFromGridFS = async (fileId) => {
  try {
    await getBucket().delete(toObjectId(fileId));
    return true;
  } catch (err) {
    if (/FileNotFound/i.test(err.message)) return true; // already gone
    console.error('GridFS delete failed:', err.message);
    return false;
  }
};