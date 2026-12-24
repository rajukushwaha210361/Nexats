import { Router } from 'express';
import { getSiteBootstrap, getSiteSettings } from './site.controller.js';

const router = Router();

router.get('/bootstrap', getSiteBootstrap);
router.get('/settings', getSiteSettings);

export default router;
