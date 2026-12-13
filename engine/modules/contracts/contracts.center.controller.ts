import { NextResponse } from "next/server";
import { contractRepository, ActorContext } from "./contracts.center.repository";
import { eventLedgerService } from "./services/event-ledger.service";
import {
  CreateContractSchema,
  AddContractPartySchema,
  AddContractParticipantSchema,
} from "@/engine/core/validation/schemas/contract/core.schema";

function extractRequestMeta(req: Request) {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : null;
  const userAgent = req.headers.get("user-agent") ?? null;
  return { ipAddress, userAgent };
}

async function resolveActor(req: Request): Promise<ActorContext> {
  const auth = await contractRepository.getAuthenticatedContext(req);
  if (!auth.user_company_id) {
    throw new Error("ORGANIZATION_CONTEXT_MISSING");
  }
  const { ipAddress, userAgent } = extractRequestMeta(req);
  return {
    userId: auth.userId,
    email: auth.userEmail,
    organizationUuid: auth.user_company_id,
    ipAddress,
    userAgent,
  };
}

export const contractsController = {
  async list(req: Request) {
    try {
      const actor = await resolveActor(req);
      const { searchParams } = new URL(req.url);
      const contracts = await contractRepository.listByOrganization(actor.organizationUuid, {
        executionStatus: searchParams.get("executionStatus") ?? undefined,
        lifecycleStatus: searchParams.get("lifecycleStatus") ?? undefined,
        search: searchParams.get("search") ?? undefined,
      });
      return NextResponse.json({ success: true, data: contracts });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 401 });
    }
  },

  async create(req: Request) {
    try {
      const actor = await resolveActor(req);
      const body = await req.json();
      const parsed = CreateContractSchema.safeParse(body);

      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      const created = await contractRepository.createContract(parsed.data, actor);
      return NextResponse.json({ success: true, data: created }, { status: 201 });
    } catch (err: any) {
      const status = err.message === "ORGANIZATION_CONTEXT_MISSING" ? 403 : 500;
      return NextResponse.json({ success: false, error: err.message }, { status });
    }
  },

  async getOne(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const contract = await contractRepository.getContractAggregate(
        contractUuid,
        actor.organizationUuid
      );
      if (!contract) {
        return NextResponse.json({ success: false, error: "Contract not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: contract });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 401 });
    }
  },

  async addParty(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const body = await req.json();
      const parsed = AddContractPartySchema.safeParse(body);

      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      const result = await contractRepository.addParty(contractUuid, parsed.data, actor);
      return NextResponse.json({ success: true, data: result }, { status: 201 });
    } catch (err: any) {
      const status = err.message === "CONTRACT_NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ success: false, error: err.message }, { status });
    }
  },

  async addParticipant(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const body = await req.json();
      const parsed = AddContractParticipantSchema.safeParse(body);

      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      const result = await contractRepository.addParticipant(contractUuid, parsed.data, actor);
      return NextResponse.json({ success: true, data: result }, { status: 201 });
    } catch (err: any) {
      const status = err.message === "CONTRACT_NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ success: false, error: err.message }, { status });
    }
  },

  async verifyAuditChain(req: Request, contractUuid: string) {
    try {
      const actor = await resolveActor(req);
      const contract = await contractRepository.getContractAggregate(
        contractUuid,
        actor.organizationUuid
      );
      if (!contract) {
        return NextResponse.json({ success: false, error: "Contract not found" }, { status: 404 });
      }
      const verification = await eventLedgerService.verifyContractChain(
        contract.id,
        actor.organizationUuid
      );
      return NextResponse.json({ success: true, data: verification });
    } catch (err: any) {
      return NextResponse.json({ success: false, error: err.message }, { status: 400 });
    }
  },
};