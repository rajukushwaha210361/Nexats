import { sendPaymentSubmittedConfirmation } from '../../services/email.service.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Order from '../commerce/order.model.js';
import Product, { isValidDriveOrHttpUrl } from './product.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const serializeProduct = (
  product,
  { includeFileUrl = false, includeDriveLink = false, paymentStatus = null } = {},
) => {
  const obj = typeof product.toJSON === 'function' ? product.toJSON() : { ...product };
  const resolvedLink = obj.driveLink || obj.fileUrl || '';
  const hasFile = Boolean(resolvedLink);

  if (!includeFileUrl) {
    delete obj.fileUrl;
  }
  if (includeDriveLink) {
    obj.driveLink = resolvedLink;
  } else {
    delete obj.driveLink;
  }

  return {
    ...obj,
    isFree: Boolean(obj.isFree),
    price: obj.isFree ? 0 : Number(obj.price || 0),
    hasFile,
    ...(paymentStatus !== undefined ? { paymentStatus } : {}),
  };
};

export const listProducts = async ({ category, search, includeInactive = false, isAdmin = false }) => {
  const filter = {};
  if (!includeInactive) {
    filter.isActive = true;
  }
  if (category) {
    filter.category = category;
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { category: regex }];
  }

  const products = await Product.find(filter).sort({ createdAt: -1 });
  return products.map((product) =>
    serializeProduct(product, {
      includeFileUrl: isAdmin,
      includeDriveLink: isAdmin || Boolean(product.isFree),
    }),
  );
};

export const listNotesForUser = async ({ category, search, pricing, user = null } = {}) => {
  const filter = { isActive: true };
  if (category && category !== 'All') filter.category = category;
  if (pricing === 'free') filter.isFree = true;
  if (pricing === 'paid') filter.isFree = false;
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { category: regex }];
  }

  const products = await Product.find(filter).sort({ createdAt: -1 });

  const paymentByProduct = new Map();
  if (user && user.role === 'student') {
    const [enrollments, paidOrders] = await Promise.all([
      Enrollment.find({
        user: user._id,
        itemType: 'product',
        product: { $ne: null },
        status: { $ne: 'cancelled' },
      })
        .select('product paymentStatus createdAt')
        .sort({ createdAt: -1 })
        .lean(),
      Order.find({ userId: user._id, paymentStatus: 'paid' })
        .select('items')
        .lean(),
    ]);

    for (const enr of enrollments) {
      const pid = String(enr.product);
      if (!paymentByProduct.has(pid)) {
        paymentByProduct.set(pid, enr.paymentStatus || 'pending');
      }
    }
    for (const ord of paidOrders) {
      for (const item of ord.items || []) {
        if ((item.itemType === 'product' || item.itemType === 'note') && item.itemId) {
          paymentByProduct.set(String(item.itemId), 'verified');
        }
      }
    }
  }

  const isStaffAdmin = user?.role === 'admin';
  const isLoggedIn = Boolean(user);
  return products.map((product) => {
    const paymentStatus = paymentByProduct.get(String(product._id)) || null;
    const canSeeLink =
      isLoggedIn && (isStaffAdmin || Boolean(product.isFree) || paymentStatus === 'verified');
    return serializeProduct(product, {
      includeFileUrl: false,
      includeDriveLink: canSeeLink,
      paymentStatus,
    });
  });
};

export const getNoteAccess = async (noteId, user = null) => {
  if (!user) {
    throw createHttpError(401, 'Please sign in to access notes.');
  }

  const note = await Product.findById(noteId).lean();
  if (!note || !note.isActive) {
    throw createHttpError(404, 'Note not found.');
  }

  const driveLink = note.driveLink || note.fileUrl || '';
  if (note.isFree) {
    return {
      noteId: note._id,
      title: note.title,
      isFree: true,
      driveLink,
    };
  }

  if (user.role === 'admin') {
    return { noteId: note._id, title: note.title, isFree: false, driveLink };
  }

  const [verifiedEnrollment, paidOrder] = await Promise.all([
    Enrollment.findOne({
      user: user._id,
      itemType: 'product',
      product: note._id,
      paymentStatus: 'verified',
      status: { $ne: 'cancelled' },
    })
      .select('_id')
      .lean(),
    Order.findOne({
      userId: user._id,
      paymentStatus: 'paid',
      'items.itemId': note._id,
    })
      .select('_id')
      .lean(),
  ]);

  if (!verifiedEnrollment && !paidOrder) {
    throw createHttpError(403, 'Payment verification is required to access this note.');
  }

  return {
    noteId: note._id,
    title: note.title,
    isFree: false,
    driveLink,
  };
};

