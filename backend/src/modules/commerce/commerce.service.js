import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { env } from '../../config/env.js';
import { BRAND_NAME, SUPPORT_EMAIL } from '../../constants/brand.js';
import { sendPaymentVerified } from '../../services/email.service.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Internship from '../internships/internship.model.js';
import Product from '../products/product.model.js';
import Cart from './cart.model.js';
import Invoice from './invoice.model.js';
import Order from './order.model.js';

const DOWNLOAD_TOKEN_TTL_MS = 10 * 60 * 1000;

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const safeTimingEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const isRazorpayConfigured = () =>
  Boolean(env.razorpay.keyId && env.razorpay.keySecret);

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const generateSequentialCode = async (Model, field, prefix) => {
  const latest = await Model.findOne({ [field]: { $regex: `^${prefix}\\d+$` } })
    .sort({ [field]: -1 })
    .select(field)
    .lean();

  let seq = 1;
  if (latest?.[field]) {
    const num = Number.parseInt(String(latest[field]).slice(prefix.length), 10);
    if (!Number.isNaN(num) && num >= 1) seq = num + 1;
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
};

const resolveCatalogItem = async (itemType, itemId) => {
  if (itemType === 'internship') {
    const item = await Internship.findById(itemId);
    if (!item || !item.isActive) {
      throw createHttpError(404, 'Internship not found or inactive.');
    }
    return {
      itemType: 'internship',
      itemId: item._id,
      title: item.title,
      price: item.fee,
      meta: item.domain,
    };
  }
  if (itemType === 'product') {
    const item = await Product.findById(itemId);
    if (!item || !item.isActive) {
      throw createHttpError(404, 'Product not found or inactive.');
    }
    return {
      itemType: 'product',
      itemId: item._id,
      title: item.title,
      price: item.price,
      meta: item.category,
    };
  }
  throw createHttpError(400, 'itemType must be "internship" or "product".');
};

// ---------------- CART ----------------
export const getUserCart = async (userId) => {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }
  return cart;
};

export const addCartItem = async (userId, { itemType, itemId }) => {
  const resolved = await resolveCatalogItem(itemType, itemId);
  const cart = await getUserCart(userId);

  const alreadyExists = cart.items.some(
    (entry) =>
      entry.itemType === resolved.itemType &&
      entry.itemId.toString() === resolved.itemId.toString(),
  );
  if (!alreadyExists) {
    cart.items.push(resolved);
    await cart.save();
  }
  return cart;
};

export const removeCartItem = async (userId, itemId) => {
  const cart = await getUserCart(userId);
  cart.items = cart.items.filter((entry) => entry.itemId.toString() !== String(itemId));
  await cart.save();
  return cart;
};

export const clearUserCart = async (userId) => {
  const cart = await getUserCart(userId);
  cart.items = [];
  await cart.save();
  return cart;
};

export const calculateTotals = (items, discountAmount = 0) => {
  const subtotal = roundMoney(items.reduce((sum, i) => sum + Number(i.unitPrice ?? i.price), 0));
  const clampedDiscount = Math.min(roundMoney(discountAmount), subtotal);
  const taxableAmount = Math.max(0, roundMoney(subtotal - clampedDiscount));
  const taxRatePercent = env.commerce.taxRatePercent;
  const taxAmount = roundMoney((taxableAmount * taxRatePercent) / 100);
  const totalAmount = roundMoney(taxableAmount + taxAmount);

  return { subtotal, discountAmount: clampedDiscount, taxRatePercent, taxAmount, totalAmount };
};

// ---------------- RAZORPAY ORDER CREATION ----------------
const createRazorpayGatewayOrder = async ({ amountInr, receipt }) => {
  const auth = Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(amountInr * 100), // paise
      currency: 'INR',
      receipt,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw createHttpError(502, `Payment gateway error: ${errText}`);
  }
  return response.json();
};

// ---------------- FULFILLMENT (IDEMPOTENT) ----------------
export const ensureInvoiceForOrder = async (order) => {
  const existing = await Invoice.findOne({ orderId: order._id });
  if (existing) return existing;

  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const invoiceNumber = await generateSequentialCode(Invoice, 'invoiceNumber', `INV-${year}-`);
    try {
      return await Invoice.create({
        invoiceNumber,
        orderId: order._id,
        userId: order.userId,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone || '',
        items: order.items.map((i) => ({
          itemType: i.itemType,
          title: i.title,
          unitPrice: i.unitPrice,
          lineTotal: i.lineTotal,
        })),
        subtotal: order.subtotal,
        couponCode: order.couponCode,
        discountAmount: order.discountAmount,
        taxRatePercent: order.taxRatePercent,
        taxAmount: order.taxAmount,
        totalAmount: order.totalAmount,
        currency: order.currency,
        gstin: env.commerce.companyGstin,
        issuedAt: order.paidAt || new Date(),
      });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.invoiceNumber && attempt < 4) continue;
      if (error.code === 11000 && error.keyPattern?.orderId) {
        return Invoice.findOne({ orderId: order._id });
      }
      throw error;
    }
  }
  throw createHttpError(500, 'Failed to generate invoice number.');
};

