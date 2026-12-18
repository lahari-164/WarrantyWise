import mongoose from 'mongoose';

let bucket = null;

// Must be called AFTER mongoose has connected
export const initGridFS = () => {
  bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'documents', // creates documents.files and documents.chunks
  });
  return bucket;
};

export const getBucket = () => {
  if (!bucket) throw new Error('GridFS is not initialised. Connect to MongoDB first.');
  return bucket;
};