import { logAudit } from '../../services/audit.service.js';
import {
  getBootstrapData,
  getPublicPageBySlug,
  getPublicSiteSettings,
  listAdminPages,
  updateSiteSettings,
  upsertAdminPage,
} from './site.service.js';

export const getSiteBootstrap = async (_req, res, next) => {
  try {
    const data = await getBootstrapData();
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
};

export const getSiteSettings = async (_req, res, next) => {
  try {
    const settings = await getPublicSiteSettings();
    return res.status(200).json({ settings });
  } catch (error) {
    return next(error);
  }
};

export const putAdminSiteSettings = async (req, res, next) => {
  try {
    const settings = await updateSiteSettings(req.body || {}, req.user);
    logAudit({
      req,
      action: 'site_settings.updated',
      targetEntity: 'Settings',
      targetId: settings._id,
    });
    return res.status(200).json({ settings, message: 'Site settings saved.' });
  } catch (error) {
    return next(error);
  }
};

export const getPageBySlug = async (req, res, next) => {
  try {
    const page = await getPublicPageBySlug(req.params.slug);
    return res.status(200).json({ page });
  } catch (error) {
    return next(error);
  }
};

export const getAdminPages = async (_req, res, next) => {
  try {
    const pages = await listAdminPages();
    return res.status(200).json({ pages });
  } catch (error) {
    return next(error);
  }
};

export const putAdminPage = async (req, res, next) => {
  try {
    const page = await upsertAdminPage(req.params.slug, req.body || {}, req.user);
    logAudit({
      req,
      action: 'page_content.updated',
      targetEntity: 'PageContent',
      targetId: page._id,
      metadata: { slug: page.slug },
    });
    return res.status(200).json({ page, message: 'Page content saved.' });
  } catch (error) {
    return next(error);
  }
};
