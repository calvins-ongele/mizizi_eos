import { NextRequest } from "next/server";
import { ok, created, pdf, fail } from "@/engine/core/http/responses";
import { contractSigningRepository } from "./signing.repository";
import { ContractStorageService } from "./services/storage.service";
import { db } from "@/engine/lib/db/mysql.client";
import {
  SaveContractFieldsBatchSchema,
  DispatchContractSchema,
  VerifySigningOtpSchema,
  SubmitSignatureSchema,
  VoidContractSchema,
  DeclineContractSchema,
  UpdateAssuranceSchema,
} from "@/engine/core/validation/schemas/contract/signing.schema";
import { contractMailerService } from "./services/contract-mailer.service";

const storageService = new ContractStorageService();

function extractClientMeta(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0].trim() : req.headers.get("x-real-ip") || undefined;
  const userAgent = req.headers.get("user-agent") || undefined;
  return { ipAddress, userAgent };
}

export class ContractSigningController {
  /**
   * GET /api/contracts/[uuid]/fields
   */
  async listFields(req: NextRequest, contractUuid: string) {
    try {
      const ctx = await contractSigningRepository.getAuthenticatedContext(req);
      const fields = await contractSigningRepository.listContractFields(
        contractUuid,
        ctx.user_company_id
      );
      return ok(fields);
    } catch (err: any) {
      return fail(err.message || "Failed to load placed fields");
    }
  }

