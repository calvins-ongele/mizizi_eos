import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface ExecutedFieldRender {
  fieldType: "signature" | "initials" | "date_signed" | "text" | "checkbox";
  pageNumber: number;
  xNorm: number;
  yNorm: number;
  widthNorm: number;
  heightNorm: number;
  fieldValue: string | null;
  participantName: string;
  signingMethod?: "typed" | "drawn" | "certificate";
  signaturePayload?: string;
  signedAtUtc?: string;
}

export interface CertificateParticipantSummary {
  fullName: string;
  designation: string | null;
  email: string;
  roles: string[];
  signingMethod: string;
  assuranceLevel: number;
  signedAtUtc: string;
  ipAddress: string | null;
  signatureUuid: string;
}

export interface ExecutionCertificateData {
  contractTitle: string;
  referenceNumber: string;
  contractUuid: string;
  sourceDocumentSha256: string;
  finalLedgerEventHash: string;
  totalLedgerEvents: number;
  completedAtUtc: string;
  participants: CertificateParticipantSummary[];
}

export class PdfExecutionService {
  /**
   * Burns all captured signatures and fields onto the frozen signing PDF
   * and appends a tamper-evident Certificate of Execution page.
   */
  async flattenAndAppendCertificate(
    frozenPdfBuffer: Buffer,
    fields: ExecutedFieldRender[],
    certificateData: ExecutionCertificateData
  ): Promise<{ executedPdfBuffer: Buffer; totalPages: number }> {
    const pdfDoc = await PDFDocument.load(frozenPdfBuffer);
    const pages = pdfDoc.getPages();

    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanBoldItalic);
    const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

