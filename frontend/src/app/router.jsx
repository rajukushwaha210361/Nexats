import { createBrowserRouter } from 'react-router-dom'
import ScrollToTop from '../components/ScrollToTop'
import AdminAuditPage from '../features/admin/AdminAuditPage'
import AdminCareersPage from '../features/admin/AdminCareersPage'
import AdminCatalogPage from '../features/admin/AdminCatalogPage'
import AdminCertificatesPage from '../features/admin/AdminCertificatesPage'
import AdminCommercePage from '../features/admin/AdminCommercePage'
import AdminEmployeesPage from '../features/admin/AdminEmployeesPage'
import AdminEnrollmentsPage from '../features/admin/AdminEnrollmentsPage'
import AdminHealthPage from '../features/admin/AdminHealthPage'
import AdminHomePage from '../features/admin/AdminHomePage'
import AdminLayout from '../features/admin/AdminLayout'
import AdminOverviewPage from '../features/admin/AdminOverviewPage'
import AdminPaymentsPage from '../features/admin/AdminPaymentsPage'
import AdminReportsPage from '../features/admin/AdminReportsPage'
import AdminSettingsPage from '../features/admin/AdminSettingsPage'
import AdminStudentsReportPage from '../features/admin/AdminStudentsReportPage'
import AdminTicketsPage from '../features/admin/AdminTicketsPage'
import MyTasksSection from '../features/assignments/MyTasksSection'
import ReviewQueuePage from '../features/assignments/ReviewQueuePage'
import ForgotPasswordPage from '../features/auth/ForgotPasswordPage'
import LoginPage from '../features/auth/LoginPage'
import ProtectedRoute from '../features/auth/ProtectedRoute'
import RegisterPage from '../features/auth/RegisterPage'
import ResetPasswordPage from '../features/auth/ResetPasswordPage'
import OrdersTab from '../features/dashboard/OrdersTab'
import ProfileTab from '../features/dashboard/ProfileTab'
import TicketsTab from '../features/dashboard/TicketsTab'
import EmployeeLayout from '../features/employee/EmployeeLayout'
import EmployeeInternshipsPage from '../features/employee/EmployeeInternshipsPage'
import {
  EmployeeOverviewPage,
  EmployeeSimpleListPage,
} from '../features/employee/EmployeeOverviewPage'
import StudentInternshipDetailPage from '../features/user/StudentInternshipDetailPage'
import StudentJobApplicationsPage from '../features/user/StudentJobApplicationsPage'
import {
  StudentCertificatesPage,
  StudentInternshipsPage,
  StudentNotesPage,
} from '../features/user/StudentPanelPages'
import UserLayout from '../features/user/UserLayout'
import MainLayout from '../layouts/MainLayout'
import AboutPage from '../pages/AboutPage'
import CareersPage from '../pages/CareersPage'
import CheckoutPage from '../pages/CheckoutPage'
import ContactPage from '../pages/ContactPage'
import {
  CancellationPolicyPage,
  CopyrightPage,
  DeliveryPolicyPage,
  DisclaimerPage,
  GrievancePage,
  InternshipTermsPage,
} from '../pages/ExtraLegalPages'
import FaqPage from '../pages/FaqPage'
import HomePage from '../pages/HomePage'
import InternshipsPage from '../pages/InternshipsPage'
import NotesPage from '../pages/NotesPage'
import NotFoundPage from '../pages/NotFoundPage'
import PrivacyPolicyPage from '../pages/PrivacyPolicyPage'
import RefundPolicyPage from '../pages/RefundPolicyPage'
import ServicesPage from '../pages/ServicesPage'
import TermsPage from '../pages/TermsPage'
import TestimonialsPage from '../pages/TestimonialsPage'
import VerifyCertificatePage from '../pages/VerifyCertificatePage'
import { ENDPOINTS } from '../services/endpoints'
import { formatINR } from '../utils/formatCurrency'

