import mongoose from 'mongoose';

const pageSectionSchema = new mongoose.Schema(
  {
    heading: { type: String, trim: true, required: true },
    body: { type: String, trim: true, required: true },
  },
  { _id: false },
);

const pageContentSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    badge: { type: String, trim: true, default: '' },
    title: { type: String, trim: true, required: true },
    subtitle: { type: String, trim: true, default: '' },
    sections: { type: [pageSectionSchema], default: [] },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true },
);

pageContentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const PageContent = mongoose.model('PageContent', pageContentSchema);

export default PageContent;
