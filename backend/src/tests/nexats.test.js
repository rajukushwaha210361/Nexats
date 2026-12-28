import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import app from '../app.js';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import {
  deleteEmployee,
  deleteRevokedCertificate,
  deleteUserAccount,
  restoreCertificate,
  reviewEnrollmentPayment,
  revokeCertificate,
  setUserStatus,
} from '../modules/admin/admin.service.js';
import {
  checkEnrollmentTaskEligibility,
  submitFinalLinkedInProof,
} from '../modules/assignments/assignment.service.js';
import FinalSubmission from '../modules/assignments/finalSubmission.model.js';
import Submission from '../modules/assignments/submission.model.js';
import Task from '../modules/assignments/task.model.js';
import Certificate from '../modules/certificates/certificate.model.js';
import {
  generateQrDataUrl,
  verifyCertificateById,
} from '../modules/certificates/certificate.service.js';
import Enrollment from '../modules/enrollments/enrollment.model.js';
import Order from '../modules/commerce/order.model.js';
import {
  createSignedDownloadLink,
  fulfillPaidOrder,
  resolveSignedDownload,
} from '../modules/commerce/commerce.service.js';
import Internship from '../modules/internships/internship.model.js';
import Product from '../modules/products/product.model.js';
import { listProducts } from '../modules/products/product.service.js';
import Admin from '../models/Admin.js';
import Employee from '../models/Employee.js';
import HomeContent from '../models/HomeContent.js';
import PageContent from '../models/PageContent.js';
import Settings from '../models/Settings.js';
import Student from '../models/Student.js';
import { computeOfferDates, generateOfferLetterPdf } from '../../utils/generateOfferLetter.js';

