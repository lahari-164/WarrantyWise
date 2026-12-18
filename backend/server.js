import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import connectDB from './config/db.js';
import { initGridFS } from './config/gridfs.js';
import { AppError } from './utils/appError.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

const app = express();

// Hosting providers (Render etc.) sit behind a proxy; needed for correct client IPs in rate limiting
if (env.isProduction) app.set('trust proxy', 1);

app.use(helmet()); // security headers

app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header = Postman/curl/server-to-server, which CORS does not apply to
      if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError('Origin not allowed by CORS', 403));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition'], // lets the frontend read the download filename
    maxAge: 600,
  })
);

app.use(express.json({ limit: '100kb' })); // request body size limit

// Health check (preserved)
app.get('/', (req, res) => {
  res.json({ success: true, message: 'WarrantyWise API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', documentRoutes); // /api/products/:id/documents/:type
app.use('/api/products', productRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason instanceof Error ? reason.message : reason);
});

// Connect to MongoDB FIRST, then initialise GridFS, then start listening
const startServer = async () => {
  try {
    await connectDB();
    initGridFS();
    app.listen(env.port, () => {
      console.log(`Server running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
};

startServer();