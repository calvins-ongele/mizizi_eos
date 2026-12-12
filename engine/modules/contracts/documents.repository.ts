import { uuid as uuidv4 } from "@/engine/utils/crypto";
import { PDFDocument } from "pdf-lib";
import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client";
import { ContractStorageService } from "./services/storage.service";
import { eventLedgerService } from "./services/event-ledger.service";
import { ActorContext } from "./contracts.center.repository";
import { CreateTemplateInput, GenerateFromTemplateInput } from "@/engine/core/validation/contract/schemas/documents.schema"
import { getContractDocumentQueue } from "@/engine/workers/document-conversion.worker";
import { processDocumentJob } from "./services/document-processor.service";

const storageService = new ContractStorageService();

class ContractDocumentsRepository extends BaseModel<any> {
  protected table = "contract_documents";

  /**
   * 1. Create a reusable contract template with dynamic variables
   */
  public async createTemplate(input: CreateTemplateInput, actor: ActorContext) {
    return db.transaction(async (tx) => {
      const uuid = uuidv4();
      const inserted = await tx.insert("contract_templates", {
        uuid,
        organization_uuid: actor.organizationUuid,
        name: input.name,
        contract_type: input.contractType,
        description: input.description ?? null,
        html_body: input.htmlBody,
        css_styles: input.cssStyles ?? null,
        is_active: 1,
        created_by: actor.userId,
      });

      for (const field of input.fields) {
        await tx.insert("contract_template_fields", {
          template_id: inserted.id,
          field_key: field.fieldKey,
          label: field.label,
          field_type: field.fieldType,
          is_required: field.isRequired ? 1 : 0,
          default_value: field.defaultValue ?? null,
          options: field.options ? JSON.stringify(field.options) : null,
          sort_order: field.sortOrder,
        });
      }

      return { id: inserted.id, uuid };
    });
  }

  public async listTemplates(organizationUuid: string) {
    const templates = await db.query<any[]>(
      `SELECT id, uuid, name, contract_type, description, is_active, created_at
       FROM contract_templates
       WHERE organization_uuid = ? AND is_active = 1
       ORDER BY created_at DESC`,
      [organizationUuid]
    );
    return templates;
  }

  public async getTemplateWithFields(templateUuid: string, organizationUuid: string) {
    const rows = await db.query<any[]>(
      `SELECT * FROM contract_templates WHERE uuid = ? AND organization_uuid = ? LIMIT 1`,
      [templateUuid, organizationUuid]
    );
    const template = rows[0];
    if (!template) return null;

    const fields = await db.query<any[]>(
      `SELECT * FROM contract_template_fields WHERE template_id = ? ORDER BY sort_order ASC, id ASC`,
      [template.id]
    );
    return { ...template, fields };
  }

