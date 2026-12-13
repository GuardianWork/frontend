/**
 * Fixture files used by the recording flows.
 *
 * The upload fields accept real PDFs, so the demo needs a real one. The file is
 * generated once into .demo-cache and reused; it says mock document on the page
 * so a recorded screenshot can never pass as a genuine business licence.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { COPY, ascii } from "../fixtures/copy.mjs";

const CACHE_DIR = path.join(process.cwd(), ".demo-cache/assets");

/** Escapes the characters allowed inside a PDF literal string. */
function escapeText(value) {
  return value.replace(/[\\()]/g, (char) => `\\${char}`);
}

/**
 * Builds a one-page A4 PDF with text lines. Helvetica only covers plain ASCII,
 * which is why the certificate text is transliterated: the demo only needs a
 * document that opens in the browser's PDF viewer.
 */
function textPdf(lines) {
  const stream = lines
    .map(({ text, size = 12, y }) => `BT /F1 ${size} Tf 56 ${y} Td (${escapeText(text)}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const start = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
    .join(
      "\n",
    )}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

/** Certificate text; company facts come from the shared demo copy. */
function certificateLines() {
  return [
    { text: "GUARDIANWORK MOCK DOCUMENT ONLY", size: 10, y: 800 },
    { text: "SOCIALIST REPUBLIC OF VIETNAM", size: 13, y: 728 },
    { text: "BUSINESS REGISTRATION CERTIFICATE", size: 18, y: 696 },
    { text: "------------------------------------------------------------", size: 11, y: 676 },
    { text: `Enterprise name: ${ascii(COPY.company.name).toUpperCase()}`, size: 12, y: 632 },
    { text: "International name: ALPHA SOLUTIONS COMPANY LIMITED", size: 12, y: 610 },
    { text: `Enterprise code: ${COPY.company.taxCode}`, size: 12, y: 588 },
    { text: `Registered office: ${ascii(COPY.company.workAddress)}`, size: 12, y: 566 },
    {
      text: `Legal representative: ${ascii(COPY.person.fullName).toUpperCase()}`,
      size: 12,
      y: 544,
    },
    { text: "Position: General Director", size: 12, y: 522 },
    { text: "Registered business line: software development and IT services", size: 12, y: 500 },
    { text: "Registration date: 19 October 2026", size: 12, y: 478 },
    { text: "Issued by: Hanoi Authority for Planning and Investment", size: 12, y: 456 },
    { text: "------------------------------------------------------------", size: 11, y: 420 },
    { text: "Fictional document generated for the GuardianWork demo.", size: 10, y: 392 },
    { text: "It has no legal value and does not belong to a real company.", size: 10, y: 374 },
  ];
}

/** Returns the certificate PDF path, generating it on first use. */
export async function companyCertificatePdf() {
  await mkdir(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, "giay-dang-ky-doanh-nghiep.pdf");
  await writeFile(file, textPdf(certificateLines()));
  return file;
}
