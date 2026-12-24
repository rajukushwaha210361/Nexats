import PageContent from '../../models/PageContent.js';
import Settings from '../../models/Settings.js';
import { DEFAULT_PAGES, DEFAULT_SITE_SETTINGS } from '../../seeds/seedAllSiteData.js';
import { getPublicHomeContent } from '../home/home.service.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

export const getPublicSiteSettings = async () => {
  let doc = await Settings.findOne({ key: 'global' }).lean();
  if (!doc) {
    const created = await Settings.create(DEFAULT_SITE_SETTINGS);
    doc = created.toObject ? created.toObject() : created;
  }
  return doc;
};

export const getBootstrapData = async () => {
  const [settings, home] = await Promise.all([
    getPublicSiteSettings(),
    getPublicHomeContent(),
  ]);
  return { settings, home };
};

export const updateSiteSettings = async (payload = {}, adminUser = null) => {
  let doc = await Settings.findOne({ key: 'global' });
  if (!doc) {
    doc = await Settings.create(DEFAULT_SITE_SETTINGS);
  }

  const allowedFields = [
    'companyName',
    'shortName',
    'tagline',
    'description',
    'logoUrl',
    'faviconUrl',
    'contact',
    'socialLinks',
    'footer',
    'announcementBar',
    'paymentConfig',
    'seoDefaults',
    'integrations',
    'modules',
    'maintenanceMode',
    'maintenanceMessage',
  ];

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      doc[field] = payload[field];
    }
  }
  doc.updatedBy = adminUser?._id || null;
  await doc.save();
  return doc;
};

export const getPublicPageBySlug = async (slug) => {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug) throw createHttpError(400, 'Page slug is required.');

  let page = await PageContent.findOne({ slug: cleanSlug, isActive: true }).lean();
  if (!page) {
    const fallbackDef = DEFAULT_PAGES.find((p) => p.slug === cleanSlug);
    if (!fallbackDef) {
      throw createHttpError(404, 'Page not found.');
    }
    const created = await PageContent.create(fallbackDef);
    page = created.toObject ? created.toObject() : created;
  }
  return page;
};

export const listAdminPages = async () => {
  const existing = await PageContent.find().sort({ slug: 1 }).lean();
  if (existing.length === 0) {
    for (const pageDef of DEFAULT_PAGES) {
      await PageContent.findOneAndUpdate(
        { slug: pageDef.slug },
        { $setOnInsert: pageDef },
        { upsert: true, new: true },
      );
    }
    return PageContent.find().sort({ slug: 1 }).lean();
  }
  return existing;
};

export const upsertAdminPage = async (slug, payload = {}, adminUser = null) => {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug) throw createHttpError(400, 'Page slug is required.');
  if (!payload.title || !String(payload.title).trim()) {
    throw createHttpError(400, 'Page title is required.');
  }

  const update = {
    slug: cleanSlug,
    badge: String(payload.badge || '').trim(),
    title: String(payload.title).trim(),
    subtitle: String(payload.subtitle || '').trim(),
    sections: Array.isArray(payload.sections) ? payload.sections : [],
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    updatedBy: adminUser?._id || null,
  };

  return PageContent.findOneAndUpdate(
    { slug: cleanSlug },
    { $set: update },
    { upsert: true, new: true, runValidators: true },
  );
};