export const purchaseNote = async (noteId, payload = {}, user) => {
  const note = await Product.findById(noteId).lean();
  if (!note || !note.isActive) {
    throw createHttpError(404, 'Note not found.');
  }
  if (note.isFree) {
    throw createHttpError(400, 'This note is free and does not require purchase.');
  }

  const existing = await Enrollment.findOne({
    user: user._id,
    itemType: 'product',
    product: note._id,
    status: { $ne: 'cancelled' },
  });

  if (existing && existing.paymentStatus === 'verified') {
    throw createHttpError(409, 'You have already purchased and unlocked this note.');
  }

  const fullName = String(payload.fullName || user.name || '').trim();
  const email = String(payload.email || user.email || '').trim().toLowerCase();
  const phone = String(payload.phone || user.phone || '0000000000').trim();
  const utrNumber = payload.utrNumber ? String(payload.utrNumber).trim() : null;

  if (utrNumber && !/^\d{12}$/.test(utrNumber)) {
    throw createHttpError(400, 'Please enter a valid 12-digit UTR / Transaction ID.');
  }

  if (existing) {
    if (utrNumber) existing.utrNumber = utrNumber;
    existing.paymentStatus = 'pending';
    existing.status = 'pending';
    await existing.save();
    return existing;
  }

  const enrollment = await Enrollment.create({
    fullName,
    email,
    phone,
    itemType: 'product',
    product: note._id,
    itemTitle: note.title,
    amount: note.price,
    paymentMethod: 'upi_manual',
    ...(utrNumber ? { utrNumber } : {}),
    // Strictly force pending; Admin/Employee must verify before unlocking Drive link
    paymentStatus: 'pending',
    verifiedAt: null,
    verifiedBy: null,
    user: user._id,
    status: 'pending',
    certificateStatus: 'locked',
  });

  if (utrNumber) {
    sendPaymentSubmittedConfirmation({
      to: enrollment.email,
      fullName: enrollment.fullName,
      itemTitle: enrollment.itemTitle,
      amount: enrollment.amount,
      utrNumber: enrollment.utrNumber,
      enrollmentId: enrollment._id.toString(),
    }).catch(() => {});
  }

  return enrollment;
};

export const getProductById = async (id, { includeInactive = false, isAdmin = false } = {}) => {
  const product = await Product.findById(id);
  if (!product || (!includeInactive && !product.isActive)) {
    throw createHttpError(404, 'Product not found.');
  }
  return serializeProduct(product, {
    includeFileUrl: isAdmin,
    includeDriveLink: isAdmin || Boolean(product.isFree),
  });
};

export const createProduct = async (payload) => {
  const { title, category, description, isFree = false, price, driveLink, fileUrl, isActive } =
    payload;
  const resolvedLink = String(driveLink || fileUrl || '').trim();
  if (!isValidDriveOrHttpUrl(resolvedLink)) {
    throw createHttpError(400, 'Please provide a valid Google Drive URL.');
  }
  const freeFlag = Boolean(isFree);
  const finalPrice = freeFlag ? 0 : Number(price);
  if (!freeFlag && (Number.isNaN(finalPrice) || finalPrice <= 0)) {
    throw createHttpError(400, 'Paid notes must have a price greater than 0.');
  }

  return Product.create({
    title,
    category,
    description,
    isFree: freeFlag,
    price: finalPrice,
    driveLink: resolvedLink,
    fileUrl: resolvedLink,
    ...(typeof isActive === 'boolean' ? { isActive } : {}),
  });
};

export const updateProduct = async (id, payload) => {
  const product = await Product.findById(id);
  if (!product) {
    throw createHttpError(404, 'Product not found.');
  }

  const allowedFields = ['title', 'category', 'description', 'isFree', 'price', 'driveLink', 'fileUrl', 'isActive'];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      product[field] = payload[field];
    }
  }
  if (payload.driveLink !== undefined && payload.fileUrl === undefined) {
    product.fileUrl = String(payload.driveLink).trim();
  } else if (payload.fileUrl !== undefined && payload.driveLink === undefined) {
    product.driveLink = String(payload.fileUrl).trim();
  }
  if (product.isFree) {
    product.price = 0;
  }

  await product.save();
  return product;
};

export const deleteProduct = async (id) => {
  const deleted = await Product.findByIdAndDelete(id);
  if (!deleted) {
    throw createHttpError(404, 'Product not found.');
  }
  return deleted;
};