    // 1. Burn each placed field onto its target page
    for (const field of fields) {
      const pageIndex = field.pageNumber - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;

      const page = pages[pageIndex];
      const { width: pageW, height: pageH } = page.getSize();

      // Convert top-left normalized coordinates to PDF bottom-left point coordinates
      const boxW = Number(field.widthNorm) * pageW;
      const boxH = Number(field.heightNorm) * pageH;
      const boxX = Number(field.xNorm) * pageW;
      const boxY = pageH - (Number(field.yNorm) + Number(field.heightNorm)) * pageH;

      if (field.fieldType === "signature" || field.fieldType === "initials") {
        // Subtle verification border & audit micro-caption
        page.drawRectangle({
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          borderColor: rgb(0.75, 0.8, 0.88),
          borderWidth: 0.6,
        });

        if (
          field.signingMethod === "drawn" &&
          field.signaturePayload &&
          field.signaturePayload.startsWith("data:image/png;base64,")
        ) {
          const base64Data = field.signaturePayload.replace(/^data:image\/png;base64,/, "");
          const pngBytes = Buffer.from(base64Data, "base64");
          const pngImage = await pdfDoc.embedPng(pngBytes);

          // Scale image proportionally inside box with padding
          const pad = 4;
          const availW = Math.max(10, boxW - pad * 2);
          const availH = Math.max(10, boxH - 12);
          const scale = Math.min(availW / pngImage.width, availH / pngImage.height);

          const drawW = pngImage.width * scale;
          const drawH = pngImage.height * scale;

          page.drawImage(pngImage, {
            x: boxX + (boxW - drawW) / 2,
            y: boxY + 10 + (availH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        } else {
          // Typed electronic signature
          const sigText = field.signaturePayload || field.participantName;
          const fontSize = Math.min(18, Math.max(10, boxH * 0.42));
          page.drawText(sigText, {
            x: boxX + 6,
            y: boxY + boxH * 0.36,
            size: fontSize,
            font: fontItalic,
            color: rgb(0.06, 0.14, 0.36),
          });
        }

        // Bottom micro-stamp with timestamp
        if (field.signedAtUtc) {
          page.drawText(`e-Signed ${field.signedAtUtc.slice(0, 19)}Z`, {
            x: boxX + 4,
            y: boxY + 2.5,
            size: 6,
            font: fontMono,
            color: rgb(0.35, 0.4, 0.48),
          });
        }
      } else if (field.fieldType === "date_signed") {
        const dateStr = field.fieldValue || (field.signedAtUtc ? field.signedAtUtc.slice(0, 10) : "");
        page.drawText(dateStr, {
          x: boxX + 4,
          y: boxY + boxH * 0.3,
          size: 10,
          font: fontRegular,
          color: rgb(0.07, 0.09, 0.15),
        });
      } else if (field.fieldType === "checkbox") {
        const isChecked = field.fieldValue === "true" || field.fieldValue === "1";
        page.drawRectangle({
          x: boxX + 2,
          y: boxY + 2,
          width: Math.min(boxW, boxH) - 4,
          height: Math.min(boxW, boxH) - 4,
          borderColor: rgb(0.1, 0.1, 0.1),
          borderWidth: 1,
        });
        if (isChecked) {
          page.drawText("X", {
            x: boxX + 5,
            y: boxY + 4,
            size: 10,
            font: fontBold,
            color: rgb(0.07, 0.09, 0.15),
          });
        }
      } else if (field.fieldType === "text" && field.fieldValue) {
        page.drawText(field.fieldValue, {
          x: boxX + 4,
          y: boxY + boxH * 0.3,
          size: 10,
          font: fontRegular,
          color: rgb(0.07, 0.09, 0.15),
        });
      }
    }

    // 2. Append Certificate of Execution Page (A4)
    const certPage = pdfDoc.addPage([595.28, 841.89]);
    const { width: cW, height: cH } = certPage.getSize();
    const margin = 44;
    let y = cH - 52;

    // Header Banner
    certPage.drawRectangle({
      x: margin,
      y: y - 42,
      width: cW - margin * 2,
      height: 54,
      color: rgb(0.07, 0.09, 0.15),
    });

    certPage.drawText("CERTIFICATE OF ELECTRONIC EXECUTION", {
      x: margin + 16,
      y: y - 14,
      size: 13,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    certPage.drawText(`Reference: ${certificateData.referenceNumber}  |  Completed: ${certificateData.completedAtUtc} UTC`, {
      x: margin + 16,
      y: y - 30,
      size: 8.5,
      font: fontMono,
      color: rgb(0.8, 0.85, 0.92),
    });

    y -= 68;

    // Document Integrity Section
    certPage.drawText("1. DOCUMENT & CRYPTOGRAPHIC INTEGRITY", {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.07, 0.09, 0.15),
    });
    y -= 18;

    const metaLines = [
      `Contract Title:      ${certificateData.contractTitle}`,
      `Contract UUID:       ${certificateData.contractUuid}`,
      `Frozen Source Hash:  ${certificateData.sourceDocumentSha256}`,
      `Audit Chain Tip:     ${certificateData.finalLedgerEventHash} (${certificateData.totalLedgerEvents} events)`,
    ];

    for (const line of metaLines) {
      certPage.drawText(line, {
        x: margin,
        y,
        size: 8.5,
        font: fontMono,
        color: rgb(0.2, 0.24, 0.3),
      });
      y -= 14;
    }

    y -= 14;
    certPage.drawText("2. VERIFIED SIGNATORIES & EXECUTION EVIDENCE", {
      x: margin,
      y,
      size: 10,
      font: fontBold,
      color: rgb(0.07, 0.09, 0.15),
    });
    y -= 18;

    for (const p of certificateData.participants) {
      // Draw signatory card box
      certPage.drawRectangle({
        x: margin,
        y: y - 62,
        width: cW - margin * 2,
        height: 70,
        borderColor: rgb(0.82, 0.85, 0.9),
        borderWidth: 0.8,
        color: rgb(0.98, 0.99, 1),
      });

      certPage.drawText(
        `${p.fullName}${p.designation ? ` (${p.designation})` : ""}  —  ${p.email}`,
        {
          x: margin + 10,
          y: y - 10,
          size: 9.5,
          font: fontBold,
          color: rgb(0.07, 0.09, 0.15),
        }
      );

      certPage.drawText(
        `Roles: ${p.roles.join(", ")}  |  Method: ${p.signingMethod.toUpperCase()}  |  Assurance Level: L${p.assuranceLevel}`,
        {
          x: margin + 10,
          y: y - 25,
          size: 8,
          font: fontRegular,
          color: rgb(0.25, 0.3, 0.38),
        }
      );

      certPage.drawText(
        `Signed At: ${p.signedAtUtc} UTC  |  IP Address: ${p.ipAddress || "Unavailable"}`,
        {
          x: margin + 10,
          y: y - 39,
          size: 8,
          font: fontMono,
          color: rgb(0.25, 0.3, 0.38),
        }
      );

      certPage.drawText(`Signature Evidence ID: ${p.signatureUuid}`, {
        x: margin + 10,
        y: y - 53,
        size: 7.5,
        font: fontMono,
        color: rgb(0.4, 0.45, 0.52),
      });

      y -= 82;
    }

    // Footer Legal Notice
    certPage.drawText(
      "This certificate confirms that all parties electronically executed the above document with intact SHA-256 hash chaining.",
      {
        x: margin,
        y: 36,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.45, 0.5, 0.58),
      }
    );

    const savedBytes = await pdfDoc.save();
    return {
      executedPdfBuffer: Buffer.from(savedBytes),
      totalPages: pdfDoc.getPageCount(),
    };
  }
}

export const pdfExecutionService = new PdfExecutionService();