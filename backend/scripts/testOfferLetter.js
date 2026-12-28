import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { computeOfferDates, generateOfferLetterPdf } from '../utils/generateOfferLetter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dates = computeOfferDates({ issuedAt: new Date(), durationWeeks: 4, durationText: '4 Weeks' });

const pdfBuffer = await generateOfferLetterPdf({
  studentName: 'Aarav Sharma',
  internshipTitle: 'Full-Stack Web Development',
  offerRefId: 'NX/OFR/2026/0001',
  ...dates,
});

const outPath = path.resolve(__dirname, 'sample-offer-letter.pdf');
fs.writeFileSync(outPath, pdfBuffer);
console.log(`Sample Offer Letter saved to: ${outPath} (${pdfBuffer.length} bytes)`);
