import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { BRAND_NAME } from '../../constants/brand.js';
import Order from '../commerce/order.model.js';
import Enrollment from '../enrollments/enrollment.model.js';
import Expense from './expense.model.js';

const csvSafe = (val) => {
  const str = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
};

export const getAnalyticsSummary = async () => {
  const [
    paidOrdersAgg,
    manualVerifiedAgg,
    refundedOrdersAgg,
    expensesAgg,
    totalOrders,
    paidOrdersCount,
    totalEnrollments,
    confirmedEnrollments,
    expenses,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { paymentStatus: { $in: ['paid', 'refund_requested', 'refunded'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    Enrollment.aggregate([
      { $match: { paymentMethod: 'upi_manual', paymentStatus: 'verified' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Order.aggregate([
      { $match: { paymentStatus: 'refunded' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
    Order.countDocuments(),
    Order.countDocuments({ paymentStatus: { $in: ['paid', 'refund_requested'] } }),
    Enrollment.countDocuments(),
    Enrollment.countDocuments({ paymentStatus: 'verified' }),
    Expense.find().sort({ date: -1 }).limit(100).lean(),
  ]);

  const gatewayRevenue = paidOrdersAgg[0]?.total || 0;
  const manualUpiRevenue = manualVerifiedAgg[0]?.total || 0;
  const totalRevenue = gatewayRevenue + manualUpiRevenue;
  const totalRefunds = refundedOrdersAgg[0]?.total || 0;
  const totalExpenses = expensesAgg[0]?.total || 0;
  const netProfit = totalRevenue - totalRefunds - totalExpenses;

  const conversionRate =
    totalEnrollments > 0
      ? Math.round((confirmedEnrollments / totalEnrollments) * 10000) / 100
      : 0;

  return {
    totalRevenue,
    gatewayRevenue,
    manualUpiRevenue,
    totalRefunds,
    totalExpenses,
    netProfit,
    conversionRate,
    counts: {
      totalOrders,
      paidOrdersCount,
      totalEnrollments,
      confirmedEnrollments,
      expensesCount: expenses.length,
    },
    expenses,
  };
};

export const createExpense = async (payload, user) => {
  return Expense.create({
    title: String(payload.title || '').trim(),
    category: payload.category || 'other',
    amount: Number(payload.amount),
    date: payload.date ? new Date(payload.date) : new Date(),
    note: String(payload.note || '').trim(),
    recordedBy: user?._id || null,
  });
};

export const deleteExpense = async (id) => Expense.findByIdAndDelete(id);

export const exportAnalyticsReport = async (format, res) => {
  const summary = await getAnalyticsSummary();
  const rows = [
    ['Metric', 'Value'],
    ['Total Revenue (INR)', summary.totalRevenue],
    ['Gateway Revenue (INR)', summary.gatewayRevenue],
    ['Manual UPI Revenue (INR)', summary.manualUpiRevenue],
    ['Total Refunds (INR)', summary.totalRefunds],
    ['Total Expenses (INR)', summary.totalExpenses],
    ['Net Profit (INR)', summary.netProfit],
    ['Conversion Rate (%)', summary.conversionRate],
    ['Paid Orders', summary.counts.paidOrdersCount],
    ['Total Enrollments', summary.counts.totalEnrollments],
    ['Confirmed Enrollments', summary.counts.confirmedEnrollments],
    ['Total CRM Leads', summary.counts.totalLeads],
    ['Won Leads', summary.counts.convertedLeads],
  ];

  if (format === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Analytics Summary');
    rows.forEach((r) => sheet.addRow(r));
    sheet.columns = [{ width: 32 }, { width: 20 }];
    sheet.getRow(1).font = { bold: true };

    const expSheet = wb.addWorksheet('Expenses');
    expSheet.addRow(['Date', 'Title', 'Category', 'Amount (INR)', 'Note']);
    expSheet.getRow(1).font = { bold: true };
    summary.expenses.forEach((e) => {
      expSheet.addRow([
        new Date(e.date).toISOString().slice(0, 10),
        e.title,
        e.category,
        e.amount,
        e.note || '',
      ]);
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', 'attachment; filename="nexats-analytics.xlsx"');
    await wb.xlsx.write(res);
    res.end();
    return;
  }

  if (format === 'pdf') {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="nexats-analytics.pdf"');
    doc.pipe(res);

    doc.fontSize(20).fillColor('#4f46e5').font('Helvetica-Bold').text(`${BRAND_NAME} — Financial & Analytics Report`);
    doc.fontSize(9).fillColor('#64748b').font('Helvetica').text(`Generated: ${new Date().toUTCString()}`);
    doc.moveDown(1.5);

    doc.fontSize(12).fillColor('#0f172a').font('Helvetica-Bold').text('Key Metrics');
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica').fillColor('#334155');
    rows.slice(1).forEach(([k, v]) => {
      doc.text(`${k}: ${v}`);
    });

    if (summary.expenses.length > 0) {
      doc.moveDown();
      doc.fontSize(12).fillColor('#0f172a').font('Helvetica-Bold').text('Recent Expenses');
      doc.moveDown(0.4);
      doc.fontSize(9.5).font('Helvetica').fillColor('#334155');
      summary.expenses.slice(0, 30).forEach((e) => {
        doc.text(
          `${new Date(e.date).toISOString().slice(0, 10)} — ${e.title} (${e.category}): Rs. ${e.amount}`,
        );
      });
    }

    doc.end();
    return;
  }

  // Default CSV
  const csv = rows.map((r) => r.map(csvSafe).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="nexats-analytics.csv"');
  res.status(200).send(csv);
};
