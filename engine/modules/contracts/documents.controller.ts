import { NextResponse } from "next/server";
import { contractDocumentsRepository } from "./documents.repository";
import { contractRepository, ActorContext } from "./contracts.center.repository";
import { CreateTemplateSchema, GenerateFromTemplateSchema } from "@/engine/core/validation/schemas/contract/documents.schema";
import { ContractStorageService } from "./services/storage.service";
import { db } from "@/engine/lib/db/mysql.client";
import { pdf } from "@/engine/core/http/responses";
import { PDFDocument } from "pdf-lib";

const storageService = new ContractStorageService();

async function resolveActor(req: Request): Promise<ActorContext> {
  const auth = await contractRepository.getAuthenticatedContext(req);
  if (!auth.user_company_id) throw new Error("ORGANIZATION_CONTEXT_MISSING");
  const forwardedFor = req.headers.get("x-forwarded-for");
  return {
    userId: auth.userId,
    email: auth.userEmail,
    organizationUuid: auth.user_company_id,
    ipAddress: forwardedFor ? forwardedFor.split(",")[0].trim() : null,
    userAgent: req.headers.get("user-agent") ?? null,
  };
}

export const contractDocumentsController = {
  async listTemplates(req: Request) {
    try {
      const actor = await resolveActor(req);
      const data = await contractDocumentsRepository.listTemplates(actor.organizationUuid);
      return NextResponse.json({ success: true, data });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 401 });
    }
  },

  async createTemplate(req: Request) {
    try {
      const actor = await resolveActor(req);
      const parsed = CreateTemplateSchema.safeParse(await req.json());
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const data = await contractDocumentsRepository.createTemplate(parsed.data, actor);
      return NextResponse.json({ success: true, data }, { status: 201 });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
  },

  async uploadDocument(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const title = (formData.get("title") as string) || file?.name || "Contract Document";

      if (!file) {
        return NextResponse.json({ success: false, error: "File is required" }, { status: 400 });
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const data = await contractDocumentsRepository.ingestUploadedFile({
        contractUuid,
        title,
        fileName: file.name,
        mimeType: file.type,
        buffer,
        actor,
      }); 

      return NextResponse.json({ success: true, data }, { status: 201 });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
  },

  async generateFromTemplate(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const parsed = GenerateFromTemplateSchema.safeParse(await req.json());
      if (!parsed.success) { 
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }
     
        
      const data = await contractDocumentsRepository.generateFromTemplate(
        contractUuid,
        parsed.data,
        actor
      );
      
      return NextResponse.json({ success: true, data }, { status: 201 });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
  },

  async freezeDocument(req: Request, contractUuid: string, documentUuid: string) {
    try {
      const actor = await resolveActor(req);
      const data = await contractDocumentsRepository.freezeForSigning(
        contractUuid,
        documentUuid,
        actor
      );
      return NextResponse.json({ success: true, data });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
  },

  /**
   * Streams the active PDF securely to the frontend PDF.js viewer
   */
  async streamActivePdf(req: Request, documentUuid: string) {
    try {
      const url = new URL(req.url);
      const pageParam = url.searchParams.get('page');

      const actor = await resolveActor(req);
      const rows = await db.query<any[]>(
        `SELECT v.* FROM contract_documents d
         JOIN contract_document_versions v ON v.id = d.active_version_id
         WHERE d.uuid = ? AND d.organization_uuid = ? LIMIT 1`,
        [documentUuid, actor.organizationUuid]
      );
      const version = rows[0];
      if (!version || version.mime_type !== "application/pdf") {
        return NextResponse.json({ success: false, error: "PDF not ready" }, { status: 404 });
      }

      const buffer = await storageService.getFileBuffer(
        version.storage_driver,
        version.storage_path
      ); 

      let outputBuffer = buffer;

      if (pageParam) {
        const pageNum = Math.max(1, parseInt(pageParam, 10));
        const srcDoc = await PDFDocument.load(buffer);
        const totalPages = srcDoc.getPageCount();
        const safeIndex = Math.min(pageNum - 1, totalPages - 1);

        const singlePageDoc = await PDFDocument.create();
        const [copiedPage] = await singlePageDoc.copyPages(srcDoc, [safeIndex]);
        singlePageDoc.addPage(copiedPage);

        const singleBytes = await singlePageDoc.save();
        outputBuffer = Buffer.from(singleBytes);
      }

      
      const cleanName = version.original_filename.replace(/\.pdf$/i, "");
      return pdf(new Uint8Array(outputBuffer), `${cleanName}${pageParam ? `_p${pageParam}` : ""}`, version.sha256_hash);
      //return pdf(new Uint8Array(outputBuffer), cleanName, version.sha256_hash);
      
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 401 });
    }
  },
  async getTemplate(req: Request, templateUuid: string) {
  try {
    const actor = await resolveActor(req);
    const data = await contractDocumentsRepository.getTemplateWithFields(
      templateUuid,
      actor.organizationUuid
    );
    if (!data) {
      return NextResponse.json({ success: false, error: "Template not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 401 });
  }
},













};