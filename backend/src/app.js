import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { corsMiddleware } from './config/cors.js';
import { csrfProtection } from './middleware/csrf.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';
import adminRoutes from './modules/admin/admin.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import assignmentRoutes from './modules/assignments/assignment.routes.js';
import careerRoutes from './routes/careerRoutes.js';
import authRoutes from './modules/auth/auth.routes.js';
import {
  adminCertificateRouter,
  verifyRouter,
} from './modules/certificates/certificate.routes.js';
import { razorpayWebhook } from './modules/commerce/commerce.controller.js';
import commerceRoutes from './modules/commerce/commerce.routes.js';
import documentRoutes from './modules/documents/document.routes.js';
import enrollmentRoutes from './modules/enrollments/enrollment.routes.js';
import homeRoutes from './modules/home/home.routes.js';
import internshipRoutes from './modules/internships/internship.routes.js';
import noteRoutes from './modules/products/note.routes.js';
import productRoutes from './modules/products/product.routes.js';
import employeeRoutes from './modules/rbac/employee.routes.js';
import studentRoutes from './modules/rbac/student.routes.js';
import pageRoutes from './modules/site/page.routes.js';
import siteRoutes from './modules/site/site.routes.js';
import ticketRoutes from './modules/tickets/ticket.routes.js';
import userRoutes from './modules/users/user.routes.js';

const app = express();
const apiRouter = express.Router();

// Trust first reverse proxy (Render / Vercel / Nginx) so rate limiting uses client IP
app.set('trust proxy', 1);

app.use(helmet());
app.use(corsMiddleware);
app.use(cookieParser());

// Raw body must be parsed before express.json() for HMAC webhook signature verification
app.post(
  '/api/commerce/webhooks/razorpay',
  express.raw({ type: 'application/json' }),
  razorpayWebhook,
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(csrfProtection);

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Nexa Technoservices API is running',
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/internships', internshipRoutes);
apiRouter.use('/notes', noteRoutes);
apiRouter.use('/products', productRoutes);
apiRouter.use('/enrollments', enrollmentRoutes);
apiRouter.use('/assignments', assignmentRoutes);
apiRouter.use('/documents', documentRoutes);
apiRouter.use('/tickets', ticketRoutes);
apiRouter.use('/commerce', commerceRoutes);
apiRouter.use('/careers', careerRoutes);
apiRouter.use('/verify', verifyRouter);
apiRouter.use('/certificates/verify', verifyRouter);
apiRouter.use('/admin/analytics', analyticsRoutes);
apiRouter.use('/admin/certificates', adminCertificateRouter);
apiRouter.use('/home', homeRoutes);
apiRouter.use('/site', siteRoutes);
apiRouter.use('/pages', pageRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/employee', employeeRoutes);
apiRouter.use('/student', studentRoutes);

app.use('/api', apiRouter);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