export const router = createBrowserRouter([
  {
    element: <ScrollToTop renderOutlet />,
    children: [
      {
        path: '/',
        element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'internships', element: <InternshipsPage /> },
      { path: 'notes', element: <NotesPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'services', element: <ServicesPage /> },
      { path: 'faq', element: <FaqPage /> },
      { path: 'testimonials', element: <TestimonialsPage /> },
      { path: 'careers', element: <CareersPage /> },
      { path: 'careers/:idOrSlug', element: <CareersPage /> },
      { path: 'verify', element: <VerifyCertificatePage /> },
      { path: 'verify/:certId', element: <VerifyCertificatePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      {
        path: 'review-queue',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="review_tasks">
            <ReviewQueuePage />
          </ProtectedRoute>
        ),
      },
      { path: 'about', element: <AboutPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'privacy', element: <PrivacyPolicyPage /> },
      { path: 'refund-policy', element: <RefundPolicyPage /> },
      { path: 'cancellation-policy', element: <CancellationPolicyPage /> },
      { path: 'delivery-policy', element: <DeliveryPolicyPage /> },
      { path: 'internship-terms', element: <InternshipTermsPage /> },
      { path: 'disclaimer', element: <DisclaimerPage /> },
      { path: 'grievance', element: <GrievancePage /> },
      { path: 'copyright', element: <CopyrightPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // STUDENT PANEL (/dashboard) — strictly student role
  {
    path: '/dashboard',
    element: (
      <ProtectedRoute allowedRoles={['student']}>
        <UserLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <StudentInternshipsPage /> },
      { path: 'internships/:id', element: <StudentInternshipDetailPage /> },
      { path: 'tasks', element: <MyTasksSection /> },
      { path: 'notes', element: <StudentNotesPage /> },
      { path: 'certificates', element: <StudentCertificatesPage /> },
      { path: 'payments', element: <OrdersTab /> },
      { path: 'job-applications', element: <StudentJobApplicationsPage /> },
      { path: 'support', element: <TicketsTab /> },
      { path: 'profile', element: <ProfileTab /> },
    ],
  },
  // Alias routes for /student/internships and /student/internships/:id
  {
    path: '/student',
    element: (
      <ProtectedRoute allowedRoles={['student']}>
        <UserLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: 'internships', element: <StudentInternshipsPage /> },
      { path: 'internships/:id', element: <StudentInternshipDetailPage /> },
    ],
  },
  // EMPLOYEE PANEL (/employee) — employee + admin, each child gated by requiredPermission
  {
    path: '/employee',
    element: (
      <ProtectedRoute allowedRoles={['employee', 'admin']}>
        <EmployeeLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <EmployeeOverviewPage /> },
      { path: 'students', element: <AdminStudentsReportPage /> },
      {
        path: 'internships',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="manage_internships">
            <EmployeeInternshipsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reviews',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="review_tasks">
            <ReviewQueuePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'notes',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="manage_notes">
            <EmployeeSimpleListPage
              endpoint={ENDPOINTS.employee.notes}
              listKey="notes"
              title="Manage Notes & Kits"
              subtitle="Digital notes and starter project kits catalog."
              fields={[
                { label: 'Title', key: 'title' },
                { label: 'Category', key: 'category' },
                { label: 'Price', render: (r) => (r.isFree ? 'FREE' : formatINR(r.price)) },
                { label: 'Status', render: (r) => (r.isActive ? 'Active' : 'Hidden') },
              ]}
            />
          </ProtectedRoute>
        ),
      },
      {
        path: 'certificates',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="manage_certificates">
            <EmployeeSimpleListPage
              endpoint={ENDPOINTS.employee.certificates}
              listKey="certificates"
              title="Certificates"
              subtitle="Issued completion certificates (read & issue only — revocations remain Admin only)."
              fields={[
                { label: 'Cert ID', key: 'certId' },
                { label: 'Student', key: 'studentName' },
                { label: 'Program', key: 'programTitle' },
                { label: 'Status', key: 'status' },
              ]}
            />
          </ProtectedRoute>
        ),
      },
      {
        path: 'tickets',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="manage_tickets">
            <EmployeeSimpleListPage
              endpoint={ENDPOINTS.employee.tickets}
              listKey="tickets"
              title="Support Tickets"
              subtitle="Student enquiries and support tickets."
              fields={[
                { label: 'Ticket #', key: 'ticketNumber' },
                { label: 'Subject', key: 'subject' },
                { label: 'Category', key: 'category' },
                { label: 'Priority', key: 'priority' },
                { label: 'Status', key: 'status' },
              ]}
            />
          </ProtectedRoute>
        ),
      },
      {
        path: 'careers',
        element: (
          <ProtectedRoute allowedRoles={['employee', 'admin']} requiredPermission="manage_careers">
            <AdminCareersPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  // ADMIN PANEL (/admin) — strictly admin role
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['admin']}>
        <AdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminOverviewPage /> },
      { path: 'employees', element: <AdminEmployeesPage /> },
      { path: 'students', element: <AdminStudentsReportPage /> },
      { path: 'reports', element: <AdminReportsPage /> },
      { path: 'commerce', element: <AdminCommercePage /> },
      { path: 'payments', element: <AdminPaymentsPage /> },
      { path: 'enrollments', element: <AdminEnrollmentsPage /> },
      { path: 'reviews', element: <ReviewQueuePage /> },
      { path: 'catalog', element: <AdminCatalogPage /> },
      { path: 'certificates', element: <AdminCertificatesPage /> },
      { path: 'careers', element: <AdminCareersPage /> },
      { path: 'tickets', element: <AdminTicketsPage /> },
      { path: 'audit-logs', element: <AdminAuditPage /> },
      { path: 'home', element: <AdminHomePage /> },
      { path: 'settings', element: <AdminSettingsPage /> },
      { path: 'health', element: <AdminHealthPage /> },
    ],
  },
    ],
  },
])
