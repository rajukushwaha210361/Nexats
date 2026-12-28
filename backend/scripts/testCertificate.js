import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateCertificateId, generateCertificatePdf } from '../utils/generateCertificate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const certificateId = generateCertificateId(new Date());

const pdfBuffer = await generateCertificatePdf({
  studentName: 'Raju Kushwaha',
  internshipTitle: 'Full Stack Web Development Internship',
  duration: '3 Weeks',
  startDate: '22/12/2026',
  endDate: '12/01/2027',
  certificateId,
  issueDate: '12/01/2027',
});

const outPath = path.resolve(__dirname, 'sample-certificate.pdf');
fs.writeFileSync(outPath, pdfBuffer);
console.log(`Generated Certificate ID: ${certificateId}`);
console.log(`QR Verification URL: https://nexats.in/verify/${certificateId}`);
console.log(`Sample Certificate saved to: ${outPath} (${pdfBuffer.length} bytes)`);
