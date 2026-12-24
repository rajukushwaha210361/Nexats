import { Router } from 'express';
import { getPageBySlug } from './site.controller.js';

const router = Router();

router.get('/:slug', getPageBySlug);

export default router;
