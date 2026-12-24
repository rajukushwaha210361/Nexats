import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { ensureInitialAdmin } from './ensureAdmin.js';

dotenv.config();

async function seedAdmin() {
  const mongoUri = (process.env.MONGODB_URI || '').trim();
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required in .env to run seedAdmin.');
  }

  await connectDB();
  console.log('[seedAdmin] Connected to MongoDB.');

  const result = await ensureInitialAdmin({ strict: true });
  if (!result.created) {
    console.log(`[seedAdmin] Admin account already ready: ${result.email}`);
  }

  await disconnectDB();
}

seedAdmin().catch(async (error) => {
  console.error('[seedAdmin] Failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
