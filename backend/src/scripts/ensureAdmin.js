import { BRAND_NAME } from '../constants/brand.js';
import Admin from '../models/Admin.js';
import { ensureEmailUniqueAcrossRoles } from '../modules/users/userLookup.js';

/**
 * Ensures the initial admin user from env vars exists in the `admins` collection.
 * Safe and idempotent: skips gracefully if ADMIN_EMAIL/ADMIN_PASSWORD are unset.
 */
export async function ensureInitialAdmin({ strict = false } = {}) {
  const email = (process.env.ADMIN_EMAIL || process.env.INITIAL_ADMIN_EMAIL || '')
    .trim()
    .toLowerCase();
  const password = process.env.ADMIN_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD || '';
  const name = (
    process.env.ADMIN_NAME ||
    process.env.INITIAL_ADMIN_NAME ||
    `${BRAND_NAME} Admin`
  ).trim();

  if (!email || !password) {
    if (strict) {
      throw new Error(
        'ADMIN_EMAIL and ADMIN_PASSWORD (or INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD) must be set in backend/.env before running seedAdmin.',
      );
    }
    return { skipped: true };
  }

  if (password.length < 8) {
    if (strict) {
      throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
    }
    console.warn('[ensureAdmin] ADMIN_PASSWORD is shorter than 8 characters; skipping auto-seed.');
    return { skipped: true };
  }

  const existing = await Admin.findOne({ email });
  if (existing) {
    if (existing.isActive === false) {
      existing.isActive = true;
      await existing.save();
      console.log(`[ensureAdmin] Restored active status for admin ${email}.`);
    }
    return { created: false, email };
  }

  await ensureEmailUniqueAcrossRoles(email, { excludeRole: 'admin' });

  await Admin.create({
    name,
    email,
    password,
    isActive: true,
  });

  console.log(`[ensureAdmin] Created initial admin account: ${email}`);
  return { created: true, email };
}
