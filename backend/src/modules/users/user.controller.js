import { sanitizeUser } from '../auth/auth.service.js';
import {
  collectPersonalData,
  confirmEmailChange,
  confirmPhoneChange,
  requestEmailChange,
  requestPhoneChange,
  streamPersonalDataPdf,
  submitAccountRequest,
  updatePreferences,
  updateProfile,
} from './user.service.js';

export const getProfile = (req, res) => {
  res.status(200).json({ user: sanitizeUser(req.user) });
};

export const patchProfile = async (req, res, next) => {
  try {
    const user = await updateProfile(req.user._id, req.body || {});
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
};

export const patchPreferences = async (req, res, next) => {
  try {
    const user = await updatePreferences(req.user._id, req.body || {});
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
};

export const postRequestEmailChange = async (req, res, next) => {
  try {
    const result = await requestEmailChange(req.user._id, req.body?.newEmail);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const postConfirmEmailChange = async (req, res, next) => {
  try {
    const user = await confirmEmailChange(req.user._id, req.body?.otp);
    return res.status(200).json({ user, message: 'Email address updated and verified.' });
  } catch (error) {
    return next(error);
  }
};

export const postRequestPhoneChange = async (req, res, next) => {
  try {
    const result = await requestPhoneChange(req.user._id, req.body?.newPhone);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const postConfirmPhoneChange = async (req, res, next) => {
  try {
    const user = await confirmPhoneChange(req.user._id, req.body?.otp);
    return res.status(200).json({ user, message: 'Mobile number updated and verified.' });
  } catch (error) {
    return next(error);
  }
};

export const exportData = async (req, res, next) => {
  try {
    const data = await collectPersonalData(req.user._id);
    if (req.query.format === 'pdf') {
      return streamPersonalDataPdf(data, res);
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="nexats-personal-data.json"');
    return res.status(200).send(JSON.stringify(data, null, 2));
  } catch (error) {
    return next(error);
  }
};

export const postAccountRequest = async (req, res, next) => {
  try {
    const user = await submitAccountRequest(req.user._id, req.body || {});
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
};
