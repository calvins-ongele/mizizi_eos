import { uuid as uuidv4 } from "@/engine/utils/crypto";
import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client";
import { eventLedgerService } from "./services/event-ledger.service";
import {
  CreateContractInput,
  AddContractPartyInput,
  AddContractParticipantInput,
} from "@/engine/core/validation/schemas/contract/core.schema";

export interface ActorContext {
  userId: number;
  email: string;
  organizationUuid: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

class ContractRepository extends BaseModel<any> {
  protected table = "contracts";

  private generateReferenceNumber(): string {
    const year = new Date().getFullYear();
    const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `CTR-${year}-${randomPart}`;
  }

  /**
   * Lists contracts scoped strictly to the authenticated organization.
   */
  public async listByOrganization(
    organizationUuid: string,
    filters?: { executionStatus?: string; lifecycleStatus?: string; search?: string }
  ) {
    let sql = `
      SELECT c.*,
        (SELECT COUNT(*) FROM contract_parties cp WHERE cp.contract_id = c.id) AS party_count,
        (SELECT COUNT(*) FROM contract_participants cpart WHERE cpart.contract_id = c.id) AS participant_count
      FROM contracts c
      WHERE c.organization_uuid = ?
    `;
    const params: any[] = [organizationUuid];

    if (filters?.executionStatus) {
      sql += ` AND c.execution_status = ?`;
      params.push(filters.executionStatus);
    }
    if (filters?.lifecycleStatus) {
      sql += ` AND c.lifecycle_status = ?`;
      params.push(filters.lifecycleStatus);
    }
    if (filters?.search) {
      sql += ` AND (c.title LIKE ? OR c.reference_number LIKE ?)`;
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }

    sql += ` ORDER BY c.created_at DESC`;
    return db.query<any[]>(sql, params);
  }

  /**
   * Fetches full contract aggregate (metadata, parties, participants, documents, audit events).
   */
  public async getContractAggregate(contractUuid: string, organizationUuid: string) {
    const contracts = await db.query<any[]>(
      `SELECT * FROM contracts WHERE uuid = ? AND organization_uuid = ? LIMIT 1`,
      [contractUuid, organizationUuid]
    );
    const contract = contracts[0];
    if (!contract) return null;

    const [parties, participants, documents, events] = await Promise.all([
      db.query<any[]>(`SELECT * FROM contract_parties WHERE contract_id = ? ORDER BY id ASC`, [contract.id]),
      db.query<any[]>(`SELECT * FROM contract_participants WHERE contract_id = ? ORDER BY signing_order ASC, id ASC`, [contract.id]),
      db.query<any[]>(`SELECT cd.*, cdv.page_count, cdv.uuid AS active_version_uuid 
        FROM contract_documents cd 
        LEFT JOIN contract_document_versions cdv ON cdv.document_id = cd.id
        WHERE (cdv.document_stage = ? OR cdv.document_stage = ?) AND cd.contract_id = ? AND cd.active_version_id IS NOT NULL ORDER BY cd.id DESC limit 1`, ['signing', 'working', contract.id]),
      db.query<any[]>(`SELECT * FROM contract_events WHERE contract_id = ? ORDER BY sequence_number ASC`, [contract.id]),
    ]);

    return {
      ...contract,
      parties,
      participants,
      documents,
      events,
    };
  }

