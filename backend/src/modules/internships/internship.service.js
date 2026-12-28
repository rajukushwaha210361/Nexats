import mongoose from 'mongoose';
import Enrollment from '../enrollments/enrollment.model.js';
import Category from './category.model.js';
import Internship from './internship.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toSlug = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const normalizeSyllabus = (syllabus) => {
  if (Array.isArray(syllabus)) {
    return syllabus.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof syllabus === 'string') {
    return syllabus
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
};

const parseDurationWeeks = (durationWeeks, durationText) => {
  if (durationWeeks !== undefined && durationWeeks !== '' && durationWeeks !== null) {
    const n = Number.parseInt(durationWeeks, 10);
    if (!Number.isNaN(n) && n >= 1 && n <= 52) return n;
  }
  const match = String(durationText || '').match(/(\d+)/);
  if (match) {
    const n = Number.parseInt(match[1], 10);
    if (n >= 1 && n <= 52) return n;
  }
  return 4;
};

// ---------------- CATEGORIES ----------------
export const listCategories = async ({ includeInactive = false } = {}) => {
  const filter = includeInactive ? {} : { isActive: true };
  return Category.find(filter).sort({ order: 1, name: 1 });
};

export const createCategory = async (payload) => {
  const name = String(payload.name || '').trim();
  if (!name) throw createHttpError(400, 'Category name is required.');
  const slug = toSlug(payload.slug || name);
  if (!slug) throw createHttpError(400, 'Valid category slug is required.');

  const existing = await Category.findOne({ $or: [{ slug }, { name }] });
  if (existing) throw createHttpError(409, 'A category with this name or slug already exists.');

  return Category.create({
    name,
    slug,
    description: String(payload.description || '').trim(),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    order: Number(payload.order) || 0,
  });
};

export const updateCategory = async (id, payload) => {
  const cat = await Category.findById(id);
  if (!cat) throw createHttpError(404, 'Category not found.');

  if (payload.name !== undefined && String(payload.name).trim()) {
    cat.name = String(payload.name).trim();
  }
  if (payload.slug !== undefined && toSlug(payload.slug)) {
    cat.slug = toSlug(payload.slug);
  }
  if (payload.description !== undefined) {
    cat.description = String(payload.description || '').trim();
  }
  if (payload.isActive !== undefined) {
    cat.isActive = Boolean(payload.isActive);
  }
  if (payload.order !== undefined) {
    cat.order = Number(payload.order) || 0;
  }

  await cat.save();
  // Sync categorySlug on linked internships if slug changed
  await Internship.updateMany({ categoryId: cat._id }, { categorySlug: cat.slug });
  return cat;
};

export const deleteCategory = async (id) => {
  const deleted = await Category.findByIdAndDelete(id);
  if (!deleted) throw createHttpError(404, 'Category not found.');
  await Internship.updateMany({ categoryId: id }, { categoryId: null, categorySlug: '' });
  return deleted;
};

// ---------------- INTERNSHIPS ----------------
export const listInternships = async ({
  domain,
  category,
  search,
  includeInactive = false,
  user = null,
}) => {
  const filter = {};
  if (!includeInactive) {
    filter.isActive = true;
  }
  if (domain) {
    filter.domain = domain;
  }
  if (category && category !== 'all') {
    if (mongoose.Types.ObjectId.isValid(category)) {
      filter.categoryId = category;
    } else {
      filter.categorySlug = String(category).trim().toLowerCase();
    }
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { domain: regex }, { categorySlug: regex }];
  }

  const internships = await Internship.find(filter)
    .populate('categoryId', 'name slug isActive')
    .sort({ createdAt: -1 });

  const isStaff = user?.role === 'admin' || user?.role === 'employee';
  if (isStaff) {
    return internships;
  }

  const enrollmentByInternship = new Map();
  if (user?.role === 'student' && user?._id) {
    const myEnrollments = await Enrollment.find({
      user: user._id,
      itemType: 'internship',
      internship: { $ne: null },
      status: { $ne: 'cancelled' },
    })
      .select('_id internship paymentStatus')
      .lean();
    for (const enr of myEnrollments) {
      enrollmentByInternship.set(String(enr.internship), {
        enrollmentId: String(enr._id),
        paymentStatus: enr.paymentStatus || 'pending',
      });
    }
  }

  return internships.map((item) => {
    const obj = typeof item.toJSON === 'function' ? item.toJSON() : { ...item };
    const enrInfo = enrollmentByInternship.get(String(obj._id)) || null;
    const payStatus = enrInfo?.paymentStatus || null;
    const isVerified = payStatus === 'verified';
    return {
      ...obj,
      syllabus: isVerified ? obj.syllabus || [] : [],
      tasksLocked: !isVerified,
      isEnrolled: Boolean(enrInfo),
      enrollmentId: enrInfo?.enrollmentId || null,
      paymentStatus: payStatus,
    };
  });
};