describe('Nexa Technoservices Security, Commerce, PDF & Certificate Suite', () => {
  beforeAll(() => {
    vi.restoreAllMocks();
  });

  // 1. AUTH & CSRF
  describe('Authentication & CSRF protection', () => {
    it('issues a CSRF token cookie via GET /api/auth/csrf', async () => {
      const res = await request(app).get('/api/auth/csrf');
      expect(res.status).toBe(200);
      expect(res.body.csrfToken).toBeTruthy();
      expect(res.headers['set-cookie']?.join(';')).toContain('nexats_csrf=');
    });

    it('sets helmet security headers and rejects unauthenticated GET /api/auth/me', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });

    it('rejects cookie-authenticated POST without matching X-CSRF-Token', async () => {
      const res = await request(app)
        .post('/api/auth/resend-verification')
        .set('Cookie', ['nexats_session=dummyjwt', 'nexats_csrf=valid_csrf_abc'])
        .set('X-CSRF-Token', 'wrong_csrf_xyz');
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/CSRF/i);
    });

    it('prevents email enumeration on POST /api/auth/forgot-password', async () => {
      vi.spyOn(Admin, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Employee, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findOne').mockResolvedValueOnce(null);
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'missing@example.com' });
      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/If an account exists/i);
    });

    it('clears session and csrf cookies on POST /api/auth/logout', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      const cookies = res.headers['set-cookie']?.join(';') || '';
      expect(cookies).toContain('nexats_session=');
      expect(cookies).toContain('nexats_csrf=');
    });

    it('allows local LAN Wi-Fi origin on port 5173 in non-production CORS', async () => {
      const res = await request(app)
        .get('/api/health')
        .set('Origin', 'http://172.18.3.107:5173');
      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('http://172.18.3.107:5173');
      expect(res.headers['access-control-allow-credentials']).toBe('true');
    });
  });

  // 2. ENROLLMENT VALIDATION & SPAM HONEYPOT
  describe('Enrollment validation & spam protection', () => {
    it('blocks honeypot spam submissions', async () => {
      const res = await request(app).post('/api/enrollments').send({
        fullName: 'Spam Bot',
        email: 'bot@spam.example',
        phone: '9999999999',
        itemType: 'internship',
        itemId: '507f1f77bcf86cd799439011',
        _hp: 'http://spam-link.example',
      });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Spam check failed/i);
    });

    it('rejects invalid itemId and missing required fields', async () => {
      const res = await request(app).post('/api/enrollments').send({
        fullName: 'A',
        email: 'not-an-email',
        phone: '123',
        portfolioUrl: 'ftp://bad',
        itemType: 'internship',
        itemId: 'bad-id',
      });
      expect(res.status).toBe(400);
      expect(res.body.details.length).toBeGreaterThanOrEqual(3);
    });

    it('validates 12-digit UTR format on submit-payment', async () => {
      const res = await request(app)
        .post('/api/enrollments/507f1f77bcf86cd799439011/submit-payment')
        .send({ utrNumber: '12345' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/12 digits/i);
    });
  });

  // 3. PAYMENT WEBHOOK VERIFICATION & DUPLICATE PROTECTION
  describe('Razorpay webhook verification & duplicate payment protection', () => {
    it('rejects webhook requests with invalid HMAC signature', async () => {
      const res = await request(app)
        .post('/api/commerce/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', 'invalid_signature')
        .send(JSON.stringify({ event: 'payment.captured' }));
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/Invalid webhook signature/i);
    });

    it('accepts webhook with valid HMAC-SHA256 raw body signature', async () => {
      const payload = JSON.stringify({ event: 'order.paid', payload: {} });
      const signature = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(Buffer.from(payload, 'utf8'))
        .digest('hex');

      const res = await request(app)
        .post('/api/commerce/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('x-razorpay-signature', signature)
        .send(payload);
      expect(res.status).toBe(200);
      expect(res.body.received).toBe(true);
    });

    it('blocks duplicate paymentId already attached to another order', async () => {
      vi.spyOn(Order, 'findOne').mockResolvedValueOnce({ _id: 'other-order' });
      const fakeOrder = {
        _id: 'this-order',
        paymentStatus: 'created',
        gatewayPaymentId: null,
      };
      await expect(
        fulfillPaidOrder({ order: fakeOrder, gatewayPaymentId: 'pay_duplicate_123' }),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  // 5. PROTECTED PDF DOWNLOADS
  describe('Protected signed PDF downloads', () => {
    it('strips fileUrl from public product listings', async () => {
      const mockProduct = new Product({
        title: 'React Cheat Sheet',
        category: 'PDF Notes',
        description: 'Quick guide',
        price: 199,
        fileUrl: 'https://private.example.com/secret.pdf',
      });
      vi.spyOn(Product, 'find').mockReturnValueOnce({
        sort: vi.fn().mockResolvedValueOnce([mockProduct]),
      });

      const products = await listProducts({ isAdmin: false });
      expect(products[0].hasFile).toBe(true);
      expect(products[0].fileUrl).toBeUndefined();
    });

    it('creates and verifies HMAC-signed short-lived download token and rejects tampered token', async () => {
      const prodId = '507f1f77bcf86cd799439011';
      vi.spyOn(Product, 'findById').mockResolvedValue({
        _id: prodId,
        price: 199,
        fileUrl: 'https://private.example.com/paid-notes.pdf',
      });
      vi.spyOn(Order, 'findOne').mockResolvedValueOnce({ _id: 'paid-order-1' });

      const { token } = await createSignedDownloadLink(prodId, {
        _id: '507f1f77bcf86cd799439012',
        role: 'user',
      });
      const resolvedUrl = await resolveSignedDownload(token);
      expect(resolvedUrl).toBe('https://private.example.com/paid-notes.pdf');

      const tampered = `${token}x`;
      await expect(resolveSignedDownload(tampered)).rejects.toMatchObject({ statusCode: 401 });
    });
  });

  // 6. CERTIFICATE ISSUANCE, PRIVACY & TASK GATE
  describe('Certificate issuance, QR verification & task completion gate', () => {
    it('generates QR code data URL targeting ${FRONTEND_URL}/verify/${certId}', async () => {
      const { generateCertificateId } = await import('../../utils/generateCertificate.js');
      const istCertId = generateCertificateId(new Date('2026-12-28T09:15:00Z'));
      expect(istCertId).toBe('NX202628121445');
      expect(istCertId).toMatch(/^NX\d{12}$/);

      const { qrCodeDataUrl, verifyUrl } = await generateQrDataUrl(istCertId);
      expect(qrCodeDataUrl.startsWith('data:image/png;base64,')).toBe(true);
      expect(verifyUrl).toBe(`http://localhost:5173/verify/${istCertId}`);
    });

    it('strips personal email and phone from public certificate JSON', () => {
      const cert = new Certificate({
        certId: 'NX-2026-0042',
        studentName: 'Aarav Sharma',
        domain: 'Web Development',
        programTitle: 'MERN Internship',
        githubUrl: 'https://github.com/aarav/project',
      });
      const pub = cert.toPublicJSON();
      expect(pub).not.toHaveProperty('email');
      expect(pub).not.toHaveProperty('phone');
      expect(pub).not.toHaveProperty('enrollmentId');
      expect(pub.certId).toBe('NX-2026-0042');
    });

    it('blocks certificate eligibility when required tasks are not approved', async () => {
      vi.spyOn(Task, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([
            { _id: 't1', weekNumber: 1, title: 'Setup Repo' },
            { _id: 't2', weekNumber: 2, title: 'Build API' },
          ]),
        }),
      });
      vi.spyOn(Submission, 'find').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([{ taskId: 't1' }]),
        }),
      });

      const result = await checkEnrollmentTaskEligibility({
        internship: '507f1f77bcf86cd799439011',
        user: '507f1f77bcf86cd799439012',
      });
      expect(result.eligible).toBe(false);
      expect(result.approvedCount).toBe(1);
      expect(result.requiredCount).toBe(2);
      expect(result.pendingTasks).toEqual(['Week 2: Build API']);
    });
  });

  // 7. 3-ROLE RBAC (admin, employee, student)
  describe('3-Role RBAC enforcement', () => {
    const makeJwt = (id, role) =>
      jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '1h' });

    it('forces role: student and ignores body role/permissions on public register', async () => {
      const capRes = await request(app).get('/api/auth/captcha');
      const svgText = decodeURIComponent(capRes.body.svgDataUrl.split(',')[1] || '');
      const match = svgText.match(/(\d+)\s*([+-])\s*(\d+)\s*=\s*\?/);
      const answer = match
        ? String(match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]))
        : '0';

      vi.spyOn(Admin, 'findOne').mockReturnValueOnce({ select: () => ({ lean: async () => null }) });
      vi.spyOn(Employee, 'findOne').mockReturnValueOnce({ select: () => ({ lean: async () => null }) });
      vi.spyOn(Student, 'findOne').mockReturnValueOnce({ select: () => ({ lean: async () => null }) });
      const createSpy = vi.spyOn(Student, 'create').mockImplementationOnce(async (doc) => ({
        ...doc,
        _id: '507f1f77bcf86cd799439099',
        createdAt: new Date(),
        save: vi.fn(),
      }));

      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'password123',
        role: 'admin',
        permissions: ['manage_certificates', 'manage_notes'],
        captchaToken: capRes.body.captchaToken,
        captchaAnswer: answer,
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeUndefined();
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'sneaky@example.com',
          isActive: true,
        }),
      );
      expect(res.body.user.role).toBe('student');
      expect(res.body.user.permissions).toEqual([]);
    });

    it('blocks inactive/deactivated users with 403', async () => {
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439088',
        role: 'employee',
        permissions: ['review_tasks'],
        isActive: false,
      });

      const res = await request(app)
        .get('/api/employee/me')
        .set('Authorization', `Bearer ${makeJwt('507f1f77bcf86cd799439088', 'employee')}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/deactivated/i);
    });

    it('denies employee access to admin-only /api/admin/employees and /api/admin/stats', async () => {
      vi.spyOn(Employee, 'findById').mockResolvedValue({
        _id: '507f1f77bcf86cd799439077',
        role: 'employee',
        permissions: ['manage_internships', 'manage_notes'],
        isActive: true,
      });
      const token = makeJwt('507f1f77bcf86cd799439077', 'employee');

      const empRes = await request(app)
        .get('/api/admin/employees')
        .set('Authorization', `Bearer ${token}`);
      expect(empRes.status).toBe(403);

      const statsRes = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${token}`);
      expect(statsRes.status).toBe(403);
    });

    it('denies employee lacking required permission on /api/employee/certificates', async () => {
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439066',
        role: 'employee',
        permissions: ['manage_notes'],
        isActive: true,
      });

      const res = await request(app)
        .get('/api/employee/certificates')
        .set('Authorization', `Bearer ${makeJwt('507f1f77bcf86cd799439066', 'employee')}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/manage_certificates/i);
    });

    it('denies student access to /api/employee/me and /api/admin/stats', async () => {
      vi.spyOn(Student, 'findById').mockResolvedValue({
        _id: '507f1f77bcf86cd799439055',
        role: 'student',
        permissions: [],
        isActive: true,
      });
      const token = makeJwt('507f1f77bcf86cd799439055', 'student');

      const empRes = await request(app)
        .get('/api/employee/me')
        .set('Authorization', `Bearer ${token}`);
      expect(empRes.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/admin/stats')
        .set('Authorization', `Bearer ${token}`);
      expect(adminRes.status).toBe(403);
    });

    it('blocks admin and employee from purchasing, cart add, checkout, and enrolling (403)', async () => {
      const mockAdmin = { _id: '507f1f77bcf86cd799439044', role: 'admin', permissions: [], isActive: true };
      const mockEmp = { _id: '507f1f77bcf86cd799439033', role: 'employee', permissions: ['manage_notes'], isActive: true };
      const adminToken = makeJwt(mockAdmin._id, 'admin');
      const empToken = makeJwt(mockEmp._id, 'employee');

      vi.spyOn(Admin, 'findById').mockResolvedValue(mockAdmin);
      for (const reqCall of [
        request(app).post('/api/enrollments').set('Authorization', `Bearer ${adminToken}`).send({}),
        request(app).post('/api/commerce/cart/items').set('Authorization', `Bearer ${adminToken}`).send({}),
        request(app).post('/api/commerce/orders').set('Authorization', `Bearer ${adminToken}`).send({}),
        request(app).post('/api/commerce/orders/507f1f77bcf86cd799439011/verify').set('Authorization', `Bearer ${adminToken}`).send({}),
      ]) {
        const res = await reqCall;
        expect(res.status).toBe(403);
        expect(res.body.message).toBe('Only student accounts can purchase or enroll.');
      }

      vi.spyOn(Employee, 'findById').mockResolvedValue(mockEmp);
      const empOrderRes = await request(app)
        .post('/api/commerce/orders')
        .set('Authorization', `Bearer ${empToken}`)
        .send({});
      expect(empOrderRes.status).toBe(403);
      expect(empOrderRes.body.message).toBe('Only student accounts can purchase or enroll.');
    });
  });

  // 8. CERTIFICATE LOCK & FINAL LINKEDIN SUBMISSION WORKFLOW
  describe('Certificate lock & weekly LinkedIn submission workflow', () => {
    it('blocks verification when linked enrollment certificateStatus is locked (403)', async () => {
      vi.spyOn(Certificate, 'findOne').mockResolvedValueOnce({
        certId: 'NX-2026-0099',
        enrollmentId: '507f1f77bcf86cd799439011',
        status: 'valid',
      });
      vi.spyOn(Enrollment, 'findById').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({ certificateStatus: 'locked' }),
        }),
      });

      await expect(verifyCertificateById('NX-2026-0099')).rejects.toMatchObject({
        statusCode: 403,
      });
    });

    it('allows editing pending_review submission with Offer Letter LinkedIn Post Link and locks approved submissions (403)', async () => {
      const saveSpy = vi.fn().mockResolvedValue(true);
      vi.spyOn(Enrollment, 'findById').mockReturnValue({
        populate: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          itemType: 'internship',
          paymentStatus: 'verified',
          amount: 299,
          user: '507f1f77bcf86cd799439022',
          internship: { _id: '507f1f77bcf86cd799439033', durationWeeks: 2 },
        }),
      });
      vi.spyOn(FinalSubmission, 'findOne').mockResolvedValueOnce({
        status: 'pending_review',
        offerLetterPostUrl: 'https://www.linkedin.com/posts/old-offer',
        adminFeedback: 'Old note',
        save: saveSpy,
      });

      const updated = await submitFinalLinkedInProof(
        {
          enrollmentId: '507f1f77bcf86cd799439011',
          offerLetterPostUrl: 'https://www.linkedin.com/posts/new-offer',
          weeklyLinks: [
            { weekNumber: 1, linkedinUrl: 'https://www.linkedin.com/posts/demo-1' },
            { weekNumber: 2, linkedinUrl: 'https://www.linkedin.com/posts/demo-2' },
          ],
        },
        { _id: '507f1f77bcf86cd799439022', email: 'stu@example.com' },
      );
      expect(saveSpy).toHaveBeenCalled();
      expect(updated.offerLetterPostUrl).toBe('https://www.linkedin.com/posts/new-offer');
      expect(updated.adminFeedback).toBe('');

      // Once approved, editing is strictly blocked (403)
      vi.spyOn(FinalSubmission, 'findOne').mockResolvedValueOnce({
        status: 'approved',
      });
      await expect(
        submitFinalLinkedInProof(
          {
            enrollmentId: '507f1f77bcf86cd799439011',
            offerLetterPostUrl: 'https://www.linkedin.com/posts/new-offer',
            weeklyLinks: [
              { weekNumber: 1, linkedinUrl: 'https://www.linkedin.com/posts/demo-1' },
              { weekNumber: 2, linkedinUrl: 'https://www.linkedin.com/posts/demo-2' },
            ],
          },
          { _id: '507f1f77bcf86cd799439022', email: 'stu@example.com' },
        ),
      ).rejects.toMatchObject({ statusCode: 403 });

      // Short lnkd.in URLs are accepted and duplicate links across tasks are rejected (400)
      vi.spyOn(FinalSubmission, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(FinalSubmission, 'create').mockImplementationOnce(async (doc) => doc);
      const shortCreated = await submitFinalLinkedInProof(
        {
          enrollmentId: '507f1f77bcf86cd799439011',
          offerLetterPostUrl: 'https://lnkd.in/p/gUJT9ydi',
          weeklyLinks: [
            { weekNumber: 1, linkedinUrl: 'https://lnkd.in/p/week1-abc' },
            { weekNumber: 2, linkedinUrl: 'https://www.linkedin.com/posts/week2-xyz' },
          ],
        },
        { _id: '507f1f77bcf86cd799439022', email: 'stu@example.com' },
      );
      expect(shortCreated.offerLetterPostUrl).toBe('https://lnkd.in/p/gUJT9ydi');

      await expect(
        submitFinalLinkedInProof(
          {
            enrollmentId: '507f1f77bcf86cd799439011',
            offerLetterPostUrl: 'https://lnkd.in/p/gUJT9ydi',
            weeklyLinks: [
              { weekNumber: 1, linkedinUrl: 'https://LNKd.in/p/gUJT9ydi/' },
              { weekNumber: 2, linkedinUrl: 'https://www.linkedin.com/posts/week2-xyz' },
            ],
          },
          { _id: '507f1f77bcf86cd799439022', email: 'stu@example.com' },
        ),
      ).rejects.toMatchObject({
        statusCode: 400,
        message:
          'You cannot use the same link for multiple tasks. Please submit a unique LinkedIn post link for this task.',
      });
    });

    it('blocks final LinkedIn submission when payment is unverified (403)', async () => {
      vi.spyOn(Enrollment, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockResolvedValueOnce({
          _id: '507f1f77bcf86cd799439011',
          itemType: 'internship',
          paymentStatus: 'pending',
          amount: 299,
          user: '507f1f77bcf86cd799439022',
          internship: { _id: '507f1f77bcf86cd799439033', durationWeeks: 2 },
        }),
      });

      await expect(
        submitFinalLinkedInProof(
          {
            enrollmentId: '507f1f77bcf86cd799439011',
            weeklyLinks: [
              { weekNumber: 1, linkedinUrl: 'https://www.linkedin.com/posts/demo-1' },
              { weekNumber: 2, linkedinUrl: 'https://www.linkedin.com/posts/demo-2' },
            ],
          },
          { _id: '507f1f77bcf86cd799439022', email: 'stu@example.com' },
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('allows restoring revoked certificate and blocks deleting non-revoked certificates', async () => {
      const saveSpy = vi.fn().mockResolvedValue(true);
      vi.spyOn(Certificate, 'findOne').mockResolvedValueOnce({
        _id: 'cert-id-1',
        certId: 'NX-2026-0055',
        status: 'revoked',
        enrollmentId: 'enr-1',
        save: saveSpy,
      });
      vi.spyOn(Enrollment, 'findByIdAndUpdate').mockResolvedValueOnce({});

      const restored = await restoreCertificate('NX-2026-0055');
      expect(restored.status).toBe('valid');
      expect(saveSpy).toHaveBeenCalled();

      vi.spyOn(Certificate, 'findOne').mockResolvedValueOnce({
        _id: 'cert-id-2',
        certId: 'NX-2026-0056',
        status: 'valid',
      });
      await expect(deleteRevokedCertificate('NX-2026-0056')).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('blocks admin from deleting their own account (400)', async () => {
      await expect(
        deleteEmployee('507f1f77bcf86cd799439099', { _id: '507f1f77bcf86cd799439099' }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('blocks task submission when payment is pending (403) and blocks cross-student enrollment access (403)', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Task, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439077',
        programId: '507f1f77bcf86cd799439088',
      });
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          user: studentUser._id,
          itemType: 'internship',
          paymentStatus: 'pending',
          amount: 499,
        }),
      });

      const taskSubmitRes = await request(app)
        .post('/api/assignments/tasks/507f1f77bcf86cd799439077/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ githubUrl: 'https://github.com/example/repo' });
      expect(taskSubmitRes.status).toBe(403);
      expect(taskSubmitRes.body.message).toMatch(/payment verification is pending/i);

      vi.spyOn(Enrollment, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          itemType: 'internship',
          internship: { _id: '507f1f77bcf86cd799439088', durationWeeks: 4 },
          user: '507f1f77bcf86cd799439099', // different student ID
          email: 'stu@example.com',
          paymentStatus: 'verified',
          amount: 499,
        }),
      });

      await expect(
        submitFinalLinkedInProof(
          {
            enrollmentId: '507f1f77bcf86cd799439011',
            weeklyLinks: [{ weekNumber: 1, linkedinUrl: 'https://linkedin.com/posts/1' }],
          },
          studentUser,
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
    });
  });

  // 9. CAPTCHA & OTP RECOVERY
  describe('CAPTCHA & OTP Recovery', () => {
    it('generates an SVG CAPTCHA challenge via GET /api/auth/captcha', async () => {
      const res = await request(app).get('/api/auth/captcha');
      expect(res.status).toBe(200);
      expect(res.body.captchaToken).toBeTruthy();
      expect(res.body.svgDataUrl).toContain('data:image/svg+xml');
    });

    it('rejects login, register, and OTP request when CAPTCHA is missing or wrong (400)', async () => {
      const capRes = await request(app).get('/api/auth/captcha');
      const token = capRes.body.captchaToken;

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'a@example.com',
        password: 'password123',
        captchaToken: token,
        captchaAnswer: '999999',
      });
      expect(loginRes.status).toBe(400);

      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'test@example.com',
        password: 'password123',
        captchaToken: token,
        captchaAnswer: '999999',
      });
      expect(regRes.status).toBe(400);

      const otpRes = await request(app).post('/api/auth/recovery/request-otp').send({
        channel: 'email',
        identifier: 'test@example.com',
        captchaToken: token,
        captchaAnswer: '999999',
      });
      expect(otpRes.status).toBe(400);
    });

    it('returns 404 when requesting OTP for unregistered email or mobile', async () => {
      const capRes = await request(app).get('/api/auth/captcha');
      const svgText = decodeURIComponent(capRes.body.svgDataUrl.split(',')[1] || '');
      const match = svgText.match(/(\d+)\s*([+-])\s*(\d+)\s*=\s*\?/);
      const answer = match
        ? String(match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]))
        : '0';

      vi.spyOn(Admin, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Employee, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findOne').mockResolvedValueOnce(null);

      const emailOtpRes = await request(app).post('/api/auth/recovery/request-otp').send({
        channel: 'email',
        identifier: 'unregistered@example.com',
        captchaToken: capRes.body.captchaToken,
        captchaAnswer: answer,
      });
      expect(emailOtpRes.status).toBe(404);
      expect(emailOtpRes.body.message).toBe('This email is not registered with Nexa Technoservices.');

      const capRes2 = await request(app).get('/api/auth/captcha');
      const svgText2 = decodeURIComponent(capRes2.body.svgDataUrl.split(',')[1] || '');
      const match2 = svgText2.match(/(\d+)\s*([+-])\s*(\d+)\s*=\s*\?/);
      const answer2 = match2
        ? String(match2[2] === '+' ? Number(match2[1]) + Number(match2[3]) : Number(match2[1]) - Number(match2[3]))
        : '0';

      vi.spyOn(Admin, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Employee, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findOne').mockResolvedValueOnce(null);

      const mobileOtpRes = await request(app).post('/api/auth/recovery/request-otp').send({
        channel: 'mobile',
        identifier: '9999999999',
        captchaToken: capRes2.body.captchaToken,
        captchaAnswer: answer2,
      });
      expect(mobileOtpRes.status).toBe(404);
      expect(mobileOtpRes.body.message).toBe('This mobile number is not registered with Nexa Technoservices.');
    });

    it('blocks self-delete (400), admin account delete (403), and admin role changes (403)', async () => {
      await expect(
        deleteUserAccount('507f1f77bcf86cd799439099', { _id: '507f1f77bcf86cd799439099' }),
      ).rejects.toMatchObject({ statusCode: 400 });

      vi.spyOn(Admin, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439088',
        email: 'onlyadmin@example.com',
      });
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(null);

      await expect(
        deleteUserAccount('507f1f77bcf86cd799439088', { _id: '507f1f77bcf86cd799439099' }),
      ).rejects.toMatchObject({ statusCode: 403, message: 'Admin role cannot be changed' });

      vi.spyOn(Admin, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439088',
        email: 'onlyadmin@example.com',
      });
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(null);

      await expect(
        setUserStatus('507f1f77bcf86cd799439088', false, { _id: '507f1f77bcf86cd799439099' }),
      ).rejects.toMatchObject({ statusCode: 403, message: 'Admin role cannot be changed' });
    });
  });

  // 10. CAREERS / JOBS MODULE
  describe('Careers / Jobs module', () => {
    it('requires login to apply (401 for guests), rejects Base64 resumeUrl (400), and blocks duplicate applications (409)', async () => {
      const guestRes = await request(app)
        .post('/api/careers/jobs/507f1f77bcf86cd799439055/apply')
        .send({
          fullName: 'Guest Candidate',
          applicantEmail: 'guest@example.com',
          resumeUrl: 'https://drive.google.com/file/d/example/view',
        });
      expect(guestRes.status).toBe(401);

      const studentUser = { _id: '507f1f77bcf86cd799439051', name: 'Test Candidate', email: 'candidate@example.com', role: 'student', permissions: [], isActive: true };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1h' });

      vi.spyOn(Job, 'findById').mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439055',
          title: 'Backend Engineer',
          isActive: true,
        }),
      });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      const base64Res = await request(app)
        .post('/api/careers/jobs/507f1f77bcf86cd799439055/apply')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          fullName: 'Test Candidate',
          applicantEmail: 'candidate@example.com',
          resumeUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
        });
      expect(base64Res.status).toBe(400);

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(JobApplication, 'findOne').mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({ _id: '507f1f77bcf86cd799439066' }),
        }),
      });

      const dupRes = await request(app)
        .post('/api/careers/jobs/507f1f77bcf86cd799439055/apply')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          fullName: 'Test Candidate',
          applicantEmail: 'candidate@example.com',
          resumeUrl: 'https://drive.google.com/file/d/example/view',
        });
      expect(dupRes.status).toBe(409);
    });

    it('keeps application status private to the applicant or authorized staff', async () => {
      const otherStudent = { _id: '507f1f77bcf86cd799439052', role: 'student', permissions: [], isActive: true };
      const otherToken = jwt.sign({ id: otherStudent._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1h' });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(otherStudent);
      vi.spyOn(JobApplication, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue({
            _id: '507f1f77bcf86cd799439066',
            userId: '507f1f77bcf86cd799439051',
            status: 'shortlisted',
          }),
        }),
      });

      const res = await request(app)
        .get('/api/careers/applications/507f1f77bcf86cd799439066')
        .set('Authorization', `Bearer ${otherToken}`);
      expect(res.status).toBe(403);
    });

    it('enforces manage_careers permission on /api/careers/admin/jobs', async () => {
      const empNoPerm = { _id: '507f1f77bcf86cd799439077', role: 'employee', permissions: ['manage_notes'], isActive: true };
      const empToken = jwt.sign({ id: empNoPerm._id, role: 'employee' }, process.env.JWT_SECRET, { expiresIn: '1h' });
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce(empNoPerm);

      const deniedRes = await request(app)
        .get('/api/careers/admin/jobs')
        .set('Authorization', `Bearer ${empToken}`);
      expect(deniedRes.status).toBe(403);
    });

    it('blocks admin and employee accounts from applying to jobs (403)', async () => {
      const adminUser = { _id: '507f1f77bcf86cd799439081', role: 'admin', permissions: [], isActive: true };
      const empUser = { _id: '507f1f77bcf86cd799439082', role: 'employee', permissions: ['manage_careers'], isActive: true };

      const adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' });
      const empToken = jwt.sign({ id: empUser._id, role: 'employee' }, process.env.JWT_SECRET, { expiresIn: '1h' });

      vi.spyOn(Admin, 'findById').mockResolvedValueOnce(adminUser);
      const adminApplyRes = await request(app)
        .post('/api/careers/jobs/507f1f77bcf86cd799439055/apply')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Admin User',
          applicantEmail: 'admin@example.com',
          resumeUrl: 'https://drive.google.com/file/d/example/view',
        });
      expect(adminApplyRes.status).toBe(403);

      vi.spyOn(Employee, 'findById').mockResolvedValueOnce(empUser);
      const empApplyRes = await request(app)
        .post('/api/careers/jobs/507f1f77bcf86cd799439055/apply')
        .set('Authorization', `Bearer ${empToken}`)
        .send({
          fullName: 'Employee User',
          applicantEmail: 'employee@example.com',
          resumeUrl: 'https://drive.google.com/file/d/example/view',
        });
      expect(empApplyRes.status).toBe(403);
    });
  });

  // 11. NOTES FREE / PAID & DRIVE ACCESS GATING
  describe('Notes Free/Paid & Drive Access Gating', () => {
    it('strips driveLink on all notes for guests and keeps it only on free notes for logged-in students', async () => {
      const sampleProducts = [
        {
          _id: '507f1f77bcf86cd799439101',
          title: 'Free DSA Sheet',
          category: 'PDF Notes',
          description: 'Free study sheet',
          isFree: true,
          price: 0,
          driveLink: 'https://drive.google.com/file/d/free-dsa/view',
          isActive: true,
        },
        {
          _id: '507f1f77bcf86cd799439102',
          title: 'Paid System Design Kit',
          category: 'Project Kit',
          description: 'Paid kit',
          isFree: false,
          price: 199,
          driveLink: 'https://drive.google.com/file/d/paid-sd/view',
          isActive: true,
        },
      ];

      vi.spyOn(Product, 'find').mockReturnValueOnce({
        sort: vi.fn().mockResolvedValueOnce(sampleProducts),
      });

      const guestRes = await request(app).get('/api/notes');
      expect(guestRes.status).toBe(200);
      expect(guestRes.body.notes).toHaveLength(2);
      expect(guestRes.body.notes[0].driveLink).toBeUndefined();
      expect(guestRes.body.notes[1].driveLink).toBeUndefined();

      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Product, 'find').mockReturnValueOnce({
        sort: vi.fn().mockResolvedValueOnce(sampleProducts),
      });
      vi.spyOn(Enrollment, 'find').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          sort: vi.fn().mockReturnValueOnce({
            lean: vi.fn().mockResolvedValueOnce([]),
          }),
        }),
      });
      vi.spyOn(Order, 'find').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([]),
        }),
      });

      const studentRes = await request(app)
        .get('/api/notes')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(studentRes.status).toBe(200);
      const freeNote = studentRes.body.notes.find((n) => n.title === 'Free DSA Sheet');
      const paidNote = studentRes.body.notes.find((n) => n.title === 'Paid System Design Kit');
      expect(freeNote.driveLink).toBe('https://drive.google.com/file/d/free-dsa/view');
      expect(paidNote.driveLink).toBeUndefined();
    });

    it('blocks guests from free notes (401), allows logged-in users (200), and blocks unverified paid notes (403)', async () => {
      const guestRes = await request(app).get('/api/notes/507f1f77bcf86cd799439101/access');
      expect(guestRes.status).toBe(401);

      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Product, 'findById').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439101',
          title: 'Free DSA Sheet',
          isFree: true,
          price: 0,
          driveLink: 'https://drive.google.com/file/d/free-dsa/view',
          isActive: true,
        }),
      });

      const freeRes = await request(app)
        .get('/api/notes/507f1f77bcf86cd799439101/access')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(freeRes.status).toBe(200);
      expect(freeRes.body.driveLink).toBe('https://drive.google.com/file/d/free-dsa/view');

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Product, 'findById').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439102',
          title: 'Paid System Design Kit',
          isFree: false,
          price: 199,
          driveLink: 'https://drive.google.com/file/d/paid-sd/view',
          isActive: true,
        }),
      });
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce(null),
        }),
      });
      vi.spyOn(Order, 'findOne').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce(null),
        }),
      });

      const paidRes = await request(app)
        .get('/api/notes/507f1f77bcf86cd799439102/access')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(paidRes.status).toBe(403);
      expect(paidRes.body.message).toMatch(/Payment verification is required/i);
    });

    it('forces paymentStatus to pending on POST /api/notes/:id/purchase', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        name: 'Student One',
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Product, 'findById').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          _id: '507f1f77bcf86cd799439102',
          title: 'Paid System Design Kit',
          isFree: false,
          price: 199,
          isActive: true,
        }),
      });
      vi.spyOn(Enrollment, 'findOne').mockResolvedValueOnce(null);
      const createSpy = vi.spyOn(Enrollment, 'create').mockImplementationOnce(async (doc) => ({
        _id: '507f1f77bcf86cd799439200',
        ...doc,
      }));

      const res = await request(app)
        .post('/api/notes/507f1f77bcf86cd799439102/purchase')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          paymentStatus: 'verified',
          utrNumber: '123456789012',
        });

      expect(res.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentStatus: 'pending',
          itemType: 'product',
        }),
      );
      expect(res.body.enrollment.paymentStatus).toBe('pending');
    });
  });

  // 12. FORGOT USER ID & EMAIL RECOVERY
  describe('Forgot User ID & Email OTP Recovery', () => {
    it('returns generic non-enumerating response on POST /api/auth/forgot-id', async () => {
      vi.spyOn(Admin, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Employee, 'findOne').mockResolvedValueOnce(null);
      vi.spyOn(Student, 'findOne').mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/auth/forgot-id')
        .send({ email: 'unknown@example.com' });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/If an account exists with this email/i);
    });
  });

  // 13. STUDENTS REPORT, SERVICE DELIVERY & EXCEL EXPORT
  describe('Students Report, Service Delivery & Excel Export', () => {
    it('returns joined students & payments report and exports .xlsx with correct headers', async () => {
      const adminUser = {
        _id: '507f1f77bcf86cd799439081',
        role: 'admin',
        permissions: [],
        isActive: true,
      };
      const adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      const mockStudents = [
        {
          _id: '507f1f77bcf86cd799439022',
          name: 'Student One',
          email: 'stu@example.com',
          phone: '9876543210',
          isActive: true,
          createdAt: new Date('2026-12-01'),
        },
      ];
      const mockEnrollments = [
        {
          _id: '507f1f77bcf86cd799439301',
          user: '507f1f77bcf86cd799439022',
          fullName: 'Student One',
          email: 'stu@example.com',
          phone: '9876543210',
          itemType: 'internship',
          itemTitle: 'MERN Stack Internship',
          amount: 499,
          paymentStatus: 'verified',
          serviceDelivered: false,
          deliveryStatus: 'pending',
          deliveredAt: null,
          createdAt: new Date('2026-12-02'),
        },
      ];

      vi.spyOn(Admin, 'findById').mockResolvedValueOnce(adminUser);
      vi.spyOn(Student, 'find').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          sort: vi.fn().mockReturnValueOnce({
            lean: vi.fn().mockResolvedValueOnce(mockStudents),
          }),
        }),
      });
      vi.spyOn(Enrollment, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce(mockEnrollments),
        }),
      });
      vi.spyOn(Order, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([]),
        }),
      });

      const reportRes = await request(app)
        .get('/api/admin/students-report')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(reportRes.status).toBe(200);
      expect(reportRes.body.rows).toHaveLength(1);
      expect(reportRes.body.rows[0].paymentFor).toBe('Internship');
      expect(reportRes.body.rows[0].serviceDelivered).toBe(false);

      vi.spyOn(Admin, 'findById').mockResolvedValueOnce(adminUser);
      vi.spyOn(Student, 'find').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          sort: vi.fn().mockReturnValueOnce({
            lean: vi.fn().mockResolvedValueOnce(mockStudents),
          }),
        }),
      });
      vi.spyOn(Enrollment, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce(mockEnrollments),
        }),
      });
      vi.spyOn(Order, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([]),
        }),
      });

      const excelRes = await request(app)
        .get('/api/admin/students-report/export')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(excelRes.status).toBe(200);
      expect(excelRes.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      expect(excelRes.headers['content-disposition']).toContain('nexa-students-report.xlsx');
    });

    it('automatically sets deliveryStatus on paid notes verification/rejection and certificate revocation, with manual toggle removed', async () => {
      const adminUser = {
        _id: '507f1f77bcf86cd799439081',
        role: 'admin',
        permissions: [],
        isActive: true,
      };
      const adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      vi.spyOn(Admin, 'findById').mockResolvedValueOnce(adminUser);

      const removedRes = await request(app)
        .patch('/api/admin/delivery-status/enrollment/507f1f77bcf86cd799439301')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ serviceDelivered: true });
      expect(removedRes.status).toBe(404);

      const noteEnrollment = {
        _id: '507f1f77bcf86cd799439302',
        itemType: 'product',
        itemTitle: 'System Design Notes',
        amount: 199,
        email: 'stu@example.com',
        fullName: 'Student One',
        status: 'pending',
        paymentStatus: 'pending',
        serviceDelivered: false,
        deliveryStatus: 'undelivered',
        deliveredAt: null,
        save: vi.fn().mockResolvedValue(true),
        populate: vi.fn().mockResolvedValue(true),
      };
      vi.spyOn(Enrollment, 'findById').mockResolvedValueOnce(noteEnrollment);
      await reviewEnrollmentPayment('507f1f77bcf86cd799439302', { action: 'verify' }, { _id: adminUser._id });
      expect(noteEnrollment.serviceDelivered).toBe(true);
      expect(noteEnrollment.deliveryStatus).toBe('delivered');
      expect(noteEnrollment.deliveredAt).toBeInstanceOf(Date);

      vi.spyOn(Enrollment, 'findById').mockResolvedValueOnce(noteEnrollment);
      await reviewEnrollmentPayment('507f1f77bcf86cd799439302', { action: 'reject' }, { _id: adminUser._id });
      expect(noteEnrollment.serviceDelivered).toBe(false);
      expect(noteEnrollment.deliveryStatus).toBe('undelivered');
      expect(noteEnrollment.deliveredAt).toBeNull();

      const certDoc = {
        _id: '507f1f77bcf86cd799439401',
        certId: 'NX-2026-0099',
        enrollmentId: '507f1f77bcf86cd799439301',
        status: 'valid',
        save: vi.fn().mockResolvedValueOnce(true),
      };
      vi.spyOn(Certificate, 'findById').mockResolvedValueOnce(certDoc);
      const enrUpdateSpy = vi.spyOn(Enrollment, 'findByIdAndUpdate').mockResolvedValueOnce(true);
      await revokeCertificate('507f1f77bcf86cd799439401');
      expect(enrUpdateSpy).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439301',
        expect.objectContaining({
          certificateStatus: 'locked',
          serviceDelivered: false,
          deliveryStatus: 'undelivered',
          deliveredAt: null,
        }),
      );
    });
  });

  // 14. SINGLE STUDENT INTERNSHIP ISOLATION
  describe('Single Student Internship Detail & Ownership Isolation', () => {
    it('returns only the single owned internship workspace and blocks cross-student access (403)', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        email: 'stu@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      // Cross-student enrollment attempt -> 403
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        populate: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439501',
            user: '507f1f77bcf86cd799439099', // different student
            itemType: 'internship',
            paymentStatus: 'verified',
          }),
        }),
      });

      const forbiddenRes = await request(app)
        .get('/api/student/internships/507f1f77bcf86cd799439501')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.message).toMatch(/not authorized to view this internship/i);

      // Own pending enrollment -> 200 with paymentVerified: false and empty weeks
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        populate: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439502',
            user: studentUser._id,
            fullName: 'Student One',
            itemType: 'internship',
            status: 'pending',
            paymentStatus: 'pending',
            certificateStatus: 'locked',
            internship: {
              _id: '507f1f77bcf86cd799439088',
              title: 'MERN Internship',
              domain: 'Web Dev',
              durationWeeks: 4,
            },
          }),
        }),
      });
      vi.spyOn(Task, 'find').mockReturnValueOnce({
        sort: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([{ programId: '507f1f77bcf86cd799439088', weekNumber: 1, title: 'Secret Task' }]),
        }),
      });
      vi.spyOn(FinalSubmission, 'find').mockReturnValueOnce({
        populate: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce([]),
        }),
      });
      vi.spyOn(Certificate, 'find').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce([]),
      });

      const ownRes = await request(app)
        .get('/api/student/internships/507f1f77bcf86cd799439502')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(ownRes.status).toBe(200);
      expect(ownRes.body.workspace.enrollmentId).toBe('507f1f77bcf86cd799439502');
      expect(ownRes.body.workspace.paymentVerified).toBe(false);
      expect(ownRes.body.workspace.weeks).toEqual([]);
    });
  });

  // 15. DYNAMIC HOMEPAGE CMS
  describe('Dynamic Homepage CMS (/api/home & /api/admin/home)', () => {
    it('returns active sorted items on public GET /api/home', async () => {
      vi.spyOn(HomeContent, 'findOne').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          key: 'home',
          hero: { headline: 'Custom Dynamic Headline' },
          trustStats: [{ value: '2,000+', label: 'Learners' }],
          itServices: [
            { title: 'Hidden Service', description: 'Off', order: 1, isActive: false },
            { title: 'Second Service', description: 'B', order: 2, isActive: true },
            { title: 'First Service', description: 'A', order: 1, isActive: true },
          ],
          howItWorks: [],
          whyChooseNexa: [],
          testimonials: [
            { name: 'Hidden', message: 'No', isActive: false },
            { name: 'Visible', message: 'Yes', isActive: true },
          ],
          faqs: [
            { question: 'Q2', answer: 'A2', order: 2, isActive: true },
            { question: 'Q1', answer: 'A1', order: 1, isActive: true },
          ],
        }),
      });

      const res = await request(app).get('/api/home');
      expect(res.status).toBe(200);
      expect(res.body.content.hero.headline).toBe('Custom Dynamic Headline');
      expect(res.body.content.itServices.map((s) => s.title)).toEqual([
        'First Service',
        'Second Service',
      ]);
      expect(res.body.content.testimonials).toHaveLength(1);
      expect(res.body.content.faqs.map((f) => f.question)).toEqual(['Q1', 'Q2']);
    });

    it('restricts PATCH /api/admin/home/:section to admin and updates the section', async () => {
      const empUser = { _id: '507f1f77bcf86cd799439082', role: 'employee', permissions: [], isActive: true };
      const empToken = jwt.sign({ id: empUser._id, role: 'employee' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      vi.spyOn(Employee, 'findById').mockResolvedValueOnce(empUser);
      const deniedRes = await request(app)
        .patch('/api/admin/home/hero')
        .set('Authorization', `Bearer ${empToken}`)
        .send({ data: { headline: 'Blocked' } });
      expect(deniedRes.status).toBe(403);

      const adminUser = { _id: '507f1f77bcf86cd799439081', role: 'admin', permissions: [], isActive: true };
      const adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      const homeDoc = {
        _id: '507f1f77bcf86cd799439601',
        key: 'home',
        hero: { headline: 'Old' },
        save: vi.fn().mockResolvedValueOnce(true),
      };
      vi.spyOn(Admin, 'findById').mockResolvedValueOnce(adminUser);
      vi.spyOn(HomeContent, 'findOne').mockResolvedValueOnce(homeDoc);

      const okRes = await request(app)
        .patch('/api/admin/home/hero')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ data: { headline: 'Updated Hero Headline' } });
      expect(okRes.status).toBe(200);
      expect(homeDoc.hero.headline).toBe('Updated Hero Headline');
      expect(homeDoc.save).toHaveBeenCalled();
    });

    it('returns /api/site/bootstrap and /api/pages/:slug publicly and restricts PUT /api/admin/site/settings to admin', async () => {
      vi.spyOn(Settings, 'findOne').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          key: 'global',
          companyName: 'Nexa Technoservices',
          shortName: 'Nexa',
          paymentConfig: { upiId: 'nexa@upi' },
        }),
      });
      vi.spyOn(HomeContent, 'findOne').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          key: 'home',
          hero: { headline: 'Dynamic Hero' },
          trustStats: [],
          itServices: [],
          howItWorks: [],
          whyChooseNexa: [],
          testimonials: [],
          faqs: [],
        }),
      });

      const bootRes = await request(app).get('/api/site/bootstrap');
      expect(bootRes.status).toBe(200);
      expect(bootRes.body.settings.paymentConfig.upiId).toBe('nexa@upi');
      expect(bootRes.body.home.hero.headline).toBe('Dynamic Hero');

      vi.spyOn(PageContent, 'findOne').mockReturnValueOnce({
        lean: vi.fn().mockResolvedValueOnce({
          slug: 'about',
          title: 'About Nexa Technoservices',
          sections: [{ heading: 'Mission', body: 'Practical learning.' }],
        }),
      });
      const pageRes = await request(app).get('/api/pages/about');
      expect(pageRes.status).toBe(200);
      expect(pageRes.body.page.title).toBe('About Nexa Technoservices');

      const studentUser = { _id: '507f1f77bcf86cd799439022', role: 'student', isActive: true };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      const deniedRes = await request(app)
        .put('/api/admin/site/settings')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ shortName: 'Hacked' });
      expect(deniedRes.status).toBe(403);

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      const refundReqRes = await request(app)
        .post('/api/commerce/orders/507f1f77bcf86cd799439301/refund-request')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ reason: 'Test refund' });
      expect(refundReqRes.status).toBe(404);
    });
  });

  // 16. CERTIFICATE NAME LOCK & DUPLICATE INTERNSHIP ENROLLMENT GUARD
  describe('Certificate Name Lock & Duplicate Internship Enrollment Guard', () => {
    it('saves Title-Cased certificateName on enrollment and blocks duplicate (studentId, internshipId) with 409', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        name: 'Raju Kushwaha',
        email: 'raju@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Internship, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439088',
        title: 'MERN Stack Internship',
        fee: 499,
        isActive: true,
      });
      vi.spyOn(Enrollment, 'findOne').mockResolvedValueOnce(null);
      const createSpy = vi.spyOn(Enrollment, 'create').mockImplementationOnce(async (doc) => ({
        _id: '507f1f77bcf86cd799439701',
        ...doc,
      }));

      const okRes = await request(app)
        .post('/api/enrollments')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          certificateName: 'raju kumar kushwaha',
          email: 'spoof@example.com',
          phone: '9876543210',
          itemType: 'internship',
          itemId: '507f1f77bcf86cd799439088',
        });

      expect(okRes.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Raju Kumar Kushwaha',
          certificateName: 'Raju Kumar Kushwaha',
          email: 'raju@example.com',
        }),
      );

      // Second attempt for same student + same internship -> 409
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Internship, 'findById').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439088',
        title: 'MERN Stack Internship',
        fee: 499,
        isActive: true,
      });
      vi.spyOn(Enrollment, 'findOne').mockResolvedValueOnce({
        _id: '507f1f77bcf86cd799439701',
        user: studentUser._id,
        internship: '507f1f77bcf86cd799439088',
      });

      const dupRes = await request(app)
        .post('/api/enrollments')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          fullName: 'Aman',
          email: 'raju@example.com',
          phone: '9876543210',
          itemType: 'internship',
          itemId: '507f1f77bcf86cd799439088',
        });
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.message).toMatch(/already enrolled in this internship/i);
    });

    it('strips syllabus/tasks on GET /api/internships and GET /api/internships/:id until paymentStatus is verified', async () => {
      const sampleInternship = {
        _id: '507f1f77bcf86cd799439088',
        title: 'MERN Stack Internship',
        domain: 'Web Development',
        fee: 499,
        isActive: true,
        syllabus: ['Week 1 Secret Task', 'Week 2 Secret Task'],
        toJSON() {
          return {
            _id: this._id,
            title: this.title,
            domain: this.domain,
            fee: this.fee,
            isActive: this.isActive,
            syllabus: this.syllabus,
          };
        },
      };

      // Guest -> syllabus stripped
      vi.spyOn(Internship, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockResolvedValueOnce(sampleInternship),
      });
      const guestRes = await request(app).get('/api/internships/507f1f77bcf86cd799439088');
      expect(guestRes.status).toBe(200);
      expect(guestRes.body.internship.tasksLocked).toBe(true);
      expect(guestRes.body.internship.isEnrolled).toBe(false);
      expect(guestRes.body.internship.syllabus).toEqual([]);

      // Student with pending payment -> syllabus stripped
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Internship, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockResolvedValueOnce(sampleInternship),
      });
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439701',
            paymentStatus: 'pending',
          }),
        }),
      });
      const pendingRes = await request(app)
        .get('/api/internships/507f1f77bcf86cd799439088')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(pendingRes.status).toBe(200);
      expect(pendingRes.body.internship.tasksLocked).toBe(true);
      expect(pendingRes.body.internship.isEnrolled).toBe(true);
      expect(pendingRes.body.internship.enrollmentId).toBe('507f1f77bcf86cd799439701');
      expect(pendingRes.body.internship.paymentStatus).toBe('pending');
      expect(pendingRes.body.internship.syllabus).toEqual([]);

      // Student with verified payment -> full syllabus unlocked
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Internship, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockResolvedValueOnce(sampleInternship),
      });
      vi.spyOn(Enrollment, 'findOne').mockReturnValueOnce({
        select: vi.fn().mockReturnValueOnce({
          lean: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439701',
            paymentStatus: 'verified',
          }),
        }),
      });
      const verifiedRes = await request(app)
        .get('/api/internships/507f1f77bcf86cd799439088')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(verifiedRes.status).toBe(200);
      expect(verifiedRes.body.internship.tasksLocked).toBe(false);
      expect(verifiedRes.body.internship.isEnrolled).toBe(true);
      expect(verifiedRes.body.internship.enrollmentId).toBe('507f1f77bcf86cd799439701');
      expect(verifiedRes.body.internship.syllabus).toEqual([
        'Week 1 Secret Task',
        'Week 2 Secret Task',
      ]);
    });
  });

  // 17. AUTOMATED OFFER LETTER PDF GENERATION & DOWNLOAD GATING
  describe('Automated Offer Letter PDF & Download Endpoint', () => {
    it('generates a valid in-memory PDF buffer and auto-assigns offerRefId on internship payment verification', async () => {
      const dates = computeOfferDates({ issuedAt: new Date('2026-12-28'), durationWeeks: 4, durationText: '4 Weeks' });
      const pdfBuf = await generateOfferLetterPdf({
        studentName: 'Aarav Sharma',
        internshipTitle: 'MERN Stack',
        offerRefId: 'NX/OFR/2026/0001',
        ...dates,
      });
      expect(Buffer.isBuffer(pdfBuf)).toBe(true);
      expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');

      const intEnrollment = {
        _id: '507f1f77bcf86cd799439801',
        itemType: 'internship',
        itemTitle: 'MERN Stack Internship',
        amount: 499,
        email: 'aarav@example.com',
        fullName: 'Aarav Sharma',
        status: 'pending',
        paymentStatus: 'pending',
        offerRefId: '',
        offerLetterIssuedAt: null,
        offerLetterSentAt: null,
        internship: { title: 'MERN Stack Internship', durationWeeks: 4, duration: '4 Weeks' },
        user: { name: 'Aarav Sharma', email: 'aarav@example.com' },
        save: vi.fn().mockResolvedValue(true),
        populate: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(Enrollment, 'findById').mockResolvedValueOnce(intEnrollment);
      vi.spyOn(Enrollment, 'countDocuments').mockResolvedValueOnce(0);

      await reviewEnrollmentPayment(
        '507f1f77bcf86cd799439801',
        { action: 'verify' },
        { _id: '507f1f77bcf86cd799439081' },
      );

      expect(intEnrollment.offerRefId).toMatch(/^NX\/OFR\/\d{4}\/0001$/);
      expect(intEnrollment.offerLetterIssuedAt).toBeInstanceOf(Date);
      expect(intEnrollment.offerLetterSentAt).toBeInstanceOf(Date);
    });

    it('gates GET /api/enrollments/:id/offer-letter to verified owner (403 for pending/other, 200 PDF for verified)', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439022',
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'student',
        isActive: true,
      };
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      // Pending payment -> 403
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Enrollment, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockReturnValueOnce({
          populate: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439802',
            itemType: 'internship',
            paymentStatus: 'pending',
            user: { _id: studentUser._id, name: studentUser.name },
          }),
        }),
      });
      const pendingRes = await request(app)
        .get('/api/enrollments/507f1f77bcf86cd799439802/offer-letter')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(pendingRes.status).toBe(403);

      // Verified owner -> 200 application/pdf
      vi.spyOn(Student, 'findById').mockResolvedValueOnce(studentUser);
      vi.spyOn(Enrollment, 'findById').mockReturnValueOnce({
        populate: vi.fn().mockReturnValueOnce({
          populate: vi.fn().mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439803',
            itemType: 'internship',
            itemTitle: 'MERN Stack Internship',
            fullName: 'Aarav Sharma',
            paymentStatus: 'verified',
            offerRefId: 'NX/OFR/2026/0007',
            offerLetterIssuedAt: new Date('2026-12-28'),
            internship: { title: 'MERN Stack Internship', durationWeeks: 4, duration: '4 Weeks' },
            user: { _id: studentUser._id, name: 'Aarav Sharma' },
          }),
        }),
      });
      const okRes = await request(app)
        .get('/api/enrollments/507f1f77bcf86cd799439803/offer-letter')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(okRes.status).toBe(200);
      expect(okRes.headers['content-type']).toContain('application/pdf');
      expect(okRes.headers['content-disposition']).toContain('Nexa-Offer-Letter-NX-OFR-2026-0007.pdf');
    });
  });

  describe('Free vs Paid Internship Enrollment Flow', () => {
    it('auto-verifies Free internship (isFree/fee=0), assigns offerRefId & dates, and keeps Paid internship pending', async () => {
      const studentUser = {
        _id: '507f1f77bcf86cd799439810',
        name: 'Priya Verma',
        email: 'priya@example.com',
        role: 'student',
        isActive: true,
      };
      vi.spyOn(Student, 'findById').mockResolvedValue(studentUser);
      const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, {
        expiresIn: '1h',
      });

      const freeInternship = {
        _id: '507f1f77bcf86cd799439811',
        title: 'Python Starter Virtual Internship',
        domain: 'Python',
        duration: '3 Weeks',
        durationWeeks: 3,
        fee: 0,
        isFree: true,
        isActive: true,
      };
      const paidInternship = {
        _id: '507f1f77bcf86cd799439812',
        title: 'MERN Pro Internship',
        domain: 'Web',
        duration: '4 Weeks',
        durationWeeks: 4,
        fee: 499,
        isFree: false,
        isActive: true,
      };

      vi.spyOn(Internship, 'findById')
        .mockResolvedValueOnce(freeInternship)
        .mockResolvedValueOnce(paidInternship);
      vi.spyOn(Enrollment, 'findOne').mockResolvedValue(null);
      vi.spyOn(Enrollment, 'countDocuments').mockResolvedValue(2);

      vi.spyOn(Enrollment, 'create').mockImplementation(async (doc) => ({
        ...doc,
        _id: '507f1f77bcf86cd799439813',
        save: vi.fn().mockResolvedValue(true),
      }));

      // 1. Free internship -> auto-verified + offerRefId + dates + offerLetterSentAt
      const freeRes = await request(app)
        .post('/api/enrollments')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          fullName: 'Priya Verma',
          email: 'priya@example.com',
          phone: '9876543210',
          itemType: 'internship',
          itemId: freeInternship._id,
        });

      expect(freeRes.status).toBe(201);
      expect(freeRes.body.enrollment.paymentStatus).toBe('verified');
      expect(freeRes.body.enrollment.paymentMethod).toBe('free');
      expect(freeRes.body.enrollment.amount).toBe(0);
      expect(freeRes.body.enrollment.status).toBe('enrolled');
      expect(freeRes.body.enrollment.offerRefId).toMatch(/^NX\/OFR\/\d{4}\/0003$/);
      expect(freeRes.body.enrollment.offerStartDate).toBeTruthy();
      expect(freeRes.body.enrollment.offerEndDate).toBeTruthy();
      expect(freeRes.body.enrollment.offerLetterSentAt).toBeTruthy();

      // 2. Paid internship -> strictly pending
      const paidRes = await request(app)
        .post('/api/enrollments')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          fullName: 'Priya Verma',
          email: 'priya@example.com',
          phone: '9876543210',
          itemType: 'internship',
          itemId: paidInternship._id,
        });

      expect(paidRes.status).toBe(201);
      expect(paidRes.body.enrollment.paymentStatus).toBe('pending');
      expect(paidRes.body.enrollment.amount).toBe(499);
      expect(paidRes.body.enrollment.status).toBe('pending');
    });
  });
});