  /**
   * Creates a new draft contract and writes Genesis Event #1 to contract_events.
   */
  public async createContract(input: CreateContractInput, actor: ActorContext) {
    return db.transaction(async (tx) => {
      const uuid = uuidv4();
      const referenceNumber = this.generateReferenceNumber();

      const inserted = await tx.insert("contracts", {
        uuid,
        organization_uuid: actor.organizationUuid,
        reference_number: referenceNumber,
        title: input.title,
        contract_type: input.contractType,
        description: input.description ?? null,
        owner_user_id: actor.userId,
        initiating_organization: input.initiatingOrganization ?? null,
        execution_status: "draft",
        lifecycle_status: "not_applicable",
        effective_date: input.effectiveDate ?? null,
        expiry_date: input.expiryDate ?? null,
        signing_deadline: input.signingDeadline ?? null,
        jurisdiction: input.jurisdiction ?? null,
        currency: input.currency ?? null,
        contract_value: input.contractValue ?? null,
        confidentiality: input.confidentiality,
        tags: input.tags ? JSON.stringify(input.tags) : null,
      });

      await eventLedgerService.appendEvent(tx, {
        contractId: inserted.id,
        organizationUuid: actor.organizationUuid,
        actorType: "system_user",
        actorId: String(actor.userId),
        actorLabel: actor.email,
        eventType: "CONTRACT_CREATED",
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          reference_number: referenceNumber,
          title: input.title,
          contract_type: input.contractType,
        },
      });

      return { id: inserted.id, uuid, referenceNumber };
    });
  }

  /**
   * Adds a legal entity or individual party to a draft contract.
   */
  public async addParty(contractUuid: string, input: AddContractPartyInput, actor: ActorContext) {
    return db.transaction(async (tx) => {
      const contracts = await tx.query<any[]>(
        `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? LIMIT 1 FOR UPDATE`,
        [contractUuid, actor.organizationUuid]
      );
      const contract = contracts[0];
      if (!contract) throw new Error("CONTRACT_NOT_FOUND");
      if (!["draft", "revision_requested"].includes(contract.execution_status)) {
        throw new Error("CONTRACT_NOT_EDITABLE");
      }

      const partyUuid = uuidv4();
      const inserted = await tx.insert("contract_parties", {
        uuid: partyUuid,
        contract_id: contract.id,
        organization_uuid: actor.organizationUuid,
        party_type: input.partyType,
        legal_name: input.legalName,
        registration_number: input.registrationNumber ?? null,
        tax_id: input.taxId ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        address: input.address ?? null,
        is_initiating_party: input.isInitiatingParty ? 1 : 0,
      });

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid: actor.organizationUuid,
        actorType: "system_user",
        actorId: String(actor.userId),
        actorLabel: actor.email,
        eventType: "PARTY_ADDED",
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          party_uuid: partyUuid,
          legal_name: input.legalName,
          party_type: input.partyType,
        },
      });

      return { id: inserted.id, uuid: partyUuid };
    });
  }

  /**
   * Adds a human participant with one or more roles.
   */
  public async addParticipant(
    contractUuid: string,
    input: AddContractParticipantInput,
    actor: ActorContext
  ) {
    return db.transaction(async (tx) => {
      const contracts = await tx.query<any[]>(
        `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? LIMIT 1 FOR UPDATE`,
        [contractUuid, actor.organizationUuid]
      );
      const contract = contracts[0];
      if (!contract) throw new Error("CONTRACT_NOT_FOUND");
      if (!["draft", "revision_requested"].includes(contract.execution_status)) {
        throw new Error("CONTRACT_NOT_EDITABLE");
      }

      const participantUuid = uuidv4();
      const inserted = await tx.insert("contract_participants", {
        uuid: participantUuid,
        contract_id: contract.id,
        party_id: input.partyId ?? null,
        organization_uuid: actor.organizationUuid,
        user_id: input.userId ?? null,
        full_name: input.fullName,
        designation: input.designation ?? null,
        email: input.email,
        phone: input.phone ?? null,
        roles: JSON.stringify(input.roles),
        required_assurance_level: input.requiredAssuranceLevel,
        allowed_signing_methods: JSON.stringify(input.allowedSigningMethods),
        signing_order: input.signingOrder,
        participant_status: "pending",
      });

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid: actor.organizationUuid,
        actorType: "system_user",
        actorId: String(actor.userId),
        actorLabel: actor.email,
        eventType: "PARTICIPANT_ADDED",
       // participantId: inserted.id,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          participant_uuid: participantUuid,
          full_name: input.fullName,
          email: input.email,
          roles: input.roles,
        },
      });

      return { id: inserted.id, uuid: participantUuid };
    });
  }
}

export const contractRepository = new ContractRepository();