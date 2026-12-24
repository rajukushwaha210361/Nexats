import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import Admin from '../models/Admin.js';
import Employee from '../models/Employee.js';
import Student from '../models/Student.js';

dotenv.config();

/**
 * One-time safe migration script:
 * Copies existing documents from the legacy `users` collection into
 * `admins`, `employees`, and `students` collections (preserving `_id` and password hashes).
 * Does NOT delete the legacy `users` collection so you can verify first.
 */
async function migrateUsersToCollections() {
  await connectDB();

  const legacyUsersCol = mongoose.connection.collection('users');
  const legacyUsers = await legacyUsersCol.find({}).toArray();

  if (legacyUsers.length === 0) {
    console.log('[migrateUsers] No documents found in legacy `users` collection.');
    await disconnectDB();
    return;
  }

  const counts = { admin: 0, employee: 0, student: 0, skipped: 0 };

  for (const doc of legacyUsers) {
    const role = ['admin', 'employee', 'student'].includes(doc.role) ? doc.role : 'student';
    const base = {
      _id: doc._id,
      name: doc.name,
      email: String(doc.email || '').trim().toLowerCase(),
      password: doc.password || '',
      phone: doc.phone || '',
      avatar: doc.avatar || doc.profilePicture || '',
      avatarPublicId: doc.avatarPublicId || '',
      isActive: doc.isActive !== false,
      lastLogin: doc.lastLogin || null,
      pendingEmailChange: doc.pendingEmailChange || { email: '', otpHash: '', expiresAt: null },
      pendingPhoneChange: doc.pendingPhoneChange || { phone: '', otpHash: '', expiresAt: null },
      passwordResetTokenHash: doc.passwordResetTokenHash || '',
      passwordResetExpiresAt: doc.passwordResetExpiresAt || null,
      loginHistory: Array.isArray(doc.loginHistory) ? doc.loginHistory : [],
      createdAt: doc.createdAt || new Date(),
      updatedAt: doc.updatedAt || new Date(),
    };

    let targetCollection;
    let payload;

    if (role === 'admin') {
      targetCollection = Admin.collection;
      payload = base;
    } else if (role === 'employee') {
      targetCollection = Employee.collection;
      payload = {
        ...base,
        permissions: Array.isArray(doc.permissions) ? doc.permissions : [],
        createdBy: doc.createdBy || null,
        accountStatus: doc.accountStatus || 'active',
      };
    } else {
      targetCollection = Student.collection;
      payload = {
        ...base,
        profilePicture: doc.profilePicture || doc.avatar || '',
        googleId: doc.googleId || '',
        authProvider: doc.authProvider || 'local',
        isVerified: Boolean(doc.isVerified ?? doc.emailVerified),
        emailVerified: Boolean(doc.emailVerified ?? doc.isVerified),
        academic: doc.academic || {},
        address: doc.address || '',
        socials: doc.socials || {},
        notificationPreferences: doc.notificationPreferences || {},
        privacySettings: doc.privacySettings || {},
        accountStatus: doc.accountStatus || 'active',
        accountRequestReason: doc.accountRequestReason || '',
        accountRequestedAt: doc.accountRequestedAt || null,
        emailVerificationTokenHash: doc.emailVerificationTokenHash || '',
        emailVerificationExpiresAt: doc.emailVerificationExpiresAt || null,
      };
    }

    const res = await targetCollection.updateOne(
      { _id: doc._id },
      { $setOnInsert: payload },
      { upsert: true },
    );

    if (res.upsertedCount > 0) {
      counts[role] += 1;
    } else {
      counts.skipped += 1;
    }
  }

  console.log(
    `[migrateUsers] Done. Inserted -> admins: ${counts.admin}, employees: ${counts.employee}, students: ${counts.student}, already existed/skipped: ${counts.skipped}.`,
  );
  console.log('[migrateUsers] Legacy `users` collection was preserved for verification.');
  await disconnectDB();
}

migrateUsersToCollections().catch(async (error) => {
  console.error('[migrateUsers] Failed:', error.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
