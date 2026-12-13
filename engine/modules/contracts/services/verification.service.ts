import { db } from "@/engine/lib/db/mysql.client";
import { eventLedgerService } from "./event-ledger.service";

export interface HashVerificationResult {
  matched: boolean;
  sha256Hash: string;
  versionStage?: "working" | "signing" | "executed" | string;
  isFinalExecutedVersion?: boolean;
  contract?: {
    uuid: string;
    title: string;
    referenceNumber: string;
    executionStatus: string;
    effectiveDate: string | null;
    expirationDate: string | null;
    completedAtUtc: string | null;
  };
  document?: {
    uuid: string;
    title: string;
    versionNumber: number;
    pageCount: number | null;
    createdAtUtc: string;
  };
  auditChainValid?: boolean;
  verifiedAtUtc: string;
}

export class ContractVerificationService {
  async verifyBySha256(rawHash: string): Promise<HashVerificationResult> {
    const normalizedHash = rawHash.trim().toLowerCase();
    const verifiedAtUtc = new Date().toISOString();

    if (!/^[a-f0-9]{64}$/.test(normalizedHash)) {
      throw new Error("Invalid SHA-256 hash format. Expected a 64-character hexadecimal string.");
    }

    const rows = await db.query<any[]>(
      `SELECT
          cdv.id AS version_id,
          cdv.uuid AS version_uuid,
          cdv.version_number,
          cdv.document_stage as version_stage,
          cdv.sha256_hash,
          cdv.page_count,
          cdv.created_at AS version_created_at,
          cd.uuid AS document_uuid,
          cd.title AS document_title,
          c.id AS contract_id,
          c.uuid AS contract_uuid,
          c.title AS contract_title,
          c.reference_number,
          c.execution_status,
          c.effective_date,
          c.expiry_date as expiration_date,
          c.completed_at_utc,
          cdv.organization_uuid as orgUuid
       FROM contract_document_versions cdv
       JOIN contract_documents cd ON cd.id = cdv.document_id
       JOIN contracts c ON c.id = cd.contract_id
       WHERE LOWER(cdv.sha256_hash) = ?
       ORDER BY cdv.id DESC
       LIMIT 1`,
      [normalizedHash]
    );

    if (!rows || rows.length === 0) {
      return {
        matched: false,
        sha256Hash: normalizedHash,
        verifiedAtUtc,
      };
    }

    const row = rows[0];
    let auditChainValid: boolean | undefined = undefined;

    try {
      const chainCheck = await eventLedgerService.verifyContractChain(row.contract_id, row.orgUuid);
      auditChainValid = Boolean(chainCheck?.valid);
    } catch {
      auditChainValid = undefined;
    }

    return {
      matched: true,
      sha256Hash: normalizedHash,
      versionStage: row.version_stage,
      isFinalExecutedVersion:
        row.version_stage === "executed" && row.execution_status === "completed",
      contract: {
        uuid: row.contract_uuid,
        title: row.contract_title,
        referenceNumber: row.reference_number,
        executionStatus: row.execution_status,
        effectiveDate: row.effective_date ?? null,
        expirationDate: row.expiration_date ?? null,
        completedAtUtc: row.completed_at_utc ?? null,
      },
      document: {
        uuid: row.document_uuid,
        title: row.document_title,
        versionNumber: Number(row.version_number || 1),
        pageCount: row.page_count ? Number(row.page_count) : null,
        createdAtUtc: String(row.version_created_at),
      },
      auditChainValid,
      verifiedAtUtc,
    };
  }
}

export const contractVerificationService = new ContractVerificationService();