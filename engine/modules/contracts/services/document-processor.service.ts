import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import Handlebars from "handlebars";
import { PDFDocument } from "pdf-lib";
import { uuid as uuidv4 } from "@/engine/utils/crypto";
import { db } from "@/engine/lib/db/mysql.client";
import { ContractStorageService } from "./storage.service";
import { eventLedgerService } from "./event-ledger.service";

const execFileAsync = promisify(execFile);
const storageService = new ContractStorageService();
import fsSync from "fs";

function resolveSofficeBinary(): string {
  if (process.env.LIBREOFFICE_PATH) {
    return process.env.LIBREOFFICE_PATH;
  }

  if (process.platform === "win32") {
    const standardPaths = [
      "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
      "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
    ];
    for (const p of standardPaths) {
      if (fsSync.existsSync(p)) return p;
    }
  }

  return "soffice";
}

export interface DocProcessingPayload {
  jobType: "CONVERT_DOCX_TO_PDF" | "RENDER_TEMPLATE_TO_PDF";
  organizationUuid: string;
  contractId: number;
  contractUuid: string;
  documentId: number;
  versionNumber: number;
  sourceVersionId: number;
  sourceStorageDriver: "local" | "s3";
  sourceStoragePath: string;
  baseFilename: string;
  templatePayload?: {
    htmlBody: string;
    cssStyles?: string | null;
    variables: Record<string, unknown>;
  };
}

async function getPdfPageCount(pdfBuffer: Buffer): Promise<number> {
  const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  return pdfDoc.getPageCount();
}

async function convertDocxBufferToPdf(docxBuffer: Buffer, filename: string): Promise<Buffer> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctr-docx-"));
  const inputPath = path.join(tmpDir, filename);
  try {
    await fs.writeFile(inputPath, docxBuffer);
    await execFileAsync(resolveSofficeBinary(), [
      "--headless",
      "--norestore",
      "--convert-to",
      "pdf",
      "--outdir",
      tmpDir,
      inputPath,
    ]);
    const pdfFilename = filename.replace(/\.docx$/i, ".pdf");
    return await fs.readFile(path.join(tmpDir, pdfFilename));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

async function renderHtmlTemplateToPdf(
  htmlBody: string,
  cssStyles: string | null | undefined,
  variables: Record<string, unknown>
): Promise<Buffer> {
  const compiled = Handlebars.compile(htmlBody, { strict: false });
  const renderedFragment = compiled(variables);

  const fullHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { margin: 20mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.5; color: #111827; }
  ${cssStyles || ""}
</style>
</head>
<body>${renderedFragment}</body>
</html>`;

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctr-html-"));
  const htmlPath = path.join(tmpDir, "document.html");
  try {
    await fs.writeFile(htmlPath, fullHtml, "utf-8");
    await execFileAsync(resolveSofficeBinary(), [
      "--headless",
      "--norestore",
      "--convert-to",
      "pdf:writer_web_pdf_Export",
      "--outdir",
      tmpDir,
      htmlPath,
    ]);
    return await fs.readFile(path.join(tmpDir, "document.pdf"));
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

export async function processDocumentJob(data: DocProcessingPayload) {
  let pdfBuffer: Buffer;

  if (data.jobType === "CONVERT_DOCX_TO_PDF") {
    const docxBuffer = await storageService.getFileBuffer(
      data.sourceStorageDriver,
      data.sourceStoragePath
    );
    pdfBuffer = await convertDocxBufferToPdf(docxBuffer, data.baseFilename);
  } else if (data.jobType === "RENDER_TEMPLATE_TO_PDF" && data.templatePayload) {
     
    pdfBuffer = await renderHtmlTemplateToPdf(
      data.templatePayload.htmlBody,
      data.templatePayload.cssStyles,
      data.templatePayload.variables
    );
    
  } else {
    throw new Error(`Unsupported jobType: ${data.jobType}`);
  }

  const pageCount = await getPdfPageCount(pdfBuffer);
  const pdfFilename = data.baseFilename.replace(/\.(docx|json|html)$/i, "") + ".pdf";

  const stored = await storageService.putImmutableFile({
    organizationUuid: data.organizationUuid,
    contractUuid: data.contractUuid,
    stage: "working",
    fileName: pdfFilename,
    buffer: pdfBuffer,
    mimeType: "application/pdf",
  });

  await db.transaction(async (tx) => {
    const workingVersionUuid = uuidv4();
    const insertedVersion = await tx.insert("contract_document_versions", {
      uuid: workingVersionUuid,
      document_id: data.documentId,
      contract_id: data.contractId,
      organization_uuid: data.organizationUuid,
      version_number: data.versionNumber,
      document_stage: "working",
      storage_driver: stored.driver,
      storage_path: stored.storagePath,
      original_filename: pdfFilename,
      mime_type: "application/pdf",
      file_size_bytes: stored.sizeBytes,
      page_count: pageCount,
      sha256_hash: stored.sha256Hash,
      is_locked: 0,
      created_by: null,
    });

    await tx.update(
      "contract_documents",
      { active_version_id: insertedVersion.id },
      "id = ?",
      [data.documentId]
    );

    await eventLedgerService.appendEvent(tx, {
      contractId: data.contractId,
      organizationUuid: data.organizationUuid,
      actorType: "system_user",
      actorId: "document-conversion-processor",
      actorLabel: "Document Processing Service",
      eventType: "WORKING_PDF_GENERATED",
      documentVersionId: insertedVersion.id,
      metadata: {
        job_type: data.jobType,
        source_version_id: data.sourceVersionId,
        sha256_hash: stored.sha256Hash,
        page_count: pageCount,
      },
    });
  });

  return { workingVersionHash: stored.sha256Hash, pageCount };
}