export const fulfillPaidOrder = async ({ order, gatewayPaymentId, signatureVerified = true }) => {
  // Idempotent guard: already fulfilled with same payment ID
  if (order.paymentStatus === 'paid') {
    if (gatewayPaymentId && order.gatewayPaymentId && order.gatewayPaymentId !== gatewayPaymentId) {
      throw createHttpError(409, 'Order is already paid with a different payment ID.');
    }
    const invoice = await ensureInvoiceForOrder(order);
    return { order, invoice, alreadyFulfilled: true };
  }

  // Duplicate payment protection across orders
  if (gatewayPaymentId) {
    const existingWithPayment = await Order.findOne({
      gatewayPaymentId,
      _id: { $ne: order._id },
    });
    if (existingWithPayment) {
      throw createHttpError(409, 'Duplicate payment detected: payment ID already used.');
    }
  }

  order.paymentStatus = 'paid';
  if (gatewayPaymentId) order.gatewayPaymentId = gatewayPaymentId;
  order.paymentSignatureVerified = Boolean(signatureVerified);
  order.paidAt = new Date();
  if (!order.items.some((i) => i.itemType === 'internship')) {
    order.serviceDelivered = true;
    order.deliveryStatus = 'delivered';
    order.deliveredAt = new Date();
  }
  await order.save();

  // Create confirmed Enrollments for each purchased item if not already linked
  for (const item of order.items) {
    const filter =
      item.itemType === 'internship'
        ? { user: order.userId, internship: item.itemId, status: { $ne: 'cancelled' } }
        : { user: order.userId, product: item.itemId, status: { $ne: 'cancelled' } };

    const existingEnrollment = await Enrollment.findOne(filter);
    if (!existingEnrollment) {
      const isNoteItem = item.itemType === 'product';
      await Enrollment.create({
        fullName: order.customerName,
        email: order.customerEmail,
        phone: order.customerPhone || '0000000000',
        itemType: item.itemType,
        internship: item.itemType === 'internship' ? item.itemId : null,
        product: isNoteItem ? item.itemId : null,
        itemTitle: item.title,
        amount: item.lineTotal,
        paymentMethod: order.paymentProvider === 'upi_manual' ? 'upi_manual' : 'gateway',
        paymentStatus: 'verified',
        verifiedAt: new Date(),
        user: order.userId,
        status: item.itemType === 'internship' ? 'enrolled' : 'confirmed',
        certificateStatus: 'locked',
        serviceDelivered: isNoteItem,
        deliveryStatus: isNoteItem ? 'delivered' : 'undelivered',
        deliveredAt: isNoteItem ? new Date() : null,
      });
    }
  }

  // Clear purchased items from cart
  const cart = await Cart.findOne({ userId: order.userId });
  if (cart && cart.items.length > 0) {
    const boughtIds = new Set(order.items.map((i) => i.itemId.toString()));
    cart.items = cart.items.filter((i) => !boughtIds.has(i.itemId.toString()));
    await cart.save();
  }

  const invoice = await ensureInvoiceForOrder(order);

  sendPaymentVerified({
    to: order.customerEmail,
    fullName: order.customerName,
    itemTitle: order.items.map((i) => i.title).join(', '),
    amount: order.totalAmount,
    utrNumber: order.gatewayPaymentId || order.orderNumber,
    enrollmentId: order.orderNumber,
  }).catch(() => {});

  return { order, invoice, alreadyFulfilled: false };
};

