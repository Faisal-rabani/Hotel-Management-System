import mongoose from 'mongoose';

let cachedConnection: typeof mongoose | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;

export const connectDB = async (): Promise<typeof mongoose> => {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is missing');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        minPoolSize: 1,
        family: 4,
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 15000,
      })
      .then((conn) => {
        cachedConnection = conn;
        return conn;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error('MongoDB connection error:', error);
        throw error;
      });
  }

  return connectionPromise;
};
