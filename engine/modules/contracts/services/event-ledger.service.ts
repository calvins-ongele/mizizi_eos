import crypto from "crypto";
import { uuid as uuidv4 } from "@/engine/utils/crypto";
import { db, TxClient } from "@/engine/lib/db/mysql.client";
import { formatUtcTimestamp } from "@/engine/utils/dates"

export interface AppendEventInput {
  contractId: number;
  organizationUuid: string;
  actorType: "external_signer" | "workspace_user" | "system_user" | "external_participant" | "system_worker" | "public_verifier";
  actorId?: string | null;
  actorLabel: string;
  eventType: string;
  documentVersionId?: number | null;
  participantId?: number | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

const GENESIS_HASH = "0".repeat(64);

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalStringify).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  return (
    "{" +
    Object.keys(obj)
      .sort()
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`)
      .join(",") +
    "}"
  );
}
/**
 * Recursively sorts object keys so MySQL JSON column key-reordering
 * never alters the SHA-256 digest.
 */
function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const entries = sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`);
  return `{${entries.join(",")}}`;
}

function normalizeOccurredAt(dateInput: Date | string): string {
  if (dateInput instanceof Date) {
    return dateInput.toISOString();
  }
  // Handle MySQL DATETIME string "YYYY-MM-DD HH:MM:SS.mmmmmm" in UTC
  const str = String(dateInput).trim();
  if (str.endsWith("Z")) return new Date(str).toISOString();
  return new Date(str.replace(" ", "T") + "Z").toISOString();
}


class EventLedgerService {
   private computeEventHash(params: {
    contractId: number;
    organizationUuid: string;
    sequenceNumber: number;
    eventType: string;
    actorType: string;
    actorId: string | null;
    documentVersionId: number | null;
    metadata: unknown;
    occurredAtIso: string;
    previousHash: string;
  }): { hash: string; canonicalPayload: string } {
    const canonicalPayload = canonicalJson({
      contractId: Number(params.contractId),
      organizationUuid: String(params.organizationUuid),
      sequenceNumber: Number(params.sequenceNumber),
      eventType: String(params.eventType),
      actorType: String(params.actorType),
      actorId: params.actorId ? String(params.actorId) : null,
      documentVersionId: params.documentVersionId ? Number(params.documentVersionId) : null,
      metadata: params.metadata ?? null,
      occurredAtIso: params.occurredAtIso,
      previousHash: String(params.previousHash),
    });

    const hash = crypto.createHash("sha256").update(canonicalPayload, "utf8").digest("hex");
    return { hash, canonicalPayload };
  }

   async appendEvent(
    tx: TxClient,
    input: {
      contractId: number;
      organizationUuid: string;
      actorType: "external_signer" | "workspace_user" | "system_user" | "user" | "participant" | "system_worker" | "webhook";
      actorId?: string | null;
      actorLabel: string;
      eventType: string;
      documentVersionId?: number | null;
      metadata?: Record<string, unknown> | null;
      ipAddress?: string | null;
      userAgent?: string | null;  
    }
  ) {
    // Lock latest event row for strict monotonic sequence_number
    const lastRows = await tx.query<any[]>(
      `SELECT sequence_number, event_hash
       FROM contract_events
       WHERE contract_id = ?
       ORDER BY sequence_number DESC
       LIMIT 1
       FOR UPDATE`,
      [input.contractId]
    );

    const sequenceNumber = lastRows.length > 0 ? Number(lastRows[0].sequence_number) + 1 : 1;
    const previousHash = lastRows.length > 0 ? String(lastRows[0].event_hash) : "GENESIS";

    const now = new Date();
    const occurredAtIso = now.toISOString();
    const mysqlDatetimeUtc = occurredAtIso.replace("T", " ").replace("Z", "");

    // Round-trip metadata through JSON.parse(JSON.stringify(...)) so Date/undefined values
    // match what MySQL stores in JSON column
    const normalizedMetadata = input.metadata
      ? JSON.parse(JSON.stringify(input.metadata))
      : null;

    const { hash: eventHash } = this.computeEventHash({
      contractId: input.contractId,
      organizationUuid: input.organizationUuid,
      sequenceNumber,
      eventType: input.eventType,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      documentVersionId: input.documentVersionId ?? null,
      metadata: normalizedMetadata,
      occurredAtIso,
      previousHash,
    });

    const eventUuid = uuidv4();
    await tx.insert("contract_events", {
      event_uuid: eventUuid,
      contract_id: input.contractId,
      organization_uuid: input.organizationUuid,
      sequence_number: sequenceNumber,
      event_type: input.eventType,
      actor_type: input.actorType,
      actor_id: input.actorId ?? null,
      actor_label: input.actorLabel,
      document_version_id: input.documentVersionId ?? null,
      metadata_json: normalizedMetadata ? JSON.stringify(normalizedMetadata) : null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      occurred_at_utc: mysqlDatetimeUtc,
      previous_hash: previousHash,
      event_hash: eventHash,
    });

    return { eventUuid, sequenceNumber, eventHash };
  }

  
  async verifyContractChain(contractId: number, organizationUuid: string) {
    const events = await db.query<any[]>(
      `SELECT *
       FROM contract_events
       WHERE contract_id = ? AND organization_uuid = ?
       ORDER BY sequence_number ASC`,
      [contractId, organizationUuid]
    );

    let expectedPrevHash = "GENESIS";

    for (const row of events) {
      if (row.previous_hash !== expectedPrevHash) {
        return {
          valid: false,
          totalEvents: events.length,
          brokenAtSequence: row.sequence_number,
          reason: `Chain link broken at Event #${row.sequence_number} (${row.event_type}): previous_hash does not match Event #${Number(row.sequence_number) - 1}.`,
        };
      }

      const parsedMetadata =
        typeof row.metadata_json === "string"
          ? JSON.parse(row.metadata_json)
          : row.metadata_json ?? null;

      const occurredAtIso = normalizeOccurredAt(row.occurred_at_utc);

      const { hash: recomputedHash, canonicalPayload } = this.computeEventHash({
        contractId: row.contract_id,
        organizationUuid: row.organization_uuid,
        sequenceNumber: row.sequence_number,
        eventType: row.event_type,
        actorType: row.actor_type,
        actorId: row.actor_id,
        documentVersionId: row.document_version_id,
        metadata: parsedMetadata,
        occurredAtIso,
        previousHash: row.previous_hash,
      });

      if (recomputedHash !== row.event_hash) {
        return {
          valid: false,
          totalEvents: events.length,
          brokenAtSequence: row.sequence_number,
          reason: `Hash mismatch at Event #${row.sequence_number} (${row.event_type}). Canonical input: ${canonicalPayload}`,
        };
      }

      expectedPrevHash = row.event_hash;
    }

    return {
      valid: true,
      totalEvents: events.length,
      reason: `All ${events.length} audit events are intact and cryptographically verified.`,
    };
  }
 