  /**
   * 2. Ingest an uploaded PDF or DOCX file
   */
  public async ingestUploadedFile(params: {
    contractUuid: string;
    title: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    actor: ActorContext;
  }) {
    const isPdf = params.mimeType === "application/pdf" || params.fileName.toLowerCase().endsWith(".pdf");
    const isDocx =
      params.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      params.fileName.toLowerCase().endsWith(".docx");

    if (!isPdf && !isDocx) {
      throw new Error("UNSUPPORTED_FILE_TYPE: Only PDF and DOCX are allowed.");
    }

    // Verify contract ownership & editable status
    const contracts = await db.query<any[]>(
      `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? LIMIT 1`,
      [params.contractUuid, params.actor.organizationUuid]
    );
    const contract = contracts[0];
    if (!contract) throw new Error("CONTRACT_NOT_FOUND");
    if (!["draft", "revision_requested"].includes(contract.execution_status)) {
      throw new Error("CONTRACT_NOT_EDITABLE");
    }

    // Store original file as immutable 'source'
    const storedSource = await storageService.putImmutableFile({
      organizationUuid: params.actor.organizationUuid,
      contractUuid: params.contractUuid,
      stage: "source",
      fileName: params.fileName,
      buffer: params.buffer,
      mimeType: params.mimeType,
    });

    let pdfPageCount: number | null = null;
    let storedWorking: typeof storedSource | null = null;

    if (isPdf) {
      const pdfDoc = await PDFDocument.load(params.buffer, { ignoreEncryption: true });
      pdfPageCount = pdfDoc.getPageCount();

      // Clone PDF as 'working' v1
      storedWorking = await storageService.putImmutableFile({
        organizationUuid: params.actor.organizationUuid,
        contractUuid: params.contractUuid,
        stage: "working",
        fileName: params.fileName,
        buffer: params.buffer,
        mimeType: "application/pdf",
      });
    }

    const txResult = await db.transaction(async (tx) => {
      const docUuid = uuidv4();
      const doc = await tx.insert("contract_documents", {
        uuid: docUuid,
        contract_id: contract.id,
        organization_uuid: params.actor.organizationUuid,
        title: params.title,
        source_type: isPdf ? "upload_pdf" : "upload_docx",
        template_id: null,
        active_version_id: null,
        created_by: params.actor.userId,
      });

      const sourceVersion = await tx.insert("contract_document_versions", {
        uuid: uuidv4(),
        document_id: doc.id,
        contract_id: contract.id,
        organization_uuid: params.actor.organizationUuid,
        version_number: 1,
        document_stage: "source",
        storage_driver: storedSource.driver,
        storage_path: storedSource.storagePath,
        original_filename: params.fileName,
        mime_type: params.mimeType,
        file_size_bytes: storedSource.sizeBytes,
        page_count: pdfPageCount,
        sha256_hash: storedSource.sha256Hash,
        is_locked: 1, // Source files are permanently locked
        created_by: params.actor.userId,
      });

      let workingVersionId: number | null = null;

      if (isPdf && storedWorking) {
        const workingVersion = await tx.insert("contract_document_versions", {
          uuid: uuidv4(),
          document_id: doc.id,
          contract_id: contract.id,
          organization_uuid: params.actor.organizationUuid,
          version_number: 1,
          document_stage: "working",
          storage_driver: storedWorking.driver,
          storage_path: storedWorking.storagePath,
          original_filename: params.fileName,
          mime_type: "application/pdf",
          file_size_bytes: storedWorking.sizeBytes,
          page_count: pdfPageCount,
          sha256_hash: storedWorking.sha256Hash,
          is_locked: 0,
          created_by: params.actor.userId,
        });
        workingVersionId = workingVersion.id;

        await tx.update("contract_documents", { active_version_id: workingVersionId }, "id = ?", [
          doc.id,
        ]);
      }

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid: params.actor.organizationUuid,
        actorType: "system_user",
        actorId: String(params.actor.userId),
        actorLabel: params.actor.email,
        eventType: "DOCUMENT_UPLOADED",
        documentVersionId: workingVersionId ?? sourceVersion.id,
        ipAddress: params.actor.ipAddress,
        userAgent: params.actor.userAgent,
        metadata: {
          document_uuid: docUuid,
          source_type: isPdf ? "upload_pdf" : "upload_docx",
          original_filename: params.fileName,
          source_sha256: storedSource.sha256Hash,
        },
      });

      return {
        documentId: doc.id,
        documentUuid: docUuid,
        sourceVersionId: sourceVersion.id,
        processingStatus: isPdf ? "ready" : "converting_docx",
      };
    });

    const jobPayload:DocProcessingJobData = {
        jobType: "CONVERT_DOCX_TO_PDF",
        organizationUuid: params.actor.organizationUuid,
        contractId: contract.id,
        contractUuid: params.contractUuid,
        documentId: txResult.documentId,
        versionNumber: 1,
        sourceVersionId: txResult.sourceVersionId,
        sourceStorageDriver: storedSource.driver,
        sourceStoragePath: storedSource.storagePath,
        baseFilename: params.fileName,
      }; 

    // Enqueue background DOCX -> PDF conversion
    if (isDocx) {
      const useQueue = process.env.ENABLE_BULLMQ_WORKER === "true";
      if (useQueue === true) {
        await getContractDocumentQueue().add("doc-job", jobPayload);
      } else {
        // Runs immediately in-process (ideal for local dev or single-server VPS without Redis worker)
        await processDocumentJob(jobPayload);
      }
      //await contractDocumentQueue.add("convert-docx", jobPayload);
    }
