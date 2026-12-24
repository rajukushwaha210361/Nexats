import {
  createExpense,
  deleteExpense,
  exportAnalyticsReport,
  getAnalyticsSummary,
} from './analytics.service.js';

export const summary = async (_req, res, next) => {
  try {
    return res.status(200).json({ analytics: await getAnalyticsSummary() });
  } catch (error) {
    return next(error);
  }
};

export const addExpense = async (req, res, next) => {
  try {
    const expense = await createExpense(req.body || {}, req.user);
    return res.status(201).json({ expense });
  } catch (error) {
    return next(error);
  }
};

export const removeExpense = async (req, res, next) => {
  try {
    await deleteExpense(req.params.id);
    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    return next(error);
  }
};

export const exportReport = async (req, res, next) => {
  try {
    const format = ['csv', 'xlsx', 'pdf'].includes(req.query.format) ? req.query.format : 'csv';
    await exportAnalyticsReport(format, res);
  } catch (error) {
    next(error);
  }
};
