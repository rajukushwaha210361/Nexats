import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = ['PDF Notes', 'Project Kit', 'Bundle', 'Other'];

export const isValidDriveOrHttpUrl = (value) => {
  const str = String(value || '').trim();
  if (!str) return false;
  try {
    const parsed = new URL(str);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
      maxlength: [160, 'Title must be at most 160 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: PRODUCT_CATEGORIES,
        message: `Category must be one of: ${PRODUCT_CATEGORIES.join(', ')}`,
      },
      default: 'PDF Notes',
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description must be at most 2000 characters'],
    },
    isFree: {
      type: Boolean,
      default: false,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    driveLink: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || isValidDriveOrHttpUrl(v),
        message: 'Google Drive link must be a valid http(s) URL',
      },
    },
    fileUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

productSchema.pre('validate', function syncDriveAndPrice() {
  const link = String(this.driveLink || this.fileUrl || '').trim();
  this.driveLink = link;
  this.fileUrl = link;

  if (this.isFree) {
    this.price = 0;
  } else if (Number(this.price) <= 0) {
    this.invalidate('price', 'Paid notes must have a price greater than 0.');
  }

  if (!link || !isValidDriveOrHttpUrl(link)) {
    this.invalidate('driveLink', 'A valid Google Drive URL is required.');
  }
});

productSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Product = mongoose.model('Product', productSchema);

export default Product;