export const getInternshipById = async (id, { includeInactive = false, user = null } = {}) => {
  const internship = await Internship.findById(id).populate('categoryId', 'name slug isActive');
  if (!internship || (!includeInactive && !internship.isActive)) {
    throw createHttpError(404, 'Internship not found.');
  }

  const isStaff = user?.role === 'admin' || user?.role === 'employee';
  if (isStaff) {
    return internship;
  }

  let payStatus = null;
  let enrollmentId = null;
  if (user?.role === 'student' && user?._id) {
    const enr = await Enrollment.findOne({
      user: user._id,
      itemType: 'internship',
      internship: internship._id,
      status: { $ne: 'cancelled' },
    })
      .select('_id paymentStatus')
      .lean();
    if (enr) {
      enrollmentId = String(enr._id);
      payStatus = enr.paymentStatus || 'pending';
    }
  }

  const obj = typeof internship.toJSON === 'function' ? internship.toJSON() : { ...internship };
  const isVerified = payStatus === 'verified';
  return {
    ...obj,
    syllabus: isVerified ? obj.syllabus || [] : [],
    tasksLocked: !isVerified,
    isEnrolled: Boolean(enrollmentId),
    enrollmentId,
    paymentStatus: payStatus,
  };
};

const resolveOrCreateCategory = async ({ categoryId, categoryName }) => {
  if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
    const existing = await Category.findById(categoryId);
    if (!existing) throw createHttpError(404, 'Selected category not found.');
    return existing;
  }

  const cleanName = String(categoryName || '').trim();
  if (!cleanName) return null;

  const slug = toSlug(cleanName);
  if (!slug) throw createHttpError(400, 'Invalid category name.');

  let category = await Category.findOne({
    $or: [
      { slug },
      { name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    ],
  });

  if (!category) {
    category = await Category.create({
      name: cleanName,
      slug,
      description: '',
      isActive: true,
      order: 0,
    });
  }
  return category;
};

export const createInternship = async (payload) => {
  const { title, domain, duration, durationWeeks, fee, isFree, syllabus, isActive, categoryId, categoryName } = payload;

  const resolvedIsFree = Boolean(isFree) || Number(fee) === 0;
  const resolvedFee = resolvedIsFree ? 0 : Number(fee);
  if (!resolvedIsFree && (!Number.isFinite(resolvedFee) || resolvedFee <= 0)) {
    throw createHttpError(400, 'Fee must be greater than 0 for paid internships.');
  }

  const resolvedCategory = await resolveOrCreateCategory({ categoryId, categoryName });

  const weeks = parseDurationWeeks(durationWeeks, duration);
  const resolvedDuration = String(duration || '').trim() || `${weeks} Weeks`;
  const resolvedDomain = String(domain || '').trim() || resolvedCategory?.name || 'Technology';

  const created = await Internship.create({
    title,
    domain: resolvedDomain,
    categoryId: resolvedCategory ? resolvedCategory._id : null,
    categorySlug: resolvedCategory ? resolvedCategory.slug : '',
    duration: resolvedDuration,
    durationWeeks: weeks,
    fee: resolvedFee,
    isFree: resolvedIsFree,
    syllabus: normalizeSyllabus(syllabus),
    ...(typeof isActive === 'boolean' ? { isActive } : {}),
  });

  return created.populate('categoryId', 'name slug isActive');
};

export const updateInternship = async (id, payload) => {
  const internship = await Internship.findById(id);
  if (!internship) {
    throw createHttpError(404, 'Internship not found.');
  }

  const allowedFields = ['title', 'domain', 'duration', 'fee', 'isFree', 'isActive'];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      internship[field] = payload[field];
    }
  }
  if (payload.isFree !== undefined || payload.fee !== undefined) {
    const nextIsFree =
      payload.isFree !== undefined ? Boolean(payload.isFree) : Number(internship.fee) === 0;
    if (nextIsFree) {
      internship.isFree = true;
      internship.fee = 0;
    } else {
      const nextFee = Number(internship.fee);
      if (!Number.isFinite(nextFee) || nextFee <= 0) {
        throw createHttpError(400, 'Fee must be greater than 0 for paid internships.');
      }
      internship.isFree = false;
      internship.fee = nextFee;
    }
  }
  if (payload.durationWeeks !== undefined || payload.duration !== undefined) {
    internship.durationWeeks = parseDurationWeeks(
      payload.durationWeeks,
      payload.duration || internship.duration,
    );
    if (!payload.duration && payload.durationWeeks !== undefined) {
      internship.duration = `${internship.durationWeeks} Weeks`;
    }
  }
  if (payload.categoryId !== undefined || payload.categoryName !== undefined) {
    const resolvedCategory = await resolveOrCreateCategory({
      categoryId: payload.categoryId,
      categoryName: payload.categoryName,
    });
    if (!resolvedCategory && !payload.categoryName && !payload.categoryId) {
      internship.categoryId = null;
      internship.categorySlug = '';
    } else if (resolvedCategory) {
      internship.categoryId = resolvedCategory._id;
      internship.categorySlug = resolvedCategory.slug;
      if (!payload.domain) {
        internship.domain = resolvedCategory.name;
      }
    }
  }
  if (payload.syllabus !== undefined) {
    internship.syllabus = normalizeSyllabus(payload.syllabus);
  }

  await internship.save();
  return internship.populate('categoryId', 'name slug isActive');
};

export const deleteInternship = async (id) => {
  const deleted = await Internship.findByIdAndDelete(id);
  if (!deleted) {
    throw createHttpError(404, 'Internship not found.');
  }
  return deleted;
};
