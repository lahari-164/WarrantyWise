import mongoose from 'mongoose';
import env from './env.js';

// Connects to MongoDB Atlas. Throws on failure so server.js can stop cleanly.
const connectDB = async () => {
  const conn = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

export default connectDB;