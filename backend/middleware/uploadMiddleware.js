import path from 'path';
import multer from 'multer';
import env from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { ALLOWED_EXTENSIONS } from '../services/documentService.js';

// Memory storage: the file lives in RAM (max 2 MB by default) and is never written to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxDocumentSizeBytes, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return cb(new AppError('Unsupported file type. Allowed: PDF, JPG, JPEG, PNG', 415));
    }
    cb(null, true);
  },
});

// Expects exactly one file in the form-data field named "file"
export const handleFileUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const mb = env.maxDocumentSizeBytes / (1024 * 1024);
          return next(new AppError(`File is too large. Maximum size is ${mb} MB`, 413));
        }
        return next(new AppError(`Upload error: send exactly one file in the "file" field`, 400));
      }
      return next(err);
    }
    if (!req.file) return next(new AppError('No file uploaded. Use form-data with a file field named "file"', 400));
    next();
  });
};