import express from 'express';
import {
  createProduct,
  getProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  upsertExtendedWarranty,
  removeExtendedWarranty,
} from '../controllers/productController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getProducts);
router.post('/', protect, createProduct);
router.get('/:id', protect, getProductById);
router.put('/:id', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);
router.put('/:id/extended-warranty', protect, upsertExtendedWarranty);
router.delete('/:id/extended-warranty', protect, removeExtendedWarranty);

export default router;
