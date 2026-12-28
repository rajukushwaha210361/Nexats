import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { computeOfferDates, formatOfferDate, toTitleCase } from './generateOfferLetter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resolveCertificateTemplatePath = () => {
  const candidates = [
    path.resolve(__dirname, '../src/assets/certificate format.png'),
    path.resolve(__dirname, '../src/assets/certificate format.jpg'),
    path.resolve(__dirname, '../src/assets/certificate format.jpeg'),
    path.resolve(__dirname, '../assets/certificate format.png'),
    path.resolve(__dirname, '../assets/Certificate-tempate.png'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
};

export const generateCertificateId = (date = new Date()) => {
  const validDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const ist = new Date(validDate.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const yyyy = ist.getFullYear();
  const dd = String(ist.getDate()).padStart(2, '0');
  const mm = String(ist.getMonth() + 1).padStart(2, '0');
  const hh = String(ist.getHours()).padStart(2, '0');
  const min = String(ist.getMinutes()).padStart(2, '0');
  return `NX${yyyy}${dd}${mm}${hh}${min}`;
};

/**
 * Generates a landscape A4 Internship Completion Certificate PDF buffer
 * using the blank-middle template image and a scannable QR code.
 */
export const generateCertificatePdf = async ({
  studentName,
  internshipTitle,
  certificateId,
  issueDate,
  startDate,
  endDate,
  duration,
}) => {
  const certId = String(certificateId || 'NX/2026/0001').trim();
  const verifyUrl = `https://nexats.in/verify/${encodeURIComponent(certId)}`;
  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 240,
    margin: 1,
    color: {
      dark: '#0A2540',
      light: '#FFFFFF',
    },
  });

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 0,
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width; // 841.89 pt
      const pageHeight = doc.page.height; // 595.28 pt
      const templatePath = resolveCertificateTemplatePath();

      if (fs.existsSync(templatePath)) {
        doc.image(templatePath, 0, 0, {
          width: pageWidth,
          height: pageHeight,
        });
      }

      const NAVY = '#0A2540';
      const GOLD = '#C59B27';
      const SLATE = '#1E293B';
      const MUTED = '#475569';

      const formattedName = toTitleCase(studentName);
      const cleanTitle = String(internshipTitle || 'Virtual Internship').trim();
      const formattedDuration = String(duration || '4 Weeks').trim();
      const formattedIssueDate = issueDate || formatOfferDate(new Date());
      const formattedStart = startDate || formattedIssueDate;
      const formattedEnd = endDate || formattedIssueDate;

      // 1. Student Name (centered directly below "THIS CERTIFICATE IS PRESENTED TO")
      const nameBoxX = 110;
      const nameBoxWidth = pageWidth - 220;
      let nameFontSize = 30;
      doc.font('Helvetica-Bold').fontSize(nameFontSize);
      while (nameFontSize > 20 && doc.widthOfString(formattedName) > nameBoxWidth - 20) {
        nameFontSize -= 1;
        doc.fontSize(nameFontSize);
      }

      const nameY = 224;
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(nameFontSize)
        .text(formattedName, nameBoxX, nameY, {
          width: nameBoxWidth,
          align: 'center',
        });

      const textWidth = doc.widthOfString(formattedName);
      const underlineWidth = Math.min(Math.max(textWidth + 44, 240), 480);
      const underlineX = (pageWidth - underlineWidth) / 2;
      const underlineY = doc.y + 6;

      doc
        .moveTo(underlineX, underlineY)
        .lineTo(underlineX + underlineWidth, underlineY)
        .lineWidth(2)
        .strokeColor(GOLD)
        .stroke();

      // 2. Dynamic Body Paragraph — Single plain doc.text() call (no continued: true or mid-sentence font switches)
      const bodyX = 90;
      const bodyWidth = pageWidth - 180;
      const bodyY = Math.max(underlineY + 18, 295);

      const bodyText = `for successfully completing a ${formattedDuration} virtual internship from ${formattedStart} to ${formattedEnd} in ${cleanTitle} with outstanding remarks at Nexa Technoservices.`;

      doc
        .font('Helvetica')
        .fontSize(13)
        .fillColor('#1f2937')
        .text(bodyText, bodyX, bodyY, {
          width: bodyWidth,
          align: 'center',
          lineGap: 6,
        });

      // 3. Certificate ID & Issue Date cleanly separated below the body paragraph
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(NAVY)
        .text(`CERT ID: ${certId}   |   Issue Date: ${formattedIssueDate}`, bodyX, doc.y + 18, {
          width: bodyWidth,
          align: 'center',
        });

      // 4. Scannable QR Code in bottom-left blank area (symmetric to bottom-right stamp)
      const qrSize = 78;
      const qrX = 128;
      const qrY = 442;
      doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

      doc
        .fillColor(MUTED)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('Scan to Verify', qrX - 6, qrY + qrSize + 5, {
          width: qrSize + 12,
          align: 'center',
        });

      // 5. Centered Footer Contact Line between QR code and stamp
      doc
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text('contact@nexats.in   |   nexats.in', 220, 548, {
          width: pageWidth - 440,
          align: 'center',
        });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

export { computeOfferDates, formatOfferDate, toTitleCase };
export default generateCertificatePdf;