// ---------------- CHECKOUT ORDER CREATION ----------------
export const createCheckoutOrder = async (user, payload) => {
  const {
    mode = 'cart',
    itemType,
    itemId,
    customerName,
    customerPhone = '',
  } = payload;

  const resolvedName = String(customerName || user.name || '').trim();
  const resolvedPhone = String(customerPhone || user.phone || '').trim();
  if (resolvedName.length < 2) {
    throw createHttpError(400, 'Please enter your exact full name for the certificate.');
  }

  let rawItems = [];
  if (mode === 'buy_now') {
    const resolved = await resolveCatalogItem(itemType, itemId);
    rawItems = [resolved];
  } else {
    const cart = await getUserCart(user._id);
    if (cart.items.length === 0) {
      throw createHttpError(400, 'Your cart is empty.');
    }
    rawItems = await Promise.all(
      cart.items.map((entry) => resolveCatalogItem(entry.itemType, entry.itemId)),
    );
  }

  const orderItems = rawItems.map((i) => ({
    itemType: i.itemType,
    itemId: i.itemId,
    title: i.title,
    unitPrice: i.price,
    lineTotal: i.price,
  }));

  const totals = calculateTotals(orderItems, 0);

  const year = new Date().getFullYear();
  const orderNumber = await generateSequentialCode(Order, 'orderNumber', `ORD-${year}-`);

  let paymentProvider = 'razorpay';
  let gatewayOrderId;
  let razorpayKeyId = null;

  if (totals.totalAmount <= 0) {
    paymentProvider = 'free';
    gatewayOrderId = `FREE_${crypto.randomBytes(8).toString('hex')}`;
  } else if (isRazorpayConfigured()) {
    paymentProvider = 'razorpay';
    const gwOrder = await createRazorpayGatewayOrder({
      amountInr: totals.totalAmount,
      receipt: orderNumber,
    });
    gatewayOrderId = gwOrder.id;
    razorpayKeyId = env.razorpay.keyId;
  } else {
    paymentProvider = 'sandbox_mock';
    gatewayOrderId = `mock_order_${crypto.randomBytes(8).toString('hex')}`;
  }

  const order = await Order.create({
    orderNumber,
    userId: user._id,
    customerName: resolvedName,
    customerEmail: user.email,
    customerPhone: resolvedPhone,
    items: orderItems,
    subtotal: totals.subtotal,
    couponCode: null,
    discountAmount: totals.discountAmount,
    taxRatePercent: totals.taxRatePercent,
    taxAmount: totals.taxAmount,
    totalAmount: totals.totalAmount,
    currency: 'INR',
    paymentProvider,
    gatewayOrderId,
    paymentStatus: 'created',
  });

  if (paymentProvider === 'free') {
    const fulfilled = await fulfillPaidOrder({
      order,
      gatewayPaymentId: `FREE_PAY_${order._id}`,
      signatureVerified: true,
    });
    return {
      order: fulfilled.order,
      invoice: fulfilled.invoice,
      gatewayMode: 'free',
      keyId: null,
    };
  }

  return {
    order,
    invoice: null,
    gatewayMode: paymentProvider,
    keyId: razorpayKeyId,
  };
};

