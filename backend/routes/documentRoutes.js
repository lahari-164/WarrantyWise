import express from 'express';
import {
  uploadDocument,
  viewDocument,
  downloadDocument,
  deleteDocument,
} from '../controllers/documentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { handleFileUpload } from '../middleware/uploadMiddleware.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Mounted at /api/products, so these become /api/products/:id/documents/:type
router.post('/:id/documents/:type', protect, uploadLimiter, handleFileUpload, uploadDocument);
router.get('/:id/documents/:type/download', protect, downloadDocument);
router.get('/:id/documents/:type', protect, viewDocument);
router.delete('/:id/documents/:type', protect, deleteDocument);

export default router;