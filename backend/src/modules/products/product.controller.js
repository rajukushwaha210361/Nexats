import {
  createProduct,
  deleteProduct,
  getNoteAccess,
  getProductById,
  listNotesForUser,
  listProducts,
  purchaseNote,
  updateProduct,
} from './product.service.js';

export const getAll = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const includeInactive = isAdmin && req.query.includeInactive === 'true';
    const products = await listProducts({
      category: req.query.category?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
      includeInactive,
      isAdmin,
    });
    return res.status(200).json({ products });
  } catch (error) {
    return next(error);
  }
};

export const getOne = async (req, res, next) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const product = await getProductById(req.params.id, {
      includeInactive: isAdmin,
      isAdmin,
    });
    return res.status(200).json({ product });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const product = await createProduct(req.body || {});
    return res.status(201).json({ product });
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const product = await updateProduct(req.params.id, req.body || {});
    return res.status(200).json({ product });
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await deleteProduct(req.params.id);
    return res.status(200).json({ status: 'ok', message: 'Product deleted.' });
  } catch (error) {
    return next(error);
  }
};

export const getNotes = async (req, res, next) => {
  try {
    const notes = await listNotesForUser({
      category: req.query.category?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
      pricing: req.query.pricing?.trim() || undefined,
      user: req.user || null,
    });
    return res.status(200).json({ notes });
  } catch (error) {
    return next(error);
  }
};

export const accessNote = async (req, res, next) => {
  try {
    const result = await getNoteAccess(req.params.id, req.user || null);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const postNotePurchase = async (req, res, next) => {
  try {
    const enrollment = await purchaseNote(req.params.id, req.body || {}, req.user);
    return res.status(201).json({
      message: 'Payment submitted for verification. Drive link will unlock once verified.',
      enrollment,
    });
  } catch (error) {
    return next(error);
  }
};