  /**
   * POST /api/contracts/[uuid]/fields
   */
  async saveFields(req: NextRequest, contractUuid: string) {
    try {
      const ctx = await contractSigningRepository.getAuthenticatedContext(req);
      const body = await req.json();
      const parsed = SaveContractFieldsBatchSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e) => e.message).join("; "));
      }

      const meta = extractClientMeta(req);
      const result = await contractSigningRepository.saveDocumentFields(
        contractUuid,
        ctx.organizationUuid,
        {
          userId: String(ctx.userId),
          userLabel: ctx.userEmail || ctx.userId.toString(),
          ...meta,
        },
        parsed.data
      );

      return created(result);
    } catch (err: any) {
      return fail(err.message || "Failed to save signature fields");
    }
  }

  /**
   * POST /api/contracts/[uuid]/dispatch
   */
  async dispatch(req: NextRequest, contractUuid: string) {
    try {
      const ctx = await contractSigningRepository.getAuthenticatedContext(req);
      const body = await req.json().catch(() => ({}));
      const parsed = DispatchContractSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e) => e.message).join("; "));
      }

      const origin = process.env.NEXT_PUBLIC_APP_URL || `${req.nextUrl.protocol}//${req.nextUrl.host}`;

      const meta = extractClientMeta(req);
      const result = await contractSigningRepository.dispatchForSigning(
        contractUuid,
        ctx.organizationUuid,
        {
          userId: ctx.userId.toString(),
          userLabel: ctx.userEmail || ctx.userId.toString(),
          ...meta,
        },
        parsed.data,
        origin
      );

      // Hook: Dispatch emails  
      const emailErrors: string[] = [];
      for (const inv of result.invitations) {
        try {
          await contractMailerService.sendSigningInvitation({
            orgUuid: ctx.organizationUuid,
            toEmail: inv.email,
            recipientName: inv.fullName,
            contractTitle: result.title,
            referenceNumber: result.referenceNumber,
            signingUrl: inv.signingUrl,
            expiresAtUtc: inv.expiresAtUtc,
            customMessage: parsed.data.customMessage,
          });
        } catch (mailErr: any) {
          emailErrors.push(`${inv.email}: ${mailErr.message}`);
        }
      }
      return ok({ ...result, emailErrors });
 
    } catch (err: any) {
      return fail(err.message || "Failed to dispatch contract for signing");
    }
  }

  /**
   * GET /api/sign/[token]
   */
  async getPortalSession(req: NextRequest, rawToken: string) {
    try {
      const meta = extractClientMeta(req);
      const sessionData = await contractSigningRepository.getSessionByToken(rawToken, meta);
      if (!sessionData) {
        return fail("Signing invitation not found or invalid link");
      }
      return ok(sessionData);
    } catch (err: any) {
      return fail(err.message || "Failed to load signing session");
    }
  }

  /**
   * GET /api/sign/[token]/stream
   * Streams the active PDF (frozen signing version or final executed version) to the external signer.
   */
  async streamPortalPdf(req: NextRequest, rawToken: string) {
    try {
      const meta = extractClientMeta(req);
      const sessionData = await contractSigningRepository.getSessionByToken(rawToken, meta);
      if (!sessionData || !sessionData.document) {
        return fail("Document not available for this signing session");
      }

      if (sessionData.status === "expired" || sessionData.status === "revoked") {
        return fail(`Cannot view document: session is ${sessionData.status}`);
      }

      const versions = await db.query<any[]>(
        `SELECT storage_driver, storage_path, original_filename
         FROM contract_document_versions
         WHERE uuid = ?`,
        [sessionData.document.version_uuid]
      );
      if (versions.length === 0) return fail("Document binary not found");

      const ver = versions[0];
      const fileBuffer = await storageService.getFileBuffer(ver.storage_driver, ver.storage_path);
      return pdf(new Uint8Array(fileBuffer), ver.original_filename.replace(/\.pdf$/i, ""));
    } catch (err: any) {
      return fail(err.message || "Failed to stream PDF");
    }
  }

  /**
   * POST /api/sign/[token]/otp
   */
  async requestOtp(rawToken: string) {
    try {
      const otpResult = await contractSigningRepository.issueSessionOtp(rawToken);

      // Hook: Send otpResult.otpCode 
      const emailErrors: string[] = []; 
      try {
        await contractMailerService.sendSigningOtp({
          orgUuid: otpResult.organizationUuid,
          toEmail: otpResult.recipientEmail,
          recipientName: otpResult.recipientName,    
          otpCode: otpResult.otpCode,
          expiresInMinutes: otpResult.expiresInMinutes
        });
      } catch (mailErr: any) {
        emailErrors.push(`${otpResult.recipientEmail}: ${mailErr.message}`);
      }
  
      // In development, expose debugOtp only when NODE_ENV !== 'production'
      return ok({
        sent: true,
        recipientEmail: otpResult.recipientEmail,
        expiresInMinutes: otpResult.expiresInMinutes,
        emailErrors,
        ...(process.env.NODE_ENV !== "production" ? { debugOtp: otpResult.otpCode } : {}),
      });
    } catch (err: any) {
      return fail(err.message || "Failed to issue verification code");
    }
  }

  /**
   * POST /api/sign/[token]/verify-otp
   */
  async verifyOtp(req: NextRequest, rawToken: string) {
    try {
      const body = await req.json();
      const parsed = VerifySigningOtpSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e) => e.message).join("; "));
      }

      const meta = extractClientMeta(req);
      const res = await contractSigningRepository.verifySessionOtp(
        rawToken,
        parsed.data.otpCode,
        meta
      );
      return ok(res);
    } catch (err: any) {
      return fail(err.message || "OTP verification failed");
    }
  }

  /**
   * POST /api/sign/[token]/submit
   */
  async submitSignature(req: NextRequest, rawToken: string) {
    try {
      const body = await req.json();
      const parsed = SubmitSignatureSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e: any) => e.message).join("; "));
      }

      const meta = extractClientMeta(req);
      const res = await contractSigningRepository.submitSignature(
        rawToken,
        parsed.data,
        meta
      );
      return created(res);
    } catch (err: any) {
      return fail(err.message || "Failed to record electronic signature");
    }
  }
  /**
   * POST /api/contracts/sign/[token]/decline
   */
  async declineSession(req: NextRequest, rawToken: string) {
    try {
      const body = await req.json();
      const parsed = DeclineContractSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e) => e.message).join("; "));
      }

      const meta = extractClientMeta(req);
      const res = await contractSigningRepository.declineSession(rawToken, parsed.data, meta);
      return ok(res);
    } catch (err: any) {
      return fail(err.message || "Failed to decline contract");
    }
  }

  /**
   * POST /api/contracts/[uuid]/void
   */
  async voidContract(req: NextRequest, contractUuid: string) {
    try {
      const ctx = await contractSigningRepository.getAuthenticatedContext(req);
      const body = await req.json();
      const parsed = VoidContractSchema.safeParse(body);
      if (!parsed.success) {
        return fail(parsed.error.issues.map((e) => e.message).join("; "));
      }

      const meta = extractClientMeta(req);
      const res = await contractSigningRepository.voidContract(
        contractUuid,
        ctx.organizationUuid,
        {
          userId: String(ctx.userId),
          userLabel: ctx.userEmail || String(ctx.userId),
          ...meta,
        },
        parsed.data
      );
      return ok(res);
    } catch (err: any) {
      return fail(err.message || "Failed to void contract");
    }
  }

  async patchAssurance(req:NextRequest, contractUuid:string) {
    const ctx = await contractSigningRepository.getAuthenticatedContext(req);
    const body = await req.json();
    const parsed = UpdateAssuranceSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues.map((e) => e.message).join("; "));
    }

    const res = await contractSigningRepository.updateContractAssurance(
      contractUuid,
      ctx.organizationUuid,
      { userId: ctx.userId.toString(), userLabel: ctx.userEmail || ctx.userId.toString() },
      parsed.data
    );
    return ok(res);
  }







  //

}

export const contractSigningController = new ContractSigningController();