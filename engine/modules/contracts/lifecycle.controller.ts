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
} from "@/engine/core/validation/schemas/contract/signing.schema";
import { contractMailerService } from "./services/contract-mailer.service";
import { lifeCycleContractRepository } from "./lifecycle.repository";
import { contractLifecycleService } from "./services/lifecycle.service";
import { TransitionLifecycleSchema, UpdateContractTermsSchema } from "@/engine/core/validation/schemas/contract/lifecycle.schema";
 

function extractMeta(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  return {
    ipAddress: forwarded ? forwarded.split(",")[0].trim() : req.headers.get("x-real-ip") || undefined,
    userAgent: req.headers.get("user-agent") || undefined,
  };
}

export class LifeCycleContractController {
   

  async patchUpdateContractTerms(req: NextRequest, contractUuid: string) {

    const ctx = await lifeCycleContractRepository.getAuthenticatedContext(req);
        const body = await req.json();
        const parsed = UpdateContractTermsSchema.safeParse(body);
        if (!parsed.success) {
          return fail(parsed.error.issues.map((e) => e.message).join("; "));
        }
    
        const res = await contractLifecycleService.updateContractTerms(
          contractUuid,
          ctx.organizationUuid,
          { userId: ctx.userId.toString(), userLabel: ctx.userEmail || ctx.userId.toString(), ...extractMeta(req) },
          parsed.data
        );
        return ok(res);
     
 
  }

  async transitionLifecycle(req:NextRequest, contractUuid:string) {
    const ctx = await lifeCycleContractRepository.getAuthenticatedContext(req);
    const body = await req.json();
    const parsed = TransitionLifecycleSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues.map((e:any) => e.message).join("; "));
    }

    const res = await contractLifecycleService.transitionLifecycle(
      contractUuid,
      ctx.organizationUuid,
      { userId: ctx.userId.toString(), userLabel: ctx.userEmail || ctx.userId.toString(), ...extractMeta(req) },
      parsed.data
    );
    return ok(res);
  }

 

}

export const lifeCycleContractController = new LifeCycleContractController();