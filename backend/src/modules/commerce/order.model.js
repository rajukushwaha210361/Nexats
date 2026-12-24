import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ['internship', 'product'],
      required: true,
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const failureLogSchema = new mongoose.Schema(
  {
    code: { type: String, default: '' },
    description: { type: String, default: '' },
    source: { type: String, default: '' },
    reason: { type: String, default: '' },
    loggedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    couponCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxRatePercent: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    paymentProvider: {
      type: String,
      enum: ['razorpay', 'sandbox_mock', 'free', 'upi_manual'],
      default: 'razorpay',
    },
    gatewayOrderId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    gatewayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    paymentSignatureVerified: {
      type: Boolean,
      default: false,
    },
    paymentStatus: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refund_requested', 'refunded'],
      default: 'created',
    },
    failureLogs: {
      type: [failureLogSchema],
      default: [],
    },
    paidAt: {
      type: Date,
      default: null,
    },
    serviceDelivered: {
      type: Boolean,
      default: false,
    },
    deliveryStatus: {
      type: String,
      enum: ['undelivered', 'delivered'],
      default: 'undelivered',
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    refund: {
      status: {
        type: String,
        enum: ['none', 'requested', 'approved', 'rejected', 'processed'],
        default: 'none',
      },
      reason: { type: String, trim: true, default: '' },
      requestedAt: { type: Date, default: null },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
      reviewedAt: { type: Date, default: null },
      reviewNote: { type: String, trim: true, default: '' },
      gatewayRefundId: { type: String, trim: true, default: '' },
      amount: { type: Number, default: 0, min: 0 },
    },
  },
  {
    timestamps: true,
  },
);

orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Order = mongoose.model('Order', orderSchema);

export default Order;