// ---------------- SIGNATURE VERIFICATION ----------------
export const verifyOrderPayment = async (orderId, user, payload) => {
  const order = await Order.findById(orderId);
  if (!order) throw createHttpError(404, 'Order not found.');
  if (order.userId.toString() !== user._id.toString() && user.role !== 'admin') {
    throw createHttpError(403, 'You do not have access to this order.');
  }

  if (order.paymentProvider === 'sandbox_mock') {
    if (env.nodeEnv === 'production') {
      throw createHttpError(500, 'Razorpay is not configured in production.');
    }
    const mockPaymentId =
      String(payload.razorpay_payment_id || '').trim() ||
      `mock_pay_${crypto.randomBytes(8).toString('hex')}`;
    return fulfillPaidOrder({
      order,
      gatewayPaymentId: mockPaymentId,
      signatureVerified: true,
    });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payload;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw createHttpError(400, 'Missing Razorpay payment verification fields.');
  }
  if (razorpay_order_id !== order.gatewayOrderId) {
    throw createHttpError(400, 'Order ID mismatch during payment verification.');
  }

  const expectedSignature = crypto
    .createHmac('sha256', env.razorpay.keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (!safeTimingEqual(expectedSignature, razorpay_signature)) {
    order.failureLogs.push({
      code: 'SIGNATURE_MISMATCH',
      description: 'Payment signature verification failed.',
      source: 'verify_endpoint',
      reason: 'invalid_signature',
    });
    if (order.paymentStatus !== 'paid') order.paymentStatus = 'failed';
    await order.save();
    throw createHttpError(400, 'Invalid payment signature.');
  }

  return fulfillPaidOrder({
    order,
    gatewayPaymentId: razorpay_payment_id,
    signatureVerified: true,
  });
};

export const logOrderFailure = async (orderId, user, payload) => {
  const order = await Order.findById(orderId);
  if (!order) throw createHttpError(404, 'Order not found.');
  if (order.userId.toString() !== user._id.toString() && user.role !== 'admin') {
    throw createHttpError(403, 'You do not have access to this order.');
  }

  order.failureLogs.push({
    code: String(payload.code || '').slice(0, 80),
    description: String(payload.description || '').slice(0, 500),
    source: String(payload.source || 'checkout_client').slice(0, 80),
    reason: String(payload.reason || '').slice(0, 200),
  });
  if (order.paymentStatus === 'created') {
    order.paymentStatus = 'failed';
  }
  await order.save();
  return order;
};

// ---------------- WEBHOOK ----------------
export const processRazorpayWebhook = async (rawBodyBuffer, signatureHeader) => {
  if (!env.razorpay.webhookSecret) {
    throw createHttpError(500, 'RAZORPAY_WEBHOOK_SECRET is not configured.');
  }

  const expected = crypto
    .createHmac('sha256', env.razorpay.webhookSecret)
    .update(rawBodyBuffer)
    .digest('hex');

  if (!safeTimingEqual(expected, signatureHeader)) {
    throw createHttpError(401, 'Invalid webhook signature.');
  }

  const event = JSON.parse(rawBodyBuffer.toString('utf8'));
  const eventType = event.event;
  const paymentEntity = event.payload?.payment?.entity;
  const orderEntity = event.payload?.order?.entity;
  const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;

  if (!gatewayOrderId) {
    return { received: true, ignored: true };
  }

  const order = await Order.findOne({ gatewayOrderId });
  if (!order) {
    return { received: true, ignored: true, reason: 'order_not_found' };
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    await fulfillPaidOrder({
      order,
      gatewayPaymentId: paymentEntity?.id || order.gatewayPaymentId,
      signatureVerified: true,
    });
    return { received: true, handled: eventType };
  }

  if (eventType === 'payment.failed') {
    order.failureLogs.push({
      code: String(paymentEntity?.error_code || ''),
      description: String(paymentEntity?.error_description || ''),
      source: 'webhook',
      reason: String(paymentEntity?.error_reason || ''),
    });
    if (order.paymentStatus !== 'paid') {
      order.paymentStatus = 'failed';
    }
    await order.save();
    return { received: true, handled: eventType };
  }

  return { received: true, ignored: true, eventType };
};

// ---------------- ORDERS, INVOICES & REFUNDS ----------------
export const listUserOrders = async (userId) => {
  const [orders, invoices] = await Promise.all([
    Order.find({ userId }).sort({ createdAt: -1 }).lean(),
    Invoice.find({ userId }).lean(),
  ]);
  const invoiceByOrder = new Map(invoices.map((inv) => [inv.orderId.toString(), inv]));
  return orders.map((order) => ({
    ...order,
    invoice: invoiceByOrder.get(order._id.toString()) || null,
  }));
};

export const listAdminOrders = async ({ paymentStatus } = {}) => {
  const filter = {};
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  return Order.find(filter)
    .populate('userId', 'name email')
    .sort({ createdAt: -1 });
};

export const streamOrderInvoicePdf = async (orderId, user, res) => {
  const order = await Order.findById(orderId);
  if (!order) throw createHttpError(404, 'Order not found.');
  if (order.userId.toString() !== user._id.toString() && user.role !== 'admin') {
    throw createHttpError(403, 'You do not have access to this invoice.');
  }
  if (!['paid', 'refund_requested', 'refunded'].includes(order.paymentStatus)) {
    throw createHttpError(400, 'Invoice is available only after payment is completed.');
  }

  const invoice = await ensureInvoiceForOrder(order);
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  doc.pipe(res);

  doc.fontSize(22).fillColor('#4f46e5').font('Helvetica-Bold').text(env.commerce.companyName);
  doc
    .fontSize(9)
    .fillColor('#64748b')
    .font('Helvetica')
    .text(env.commerce.companyAddress)
    .text(
      invoice.gstin ? `GSTIN: ${invoice.gstin} • ${SUPPORT_EMAIL}` : SUPPORT_EMAIL,
    );

  doc.moveDown(1.5);
  doc.fontSize(16).fillColor('#0f172a').font('Helvetica-Bold').text('TAX / PAYMENT INVOICE');
  doc.fontSize(10).font('Helvetica').fillColor('#334155');
  doc.text(`Invoice Number: ${invoice.invoiceNumber}`);
  doc.text(`Order Number: ${order.orderNumber}`);
  doc.text(
    `Issued On: ${new Date(invoice.issuedAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
  );
  doc.text(`Payment Status: ${order.paymentStatus.toUpperCase()}`);
  if (order.gatewayPaymentId) doc.text(`Payment ID: ${order.gatewayPaymentId}`);

  doc.moveDown();
  doc.font('Helvetica-Bold').text('Billed To:');
  doc.font('Helvetica');
  doc.text(invoice.customerName);
  doc.text(invoice.customerEmail);
  if (invoice.customerPhone) doc.text(invoice.customerPhone);

  doc.moveDown(1.2);
  doc.font('Helvetica-Bold').text('Itemized Summary');
  doc.moveTo(50, doc.y + 4).lineTo(545, doc.y + 4).stroke('#cbd5e1');
  doc.moveDown(0.7);
  doc.font('Helvetica');

  invoice.items.forEach((item) => {
    doc.text(`${item.title} (${item.itemType})`, 50, doc.y, { continued: true });
    doc.text(`Rs. ${item.lineTotal.toLocaleString('en-IN')}`, { align: 'right' });
    doc.moveDown(0.3);
  });

  doc.moveTo(50, doc.y + 4).lineTo(545, doc.y + 4).stroke('#cbd5e1');
  doc.moveDown(0.8);

  doc.text(`Subtotal`, 330, doc.y, { continued: true });
  doc.text(`Rs. ${invoice.subtotal.toLocaleString('en-IN')}`, { align: 'right' });
  if (invoice.discountAmount > 0) {
    doc.text(
      `Discount${invoice.couponCode ? ` (${invoice.couponCode})` : ''}`,
      330,
      doc.y,
      { continued: true },
    );
    doc.text(`- Rs. ${invoice.discountAmount.toLocaleString('en-IN')}`, { align: 'right' });
  }
  doc.text(`Tax (${invoice.taxRatePercent}%)`, 330, doc.y, { continued: true });
  doc.text(`Rs. ${invoice.taxAmount.toLocaleString('en-IN')}`, { align: 'right' });
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').fontSize(12);
  doc.text(`Total Paid (${invoice.currency})`, 330, doc.y, { continued: true });
  doc.text(`Rs. ${invoice.totalAmount.toLocaleString('en-IN')}`, { align: 'right' });

  doc.moveDown(2.5);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#64748b')
    .text(`This is a computer-generated invoice issued by ${BRAND_NAME}. For billing inquiries, email ${SUPPORT_EMAIL}.`);

  doc.end();
};

// ---------------- SIGNED PROTECTED DOWNLOADS ----------------
const signDownloadPayload = (encodedPayload) => {
  const secret = env.commerce.downloadSigningSecret;
  if (!secret) {
    throw createHttpError(500, 'DOWNLOAD_SIGNING_SECRET or JWT_SECRET must be configured.');
  }
  return crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
};

export const createSignedDownloadLink = async (productId, user) => {
  const product = await Product.findById(productId);
  if (!product) throw createHttpError(404, 'Product not found.');

  if (product.price > 0 && user.role !== 'admin') {
    const paidOrder = await Order.findOne({
      userId: user._id,
      paymentStatus: { $in: ['paid', 'refund_requested'] },
      items: { $elemMatch: { itemType: 'product', itemId: product._id } },
    });
    if (!paidOrder) {
      throw createHttpError(403, 'Purchase required before downloading this resource.');
    }
  }

  const payloadObj = {
    uid: user._id.toString(),
    pid: product._id.toString(),
    exp: Date.now() + DOWNLOAD_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const signature = signDownloadPayload(encoded);
  const token = `${encoded}.${signature}`;

  return {
    token,
    expiresAt: new Date(payloadObj.exp).toISOString(),
    downloadPath: `/commerce/downloads/file?token=${encodeURIComponent(token)}`,
  };
};

export const resolveSignedDownload = async (rawToken) => {
  const parts = String(rawToken || '').split('.');
  if (parts.length !== 2) {
    throw createHttpError(401, 'Invalid download token.');
  }
  const [encoded, providedSig] = parts;
  const expectedSig = signDownloadPayload(encoded);
  if (!safeTimingEqual(expectedSig, providedSig)) {
    throw createHttpError(401, 'Invalid or tampered download signature.');
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    throw createHttpError(401, 'Malformed download token.');
  }

  if (!parsed.exp || parsed.exp < Date.now()) {
    throw createHttpError(401, 'Download link has expired. Please request a fresh link.');
  }

  const product = await Product.findById(parsed.pid);
  if (!product || !product.fileUrl) {
    throw createHttpError(404, 'Downloadable file not found.');
  }

  return product.fileUrl;
};
