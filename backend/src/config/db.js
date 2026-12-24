import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async () => {
  if (!env.mongoUri) {
    throw new Error('MONGODB_URI is not set. Configure it in your environment or .env file.');
  }

  let conn;
  try {
    conn = await mongoose.connect(env.mongoUri);
  } catch (error) {
    // On some Windows/Node.js setups, c-ares defaults to 127.0.0.1 which rejects SRV queries.
    const isSrvRefused =
      env.mongoUri.startsWith('mongodb+srv://') &&
      error?.code === 'ECONNREFUSED' &&
      String(error?.syscall || '').includes('querySrv');

    if (!isSrvRefused) {
      throw error;
    }

    const currentServers = dns.getServers();
    console.warn(
      `MongoDB SRV lookup refused by local DNS (${currentServers.join(', ')}). Retrying with public DNS resolvers...`,
    );
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    conn = await mongoose.connect(env.mongoUri);
  }

  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('MongoDB disconnected');
  }
};
