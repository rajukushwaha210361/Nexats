import HomeContent from '../../models/HomeContent.js';
import { DEFAULT_HOME_CONTENT } from '../../seeds/seedHomeContent.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const ALLOWED_SECTIONS = [
  'hero',
  'trustStats',
  'itServices',
  'howItWorks',
  'whyChooseNexa',
  'testimonials',
  'faqs',
];

const ensureHomeDoc = async () => {
  let doc = await HomeContent.findOne({ key: 'home' });
  if (!doc) {
    doc = await HomeContent.create(DEFAULT_HOME_CONTENT);
  }
  return doc;
};

export const getPublicHomeContent = async () => {
  let doc = await HomeContent.findOne({ key: 'home' }).lean();
  if (!doc) {
    const created = await HomeContent.create(DEFAULT_HOME_CONTENT);
    doc = created.toObject ? created.toObject() : created;
  }

  return {
    key: doc.key || 'home',
    hero: doc.hero || DEFAULT_HOME_CONTENT.hero,
    trustStats: Array.isArray(doc.trustStats) ? doc.trustStats : DEFAULT_HOME_CONTENT.trustStats,
    itServices: (Array.isArray(doc.itServices) ? doc.itServices : [])
      .filter((s) => s.isActive !== false)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)),
    howItWorks: Array.isArray(doc.howItWorks) ? doc.howItWorks : DEFAULT_HOME_CONTENT.howItWorks,
    whyChooseNexa: Array.isArray(doc.whyChooseNexa)
      ? doc.whyChooseNexa
      : DEFAULT_HOME_CONTENT.whyChooseNexa,
    testimonials: (Array.isArray(doc.testimonials) ? doc.testimonials : []).filter(
      (t) => t.isActive !== false,
    ),
    faqs: (Array.isArray(doc.faqs) ? doc.faqs : [])
      .filter((f) => f.isActive !== false)
      .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)),
  };
};

export const getAdminHomeContent = async () => {
  return ensureHomeDoc();
};

export const updateHomeContent = async (payload = {}, adminUser = null) => {
  const doc = await ensureHomeDoc();

  for (const section of ALLOWED_SECTIONS) {
    if (payload[section] !== undefined) {
      if (section !== 'hero' && !Array.isArray(payload[section])) {
        throw createHttpError(400, `${section} must be an array.`);
      }
      doc[section] = payload[section];
    }
  }

  doc.updatedBy = adminUser?._id || null;
  await doc.save();
  return doc;
};

export const updateHomeSection = async (section, data, adminUser = null) => {
  if (!ALLOWED_SECTIONS.includes(section)) {
    throw createHttpError(
      400,
      `Invalid section "${section}". Must be one of: ${ALLOWED_SECTIONS.join(', ')}`,
    );
  }
  if (section === 'hero' && (!data || typeof data !== 'object' || Array.isArray(data))) {
    throw createHttpError(400, 'hero payload must be an object.');
  }
  if (section !== 'hero' && !Array.isArray(data)) {
    throw createHttpError(400, `${section} payload must be an array.`);
  }

  const doc = await ensureHomeDoc();
  doc[section] = data;
  doc.updatedBy = adminUser?._id || null;
  await doc.save();
  return doc;
};
