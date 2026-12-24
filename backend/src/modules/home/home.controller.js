import { logAudit } from '../../services/audit.service.js';
import {
  getAdminHomeContent,
  getPublicHomeContent,
  updateHomeContent,
  updateHomeSection,
} from './home.service.js';

export const getPublicHome = async (_req, res, next) => {
  try {
    const content = await getPublicHomeContent();
    return res.status(200).json({ content });
  } catch (error) {
    return next(error);
  }
};

export const getAdminHome = async (_req, res, next) => {
  try {
    const content = await getAdminHomeContent();
    return res.status(200).json({ content });
  } catch (error) {
    return next(error);
  }
};

export const putAdminHome = async (req, res, next) => {
  try {
    const content = await updateHomeContent(req.body || {}, req.user);
    logAudit({
      req,
      action: 'home_content.updated',
      targetEntity: 'HomeContent',
      targetId: content._id,
    });
    return res.status(200).json({ content, message: 'Homepage content saved.' });
  } catch (error) {
    return next(error);
  }
};

export const patchAdminHomeSection = async (req, res, next) => {
  try {
    const { section } = req.params;
    const payload = req.body?.data !== undefined ? req.body.data : req.body;
    const content = await updateHomeSection(section, payload, req.user);
    logAudit({
      req,
      action: 'home_content.section_updated',
      targetEntity: 'HomeContent',
      targetId: content._id,
      metadata: { section },
    });
    return res.status(200).json({ content, message: `Updated ${section} section.` });
  } catch (error) {
    return next(error);
  }
};