  /**
   * Appends a tamper-evident event inside an active transaction.
   */
  public async appendEventx(tx: TxClient, input: AppendEventInput) {
    const rows = await tx.query<any[]>(
      `SELECT sequence_number, event_hash 
       FROM contract_events 
       WHERE contract_id = ? 
       ORDER BY sequence_number DESC 
       LIMIT 1 FOR UPDATE`,
      [input.contractId]
    );
 
    const lastEvent = rows[0];
    const sequenceNumber = lastEvent ? Number(lastEvent.sequence_number) + 1 : 1;
    const previousHash = lastEvent ? lastEvent.event_hash : GENESIS_HASH;

    const eventUuid = uuidv4();
    const occurredAtUtc = new Date().toISOString().replace("T", " ").replace("Z", "");

    const payloadToHash = {
      event_uuid: eventUuid,
      contract_id: input.contractId,
      organization_uuid: input.organizationUuid,
      sequence_number: sequenceNumber,
      actor_type: input.actorType,
      actor_id: input.actorId ?? null,
      actor_label: input.actorLabel,
      event_type: input.eventType,
      document_version_id: input.documentVersionId ?? null,
      participant_id: input.participantId ?? null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      metadata: input.metadata ?? null,
      occurred_at_utc: formatUtcTimestamp(occurredAtUtc),
    };

    const eventHash = crypto
      .createHash("sha256")
      .update(`${previousHash}|${canonicalStringify(payloadToHash)}`)
      .digest("hex");

    await tx.insert("contract_events", {
      event_uuid: eventUuid,
      contract_id: input.contractId,
      organization_uuid: input.organizationUuid,
      sequence_number: sequenceNumber,
      actor_type: input.actorType,
      actor_id: input.actorId ?? null,
      actor_label: input.actorLabel,
      event_type: input.eventType,
      document_version_id: input.documentVersionId ?? null,
      participant_id: input.participantId ?? null,
      ip_address: input.ipAddress ?? null,
      user_agent: input.userAgent ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      occurred_at_utc: (occurredAtUtc),
      previous_hash: previousHash,
      event_hash: eventHash,
    });

    return { eventUuid, sequenceNumber, eventHash };
  }

  /**
   * Verifies the full hash chain for a contract.
   */
  public async verifyContractChainx(contractId: number, organizationUuid: string) {
    const events = await db.query<any[]>(
      `SELECT * FROM contract_events 
       WHERE contract_id = ? AND organization_uuid = ? 
       ORDER BY sequence_number ASC`,
      [contractId, organizationUuid]
    );

    let expectedPrevHash = GENESIS_HASH;

    for (const row of events) {
     if (row.previous_hash !== expectedPrevHash) {
        return {
          valid: false,
          totalEvents: events.length,
          brokenAtSequence: row.sequence_number,
          reason: `Chain link broken at Event #${row.sequence_number} (${row.event_type}): previous_hash does not match Event #${Number(row.sequence_number) - 1}.`,
        };
      }

      const parsedMetadata =
        typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata;

      const payloadToHash = {
        event_uuid: row.event_uuid,
        contract_id: Number(row.contract_id),
        organization_uuid: row.organization_uuid,
        sequence_number: Number(row.sequence_number),
        actor_type: row.actor_type,
        actor_id: row.actor_id,
        actor_label: row.actor_label,
        event_type: row.event_type,
        document_version_id: row.document_version_id ? Number(row.document_version_id) : null,
        participant_id: row.participant_id ? Number(row.participant_id) : null,
        ip_address: row.ip_address,
        user_agent: row.user_agent,
        metadata: parsedMetadata ?? null,
        occurred_at_utc:formatUtcTimestamp(row.occurred_at_utc),
      };

      const recomputedHash = crypto
        .createHash("sha256")
        .update(`${expectedPrevHash}|${canonicalStringify(payloadToHash)}`)
        .digest("hex");

      
      if (recomputedHash !== row.event_hash) {
        return {
          valid: false,
          totalEvents: events.length,
          brokenAtSequence: row.sequence_number,
          reason: `Data tampering or hash mismatch detected at Event #${row.sequence_number} (${row.event_type}): stored event_hash does not match recomputed payload hash.`,
        };
      }

      expectedPrevHash = row.event_hash;
    }

    return { valid: true, totalEvents: events.length };
  }
}

export const eventLedgerService = new EventLedgerService();
 