await processDocumentJob(jobPayload);
    return txResult;
  }

  /**
   * 3. Generate a contract document from a reusable template
   */
  public async generateFromTemplate(
    contractUuid: string,
    input: GenerateFromTemplateInput,
    actor: ActorContext
  ) {
    
    const contracts = await db.query<any[]>(
      `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? LIMIT 1`,
      [contractUuid, actor.organizationUuid]
    );
   
    const contract = contracts[0];
    if (!contract) throw new Error("CONTRACT_NOT_FOUND");
    if (!["draft", "revision_requested"].includes(contract.execution_status)) {
      throw new Error("CONTRACT_NOT_EDITABLE");
    }

    const template = await this.getTemplateWithFields(input.templateUuid, actor.organizationUuid);
    if (!template) throw new Error("TEMPLATE_NOT_FOUND");

    // Validate required template fields
    for (const field of template.fields) {
      if (field.is_required && (input.variables[field.field_key] === undefined || input.variables[field.field_key] === "")) {
        throw new Error(`MISSING_TEMPLATE_VARIABLE: ${field.field_key}`);
      }
    }

    // Store JSON snapshot of template + variables as the immutable 'source'
    const snapshotBuffer = Buffer.from(
      JSON.stringify({ templateUuid: template.uuid, variables: input.variables }, null, 2),
      "utf-8"
    );
    const storedSource = await storageService.putImmutableFile({
      organizationUuid: actor.organizationUuid,
      contractUuid,
      stage: "source",
      fileName: `${input.documentTitle}.json`,
      buffer: snapshotBuffer,
      mimeType: "application/json",
    });

    const txResult = await db.transaction(async (tx) => {
      const docUuid = uuidv4();
      const doc = await tx.insert("contract_documents", {
        uuid: docUuid,
        contract_id: contract.id,
        organization_uuid: actor.organizationUuid,
        title: input.documentTitle,
        source_type: "template",
        template_id: template.id,
        active_version_id: null,
        created_by: actor.userId,
      });

      const sourceVersion = await tx.insert("contract_document_versions", {
        uuid: uuidv4(),
        document_id: doc.id,
        contract_id: contract.id,
        organization_uuid: actor.organizationUuid,
        version_number: 1,
        document_stage: "source",
        storage_driver: storedSource.driver,
        storage_path: storedSource.storagePath,
        original_filename: `${input.documentTitle}.json`,
        mime_type: "application/json",
        file_size_bytes: storedSource.sizeBytes,
        page_count: null,
        sha256_hash: storedSource.sha256Hash,
        is_locked: 1,
        created_by: actor.userId,
      });

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid: actor.organizationUuid,
        actorType: "system_user",
        actorId: String(actor.userId),
        actorLabel: actor.email,
        eventType: "DOCUMENT_GENERATED_FROM_TEMPLATE",
        documentVersionId: sourceVersion.id,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          document_uuid: docUuid,
          template_uuid: template.uuid,
          template_name: template.name,
        },
      });

      return { documentId: doc.id, documentUuid: docUuid, sourceVersionId: sourceVersion.id };
    });

    const jobPayload:DocProcessingJobData = {
      jobType: "RENDER_TEMPLATE_TO_PDF",
      organizationUuid: actor.organizationUuid,
      contractId: contract.id,
      contractUuid,
      documentId: txResult.documentId,
      versionNumber: 1,
      sourceVersionId: txResult.sourceVersionId,
      sourceStorageDriver: storedSource.driver,
      sourceStoragePath: storedSource.storagePath,
      baseFilename: `${input.documentTitle}.pdf`,
      templatePayload: {
        htmlBody: template.html_body,
        cssStyles: template.css_styles,
        variables: input.variables,
      },
    };
     

    const useQueue = process.env.ENABLE_BULLMQ_WORKER === "true";
      if (useQueue === true) {
        await getContractDocumentQueue().add("render-template", jobPayload); 
       
      } else {
        // Runs immediately in-process (ideal for local dev or single-server VPS without Redis worker)
        await processDocumentJob(jobPayload);
      }

    //await contractDocumentQueue.add("render-template", jobPayload);

    return { ...txResult, processingStatus: "rendering_template" };
  }

  /**
   * 4. Freeze the active 'working' PDF into an immutable 'signing' version
   */
  public async freezeForSigning(contractUuid: string, documentUuid: string, actor: ActorContext) {
    const docs = await db.query<any[]>(
      `SELECT d.id AS document_id, d.contract_id, v.*
       FROM contract_documents d
       JOIN contract_document_versions v ON v.id = d.active_version_id
       WHERE d.uuid = ? AND d.organization_uuid = ? LIMIT 1`,
      [documentUuid, actor.organizationUuid]
    );
    const activeDoc = docs[0];
    if (!activeDoc) throw new Error("ACTIVE_WORKING_DOCUMENT_NOT_FOUND");
    if (activeDoc.document_stage !== "working") {
      throw new Error("ONLY_WORKING_DOCUMENT_CAN_BE_FROZEN");
    }

    // Copy working PDF into immutable 'signing' stage
    const pdfBuffer = await storageService.getFileBuffer(
      activeDoc.storage_driver,
      activeDoc.storage_path
    );
    const storedSigning = await storageService.putImmutableFile({
      organizationUuid: actor.organizationUuid,
      contractUuid,
      stage: "signing",
      fileName: activeDoc.original_filename,
      buffer: pdfBuffer,
      mimeType: "application/pdf",
    });

    return db.transaction(async (tx) => {
      // Lock the working version
      await tx.update(
        "contract_document_versions",
        { is_locked: 1 },
        "id = ?",
        [activeDoc.id]
      );

      const signingVersionUuid = uuidv4();
      const signingVersion = await tx.insert("contract_document_versions", {
        uuid: signingVersionUuid,
        document_id: activeDoc.document_id,
        contract_id: activeDoc.contract_id, 
        organization_uuid: actor.organizationUuid,
        version_number: activeDoc.version_number,
        document_stage: "signing",
        storage_driver: storedSigning.driver,
        storage_path: storedSigning.storagePath,
        original_filename: activeDoc.original_filename,
        mime_type: "application/pdf",
        file_size_bytes: storedSigning.sizeBytes,
        page_count: activeDoc.page_count,
        sha256_hash: storedSigning.sha256Hash,
        is_locked: 1, // Immediately locked against any modification
        created_by: actor.userId,
      });

      await tx.update(
        "contract_documents",
        { active_version_id: signingVersion.id },
        "id = ?",
        [activeDoc.document_id]
      );

      await tx.update(
        "contracts",
        { execution_status: "ready" },
        "id = ?",
        [activeDoc.contract_id]
      );

      await eventLedgerService.appendEvent(tx, {
        contractId: activeDoc.contract_id,
        organizationUuid: actor.organizationUuid,
        actorType: "system_user",
        actorId: String(actor.userId),
        actorLabel: actor.email,
        eventType: "DOCUMENT_FROZEN_FOR_SIGNING",
        documentVersionId: signingVersion.id,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          signing_version_uuid: signingVersionUuid,
          sha256_hash: storedSigning.sha256Hash,
          page_count: activeDoc.page_count,
        },
      });

      return {
        signingVersionId: signingVersion.id,
        signingVersionUuid,
        sha256Hash: storedSigning.sha256Hash,
        pageCount: activeDoc.page_count,
      };
    });
  }
}

export const contractDocumentsRepository = new ContractDocumentsRepository();