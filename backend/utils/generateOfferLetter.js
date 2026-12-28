import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resolveTemplatePath = () => {
  const candidates = [
    path.resolve(__dirname, '../src/assets/offer-letter-template.png'),
    path.resolve(__dirname, '../assets/offer-letter-template.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
};

export const toTitleCase = (value) =>
  String(value || 'Student')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ') || 'Student';

export const formatOfferDate = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const computeDurationDays = ({ durationWeeks, durationText }) => {
  const text = String(durationText || '').trim().toLowerCase();
  const numMatch = text.match(/(\d+)/);
  const parsedNum = numMatch ? Number(numMatch[1]) : null;

  if (text.includes('month') && parsedNum && Number.isFinite(parsedNum) && parsedNum > 0) {
    return {
      days: parsedNum * 30,
      label: durationText || `${parsedNum} ${parsedNum === 1 ? 'Month' : 'Months'}`,
    };
  }

  if (text.includes('day') && parsedNum && Number.isFinite(parsedNum) && parsedNum > 0) {
    return {
      days: parsedNum,
      label: durationText || `${parsedNum} ${parsedNum === 1 ? 'Day' : 'Days'}`,
    };
  }

  let weeks = Number(durationWeeks);
  if (!Number.isFinite(weeks) || weeks <= 0) {
    weeks = parsedNum && Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 4;
  }

  return {
    days: weeks * 7,
    label: durationText || `${weeks} ${weeks === 1 ? 'Week' : 'Weeks'}`,
  };
};

export const computeOfferDates = ({
  issuedAt,
  verifiedAt,
  startDate,
  endDate,
  issueDate,
  durationWeeks,
  durationText,
} = {}) => {
  const baseDate = startDate || verifiedAt || issuedAt || issueDate || new Date();
  const startObj = new Date(baseDate);
  const validStart = Number.isNaN(startObj.getTime()) ? new Date() : startObj;

  const issueObj = new Date(issueDate || verifiedAt || issuedAt || validStart);
  const validIssue = Number.isNaN(issueObj.getTime()) ? validStart : issueObj;

  const { days, label } = computeDurationDays({ durationWeeks, durationText });

  let validEnd;
  if (endDate) {
    const parsedEnd = new Date(endDate);
    validEnd = Number.isNaN(parsedEnd.getTime())
      ? new Date(validStart.getTime() + days * 24 * 60 * 60 * 1000)
      : parsedEnd;
  } else {
    validEnd = new Date(validStart.getTime() + days * 24 * 60 * 60 * 1000);
  }

  return {
    issueDate: formatOfferDate(validIssue),
    startDate: formatOfferDate(validStart),
    endDate: formatOfferDate(validEnd),
    duration: label,
    issueDateObj: validIssue,
    startDateObj: validStart,
    endDateObj: validEnd,
  };
};

/**
 * Generates an A4 Offer Letter PDF buffer using the blank Nexa Technoservices
 * template PNG and automatic multi-page overflow protection so body text never
 * overlaps the top header divider or bottom stamp/contact footer.
 */
export const generateOfferLetterPdf = ({
  studentName,
  internshipTitle,
  offerRefId,
  issueDate,
  startDate,
  endDate,
  duration,
}) =>
  new Promise((resolve, reject) => {
    try {
      const LEFT_MARGIN = 54;
      const RIGHT_MARGIN = 54;
      const TOP_SAFE_Y = 170; // Cleanly below template header divider line
      const BOTTOM_SAFE_MARGIN = 202; // Cleanly above stamp & CONTACT US footer (y ~ 640)

      const doc = new PDFDocument({
        size: 'A4',
        margins: {
          top: TOP_SAFE_Y,
          bottom: BOTTOM_SAFE_MARGIN,
          left: LEFT_MARGIN,
          right: RIGHT_MARGIN,
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const templatePath = resolveTemplatePath();
      const hasTemplate = fs.existsSync(templatePath);
      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;
      const contentWidth = pageWidth - LEFT_MARGIN - RIGHT_MARGIN;
      const maxContentY = pageHeight - BOTTOM_SAFE_MARGIN;

      const drawBackground = () => {
        if (hasTemplate) {
          doc.image(templatePath, 0, 0, {
            width: pageWidth,
            height: pageHeight,
          });
        }
      };

      drawBackground();
      doc.on('pageAdded', () => {
        drawBackground();
      });

      const NAVY = '#0f172a';
      const ROYAL_BLUE = '#1d4ed8';
      const SLATE = '#1e293b';
      const MUTED = '#475569';

      const formattedIssueDate = issueDate || formatOfferDate(new Date());
      const formattedRefId = offerRefId || 'NX/OFR/2026/0001';
      const formattedStudentName = toTitleCase(studentName);
      const cleanTitle = String(internshipTitle || 'Virtual Internship').trim();
      const formattedStart = startDate || formattedIssueDate;
      const formattedEnd = endDate || formattedIssueDate;
      const formattedDuration = duration || '4 Weeks';

      // Meta Row (same Y-line, zero overlap)
      const metaY = TOP_SAFE_Y;
      doc
        .fillColor(MUTED)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('DATE: ', LEFT_MARGIN, metaY, { continued: true })
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(formattedIssueDate);

      doc
        .fillColor(MUTED)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`REF. ID: ${formattedRefId}`, LEFT_MARGIN, metaY, {
          width: contentWidth,
          align: 'right',
        });

      // Greeting
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(`Dear ${formattedStudentName},`, LEFT_MARGIN, metaY + 24);

      doc.moveDown(0.55);

      const BODY_FONT_SIZE = 9.5;
      const LINE_GAP = 2.5;

      // Paragraph 1
      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text('We are delighted to offer you the position of ', LEFT_MARGIN, doc.y, {
          width: contentWidth,
          lineGap: LINE_GAP,
          continued: true,
        })
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(cleanTitle, { continued: true })
        .fillColor(SLATE)
        .font('Helvetica')
        .text(
          ' at Nexa Technoservices. This is an educational, task-based virtual internship designed to give you practical, hands-on exposure and help you bridge the gap between theoretical concepts and real-world project execution.',
          { width: contentWidth, lineGap: LINE_GAP },
        );

      doc.moveDown(0.5);

      // Paragraph 2
      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text('Your internship is scheduled to begin on ', LEFT_MARGIN, doc.y, {
          width: contentWidth,
          lineGap: LINE_GAP,
          continued: true,
        })
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(formattedStart, { continued: true })
        .fillColor(SLATE)
        .font('Helvetica')
        .text(' and will conclude on ', { continued: true })
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(formattedEnd, { continued: true })
        .fillColor(SLATE)
        .font('Helvetica')
        .text(', covering a total duration of ', { continued: true })
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(formattedDuration, { continued: true })
        .fillColor(SLATE)
        .font('Helvetica')
        .text(
          '. Throughout this program, you will work remotely in a self-paced environment guided by structured weekly milestones available on your student portal (nexats.in).',
          { width: contentWidth, lineGap: LINE_GAP },
        );

      doc.moveDown(0.6);

      // Section: Roles & Responsibilities
      doc
        .fillColor(ROYAL_BLUE)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Roles & Responsibilities', LEFT_MARGIN, doc.y, { width: contentWidth });

      doc.moveDown(0.25);

      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text('During the internship period, you are expected to:', LEFT_MARGIN, doc.y, {
          width: contentWidth,
          lineGap: LINE_GAP,
        });

      doc.moveDown(0.2);

      const responsibilities = [
        'Carefully review and complete all assigned weekly tasks and technical deliverables independently.',
        'Maintain clean, original work and adhere strictly to academic integrity and professional ethics.',
        'Document your progress and share your completed project updates/demos on LinkedIn, tagging Nexa Technoservices.',
        'Submit your valid LinkedIn post links (along with optional GitHub repository or live demo URLs) through the official student portal for verification before the completion deadline.',
      ];

      responsibilities.forEach((item) => {
        doc
          .fillColor(SLATE)
          .font('Helvetica')
          .fontSize(BODY_FONT_SIZE)
          .text(`•  ${item}`, LEFT_MARGIN + 10, doc.y, {
            width: contentWidth - 10,
            lineGap: LINE_GAP,
          });
        doc.moveDown(0.18);
      });

      doc.moveDown(0.45);

      // Section: Program Terms & Guidelines
      doc
        .fillColor(ROYAL_BLUE)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Program Terms & Guidelines', LEFT_MARGIN, doc.y, { width: contentWidth });

      doc.moveDown(0.25);

      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text(
          'Please note that this virtual internship is a structured learning and skill-development program and does not constitute a full-time, part-time, or permanent employment contract with Nexa Technoservices. Successful completion of this program does not guarantee future employment. All enrollment fees, once verified, are strictly non-refundable as per platform policy. This letter constitutes the complete understanding between you and Nexa Technoservices regarding this internship, and any modifications must be agreed upon in writing.',
          LEFT_MARGIN,
          doc.y,
          { width: contentWidth, lineGap: LINE_GAP },
        );

      doc.moveDown(0.55);

      // Section: Certification & Verification
      doc
        .fillColor(ROYAL_BLUE)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Certification & Verification', LEFT_MARGIN, doc.y, { width: contentWidth });

      doc.moveDown(0.25);

      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text(
          'Upon successful completion and manual verification of all required weekly deliverables and LinkedIn proofs, you will be awarded an official, QR-verified Internship Completion Certificate issued by Nexa Technoservices, which can be publicly verified at nexats.in.',
          LEFT_MARGIN,
          doc.y,
          { width: contentWidth, lineGap: LINE_GAP },
        );

      doc.moveDown(0.55);

      // Closing wishes & Sign-off
      if (doc.y > maxContentY - 58) {
        doc.addPage();
      }

      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text(
          'We congratulate you on your selection and wish you a rewarding, productive, and enriching learning experience with us.',
          LEFT_MARGIN,
          doc.y,
          { width: contentWidth, lineGap: LINE_GAP },
        );

      doc.moveDown(0.6);

      doc
        .fillColor(SLATE)
        .font('Helvetica')
        .fontSize(BODY_FONT_SIZE)
        .text('Warm regards,', LEFT_MARGIN, doc.y);

      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('Nexa Technoservices', LEFT_MARGIN, doc.y + 2);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });

export default generateOfferLetterPdf;
