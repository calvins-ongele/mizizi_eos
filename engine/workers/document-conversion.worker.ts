import { Queue, Worker, Job } from "bullmq";
import IORedis from "ioredis";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import Handlebars from "handlebars";
import { PDFDocument } from "pdf-lib";
import { uuid as uuidv4 } from "@/engine/utils/crypto";
import { db } from "@/engine/lib/db/mysql.client";
import { ContractStorageService } from "@/engine/modules/contracts/services/storage.service";
import { eventLedgerService } from "@/engine/modules/contracts/services/event-ledger.service";
import { processDocumentJob } from "../modules/contracts/services/document-processor.service";
let _redisConnection: IORedis | null = null;
let _contractDocumentQueue: Queue<DocProcessingJobData> | null = null;

const execFileAsync = promisify(execFile);
const storageService = new ContractStorageService();
export const CONTRACT_DOC_QUEUE = "contract-document-processing";

declare global {
  // Prevent duplicate BullMQ workers across Next.js HMR reloads
  var __contractDocWorker: Worker<DocProcessingJobData> | undefined;
}

function getRedisConnection(): IORedis {
  if (!_redisConnection) {
    _redisConnection = new IORedis(process.env.REDIS_URL || "redis://127.0.0.1:6379", {
      maxRetriesPerRequest: null,
    });
  }
  return _redisConnection;
}
 
export function getContractDocumentQueue(): Queue<DocProcessingJobData> {
  if (!_contractDocumentQueue) {
    _contractDocumentQueue = new Queue<DocProcessingJobData>(CONTRACT_DOC_QUEUE, {
      connection: getRedisConnection(),
    });
  }
  return _contractDocumentQueue;
}

 

/**
 * Helper to count PDF pages reliably via pdf-lib
 */
async function getPdfPageCount(pdfBuffer: Buffer): Promise<number> {
  const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  return pdfDoc.getPageCount();
}

/**
 * Converts a DOCX buffer to PDF using headless LibreOffice
 */
async function convertDocxBufferToPdf(docxBuffer: Buffer, filename: string): Promise<Buffer> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctr-docx-"));
  const inputPath = path.join(tmpDir, filename);
  try {
    await fs.writeFile(inputPath, docxBuffer);
    await execFileAsync("soffice", [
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

/**
 * Compiles Handlebars HTML and converts to PDF via LibreOffice HTML-to-PDF filter
 * (Zero Chromium/Puppeteer RAM overhead on your server)
 */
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
  body { font-family: 'Liberation Sans', Arial, sans-serif; font-size: 11pt; line-height: 1.5; color: #111827; }
  ${cssStyles || ""}
</style>
</head>
<body>${renderedFragment}</body>
</html>`;

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ctr-html-"));
  const htmlPath = path.join(tmpDir, "document.html");
  try {
    await fs.writeFile(htmlPath, fullHtml, "utf-8");
    await execFileAsync("soffice", [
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


export async function startContractDocumentWorker() {
  if (global.__contractDocWorker) {
    return global.__contractDocWorker;
  }

  const connection = getRedisConnection();

  const worker = new Worker<DocProcessingJobData>(
    CONTRACT_DOC_QUEUE,
    async (job: Job<DocProcessingJobData>) => {
      console.log(`[ContractDocWorker] Processing job #${job.id} (${job.data.jobType})`);
      return await processDocumentJob(job.data);
    },
    {
      connection, // <-- REQUIRED: Must pass the IORedis instance with maxRetriesPerRequest: null
      concurrency: 2,
    }
  );

  worker.on("completed", (job) => {
    console.log(`[ContractDocWorker] Completed job #${job.id}`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[ContractDocWorker] Failed job #${job?.id}:`, err);
  });

  worker.on("error", (err) => {
    console.error("[ContractDocWorker] Worker error:", err);
  });

  global.__contractDocWorker = worker;
  console.log("[ContractDocWorker] Listening on queue:", CONTRACT_DOC_QUEUE);
  return worker;
}

export async function startContractDocumentWorkerx() {
   const js = await getContractDocumentQueue().getWaiting();
    console.log(js); //there's data
    console.log("QUEU".repeat(20));

  const worker = new Worker<DocProcessingJobData>( CONTRACT_DOC_QUEUE,
    async (job: Job<DocProcessingJobData>) => {
      const data = job.data;
      let pdfBuffer: Buffer;
        console.log(job);
          console.log("XRPw".repeat(20)); //does not reach here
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
          actorId: "document-conversion-worker",
          actorLabel: "Document Processing Worker",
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
    },
    { connection: getRedisConnection(), concurrency: 3 }
  ); 

  return worker;
}