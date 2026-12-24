import {
  createCategory,
  createInternship,
  deleteCategory,
  deleteInternship,
  getInternshipById,
  listCategories,
  listInternships,
  updateCategory,
  updateInternship,
} from './internship.service.js';

const canSeeInactive = (user) =>
  user?.role === 'admin' ||
  (user?.role === 'employee' &&
    Array.isArray(user.permissions) &&
    user.permissions.includes('manage_internships'));

export const getCategories = async (req, res, next) => {
  try {
    const includeInactive = canSeeInactive(req.user) && req.query.includeInactive === 'true';
    const categories = await listCategories({ includeInactive });
    return res.status(200).json({ categories });
  } catch (error) {
    return next(error);
  }
};

export const createCat = async (req, res, next) => {
  try {
    const category = await createCategory(req.body || {});
    return res.status(201).json({ category });
  } catch (error) {
    return next(error);
  }
};

export const updateCat = async (req, res, next) => {
  try {
    const category = await updateCategory(req.params.id, req.body || {});
    return res.status(200).json({ category });
  } catch (error) {
    return next(error);
  }
};

export const removeCat = async (req, res, next) => {
  try {
    await deleteCategory(req.params.id);
    return res.status(200).json({ status: 'ok', message: 'Category deleted.' });
  } catch (error) {
    return next(error);
  }
};

export const getAll = async (req, res, next) => {
  try {
    const includeInactive = canSeeInactive(req.user) && req.query.includeInactive === 'true';
    const internships = await listInternships({
      domain: req.query.domain?.trim() || undefined,
      category: req.query.category?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
      includeInactive,
      user: req.user || null,
    });
    return res.status(200).json({ internships });
  } catch (error) {
    return next(error);
  }
};

export const getOne = async (req, res, next) => {
  try {
    const internship = await getInternshipById(req.params.id, {
      includeInactive: canSeeInactive(req.user),
      user: req.user || null,
    });
    return res.status(200).json({ internship });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const internship = await createInternship(req.body || {});
    return res.status(201).json({ internship });
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const internship = await updateInternship(req.params.id, req.body || {});
    return res.status(200).json({ internship });
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await deleteInternship(req.params.id);
    return res.status(200).json({ status: 'ok', message: 'Internship deleted.' });
  } catch (error) {
    return next(error);
  }
};
