import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { adminOnly, studentOnlyAction } from '../../middleware/role.middleware.js';
import { validateObjectIdParam } from '../../middleware/validate.middleware.js';
import {
  addToCart,
  clearCart,
  createOrder,
  downloadInvoice,
  getAdminOrders,
  getCart,
  getDownloadLink,
  getMyOrders,
  logFailure,
  removeFromCart,
  serveSignedDownload,
  verifyPayment,
} from './commerce.controller.js';

const router = Router();

// Public signed-token file download (signature & expiry validated in service)
router.get('/downloads/file', serveSignedDownload);

router.use(authenticate);

// Cart
router.get('/cart', getCart);
router.post('/cart/items', studentOnlyAction, addToCart);
router.delete('/cart/items/:itemId', validateObjectIdParam('itemId'), removeFromCart);
router.delete('/cart', clearCart);

// Orders, Payment Verification, Invoices & Refunds
router.post('/orders', studentOnlyAction, createOrder);
router.get('/orders/my', getMyOrders);
router.post('/orders/:id/verify', studentOnlyAction, validateObjectIdParam('id'), verifyPayment);
router.post('/orders/:id/log-failure', validateObjectIdParam('id'), logFailure);
router.get('/orders/:id/invoice', validateObjectIdParam('id'), downloadInvoice);

// Admin Orders
router.get('/admin/orders', adminOnly, getAdminOrders);

// Request signed short-lived download URL for purchased PDF/kit
router.get('/downloads/:productId/link', validateObjectIdParam('productId'), getDownloadLink);

export default router;
