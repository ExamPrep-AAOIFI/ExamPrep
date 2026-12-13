import "server-only";

import { CERTIFICATE_STATEMENT, formatCertificateDate } from "./settings";

/*
 * The certificate as a one-page PDF (A4 landscape), written by hand so no
 * PDF library is needed. It uses the PDF standard fonts (Times, Helvetica)
 * with WinAnsi encoding, so text must be Latin-1: a name with other
 * characters (for example Arabic script) falls back to the @username.
 * Colours follow the brand (emerald, gold, deep green on ivory).
 */

export type CertificatePdfInput = {
  id: string;
  name: string;
  /** Used when `name` can't be shown in the standard fonts. */
  fallbackName: string;
  course: string;
  standards: string[];
  completedOn: string;
  verifyUrl: string;
};

const W = 842; // A4 landscape, points
const H = 595;
const MARGIN = 64;

type Rgb = [number, number, number];
const IVORY: Rgb = [0.984, 0.973, 0.941];
const EMERALD: Rgb = [0.02, 0.4, 0.29];
const GOLD: Rgb = [0.8, 0.64, 0.25];
const HEADING: Rgb = [0.07, 0.2, 0.15];
const MUTED: Rgb = [0.33, 0.38, 0.35];

/** Text the standard fonts can draw (printable Latin-1). */
export function isLatin1(text: string): boolean {
  return [...text].every((ch) => {
    const c = ch.codePointAt(0)!;
    return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff);
  });
}

/** A PDF string literal, Latin-1 bytes, with ( ) \ escaped and the rest octal. */
function pdfString(text: string): string {
  let out = "(";
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (ch === "(" || ch === ")" || ch === "\\") out += `\\${ch}`;
    else if (c >= 0x20 && c <= 0x7e) out += ch;
    else if (c >= 0xa0 && c <= 0xff) out += `\\${c.toString(8).padStart(3, "0")}`;
    else out += "?";
  }
  return `${out})`;
}

const rgb = ([r, g, b]: Rgb, op: "rg" | "RG") => `${r} ${g} ${b} ${op}`;

function text(font: string, size: number, x: number, y: number, value: string, colour: Rgb, spacing = 0) {
  // Tc (letter spacing) is kept between text blocks, so always set it.
  return `BT /${font} ${size} Tf ${spacing} Tc ${rgb(colour, "rg")} ${x} ${y} Td ${pdfString(value)} Tj ET`;
}

/** Rough width of Times-Bold text, for shrinking long names (average glyph ≈ 0.52 em). */
function fitSize(value: string, max: number, width: number) {
  return Math.max(16, Math.min(max, Math.floor(width / (value.length * 0.52))));
}

export function certificatePdf(input: CertificatePdfInput): Uint8Array {
  const name = isLatin1(input.name) ? input.name : input.fallbackName;
  const nameSize = fitSize(name, 40, W - 2 * MARGIN);
  const standards = `Standards: ${input.standards.join(", ")}`;

  const ops = [
    // Page, border and gold bar.
    `${rgb(IVORY, "rg")} 0 0 ${W} ${H} re f`,
    `${rgb(EMERALD, "RG")} 3 w 24 24 ${W - 48} ${H - 48} re S`,
    `${rgb(GOLD, "RG")} 0.8 w 32 32 ${W - 64} ${H - 64} re S`,
    `${rgb(GOLD, "rg")} ${MARGIN} ${H - 150} 72 4 re f`,
    text("F2", 22, MARGIN, H - 104, "StudyHub", EMERALD),
    text("F2", 11, MARGIN, H - 130, "CERTIFICATE OF COMPLETION", MUTED, 2),
    text("F3", 15, MARGIN, H - 200, "This certifies that", MUTED),
    text("F1", nameSize, MARGIN, H - 200 - nameSize - 14, name, HEADING),
    text("F3", 15, MARGIN, H - 290, "has completed the", MUTED),
    text("F2", 17, MARGIN, H - 314, input.course, HEADING),
    text("F3", 12, MARGIN, H - 340, standards, MUTED),
    text("F3", 11, MARGIN, 150, "Date of completion", MUTED),
    text("F2", 14, MARGIN, 130, formatCertificateDate(input.completedOn), HEADING),
    text("F3", 11, MARGIN + 260, 150, "Certificate ID", MUTED),
    text("F2", 14, MARGIN + 260, 130, input.id, HEADING),
    text("F3", 10, MARGIN, 96, `Check this certificate at ${input.verifyUrl}`, MUTED),
    `${rgb(GOLD, "rg")} ${MARGIN} 78 ${W - 2 * MARGIN} 0.8 re f`,
    text("F2", 11, MARGIN, 60, CERTIFICATE_STATEMENT, EMERALD),
  ];
  const content = ops.join("\n");

  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    `<< /Title ${pdfString(`StudyHub certificate ${input.id}`)} /Producer (StudyHub) >>`,
  ];

  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, "latin1"));
}
