import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { verifyRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { adminOnly } from '../../middleware/role.middleware.js';
import { validateIssueCertificate } from '../../middleware/validate.middleware.js';
import { issue, verify } from './certificate.controller.js';

export const verifyRouter = Router();
verifyRouter.get('/:certId', verifyRateLimiter, verify);

export const adminCertificateRouter = Router();
adminCertificateRouter.post('/issue', authenticate, adminOnly, validateIssueCertificate, issue);
