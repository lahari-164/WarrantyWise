import express from 'express';
import {
  createMaintenance,
  getMaintenanceRecords,
  getMaintenanceById,
  updateMaintenance,
  deleteMaintenance,
} from '../controllers/maintenanceController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', protect, getMaintenanceRecords);
router.post('/', protect, createMaintenance);
router.get('/:id', protect, getMaintenanceById);
router.put('/:id', protect, updateMaintenance);
router.delete('/:id', protect, deleteMaintenance);

export default router;