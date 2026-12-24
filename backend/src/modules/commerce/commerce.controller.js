import { logAudit } from '../../services/audit.service.js';
import {
  addCartItem,
  clearUserCart,
  createCheckoutOrder,
  createSignedDownloadLink,
  getUserCart,
  listAdminOrders,
  listUserOrders,
  logOrderFailure,
  processRazorpayWebhook,
  removeCartItem,
  resolveSignedDownload,
  streamOrderInvoicePdf,
  verifyOrderPayment,
} from './commerce.service.js';

export const getCart = async (req, res, next) => {
  try {
    const cart = await getUserCart(req.user._id);
    return res.status(200).json({ cart });
  } catch (error) {
    return next(error);
  }
};

export const addToCart = async (req, res, next) => {
  try {
    const cart = await addCartItem(req.user._id, req.body || {});
    return res.status(200).json({ cart });
  } catch (error) {
    return next(error);
  }
};

export const removeFromCart = async (req, res, next) => {
  try {
    const cart = await removeCartItem(req.user._id, req.params.itemId);
    return res.status(200).json({ cart });
  } catch (error) {
    return next(error);
  }
};

export const clearCart = async (req, res, next) => {
  try {
    const cart = await clearUserCart(req.user._id);
    return res.status(200).json({ cart });
  } catch (error) {
    return next(error);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    const result = await createCheckoutOrder(req.user, req.body || {});
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const result = await verifyOrderPayment(req.params.id, req.user, req.body || {});
    logAudit({
      req,
      action: 'order.payment_verified',
      targetEntity: 'Order',
      targetId: result.order._id,
      metadata: {
        orderNumber: result.order.orderNumber,
        amount: result.order.totalAmount,
        paymentId: result.order.gatewayPaymentId,
      },
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const logFailure = async (req, res, next) => {
  try {
    const order = await logOrderFailure(req.params.id, req.user, req.body || {});
    return res.status(200).json({ order });
  } catch (error) {
    return next(error);
  }
};

export const razorpayWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'] || '';
    const result = await processRazorpayWebhook(req.body, signature);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await listUserOrders(req.user._id);
    return res.status(200).json({ orders });
  } catch (error) {
    return next(error);
  }
};

export const getAdminOrders = async (req, res, next) => {
  try {
    const orders = await listAdminOrders({
      paymentStatus: req.query.paymentStatus?.trim() || undefined,
    });
    return res.status(200).json({ orders });
  } catch (error) {
    return next(error);
  }
};

export const downloadInvoice = async (req, res, next) => {
  try {
    await streamOrderInvoicePdf(req.params.id, req.user, res);
  } catch (error) {
    next(error);
  }
};

export const getDownloadLink = async (req, res, next) => {
  try {
    const result = await createSignedDownloadLink(req.params.productId, req.user);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const serveSignedDownload = async (req, res, next) => {
  try {
    const targetUrl = await resolveSignedDownload(req.query.token);
    return res.redirect(302, targetUrl);
  } catch (error) {
    return next(error);
  }
};
