import { Router } from 'express';
import { getPublicHome } from './home.controller.js';

const router = Router();

router.get('/', getPublicHome);

export default router;
