import crypto from "crypto";
import { sha256Hex, uuid as uuidv4 } from "@/engine/utils/crypto";
import { db } from "@/engine/lib/db/mysql.client";
import { eventLedgerService } from "./services/event-ledger.service";
import { ContractStorageService } from "./services/storage.service";
import { pdfExecutionService, ExecutedFieldRender } from "./services/pdf-execution.service";
import {
  SaveContractFieldsBatchInput,
  DispatchContractInput,
  SubmitSignatureInput,DeclineContractInput,
  VoidContractInput
} from "@/engine/core/validation/schemas/contract/signing.schema";
import { toMysqlUtc } from "@/engine/utils/dates";
import { BaseModel } from "@/engine/lib/db/BaseModel";
import { contractMailerService } from "./services/contract-mailer.service";
import { AssuranceLevel, highAssuranceRegistry, requiresCertificate, requiresKyc } from "@/engine/types/high-assurance.types";

const storageService = new ContractStorageService();

export class ContractSigningRepository extends BaseModel<any> {
  protected table = '';
  /**
   * 1. Save or replace normalized coordinate fields on a frozen 'signing' version.
   */
  async saveDocumentFields(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: SaveContractFieldsBatchInput
  ) {
    return db.transaction(async (tx) => {
      const contracts = await tx.query<any[]>(
        `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (contracts.length === 0) throw new Error("Contract not found");
      const contract = contracts[0];

      if (!["ready", "draft"].includes(contract.execution_status)) {
        throw new Error(`Cannot modify fields while contract is in '${contract.execution_status}' status`);
      }

      const versions = await tx.query<any[]>(
        `SELECT id, document_id, document_stage, page_count
         FROM contract_document_versions
         WHERE 
         contract_id = ? AND organization_uuid = ? ORDER BY id DESC`,
        [ /*input.documentVersionUuid, -- uuid = ? AND  */
          contract.id, organizationUuid]
      );
      if (versions.length === 0) throw new Error("Document version not found");
      const version = versions[0];
      
            console.log("xC".repeat(20));
            console.log(contract.id);
            console.log("yC".repeat(20));

      if (version.document_stage !== "signing") {
        throw new Error("Document must be frozen for signing before placing signature fields");
      }

      // Clear previous fields for this version
      await tx.query(
        `DELETE FROM contract_fields WHERE contract_id = ? AND document_version_id = ?`,
        [contract.id, version.id]
      );

      for (const f of input.fields) {
        if (f.pageNumber > Number(version.page_count || 1)) {
          throw new Error(`Field pageNumber (${f.pageNumber}) exceeds document page count (${version.page_count})`);
        }

        await tx.insert("contract_fields", {
          uuid: uuidv4(),
          organization_uuid: organizationUuid,
          contract_id: contract.id,
          document_id: version.document_id,
          document_version_id: version.id,
          participant_id: f.participantId,
          field_type: f.fieldType,
          label: f.label ?? null,
          page_number: f.pageNumber,
          x_norm: f.xNorm,
          y_norm: f.yNorm,
          width_norm: f.widthNorm,
          height_norm: f.heightNorm,
          is_required: f.isRequired ? 1 : 0,
        });
      }

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid,
        actorType: "user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        eventType: "SIGNATURE_FIELDS_CONFIGURED",
        documentVersionId: version.id,
        metadata: { field_count: input.fields.length },
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });

      return { savedCount: input.fields.length };
    });
  }

  /**
   * List placed fields for a contract's active signing version.
   */
  async listContractFields(contractUuid: string, organizationUuid: string) {
    return db.query<any[]>(
      `SELECT cf.*, cp.full_name AS participant_name, cp.email AS participant_email
       FROM contract_fields cf
       INNER JOIN contracts c ON c.id = cf.contract_id
       INNER JOIN contract_participants cp ON cp.id = cf.participant_id
       WHERE c.uuid = ? AND c.organization_uuid = ?
       ORDER BY cf.page_number ASC, cf.y_norm ASC`,
      [contractUuid, organizationUuid]
    );
  }

  /**
   * 2. Dispatch contract to external signatories & create tokenized sessions.
   */
  async dispatchForSigning(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: DispatchContractInput,
    baseAppUrl: string
  ) {
    return db.transaction(async (tx) => {
      const contracts = await tx.query<any[]>(
        `SELECT id, uuid, title, reference_number, execution_status
         FROM contracts
         WHERE uuid = ? AND organization_uuid = ?
         FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (contracts.length === 0) throw new Error("Contract not found");
      const contract = contracts[0];

      if (contract.execution_status !== "ready") {
        throw new Error("Contract must be frozen ('ready') before dispatching for signatures");
      }

      const participants = await tx.query<any[]>(
        `SELECT * FROM contract_participants WHERE contract_id = ? ORDER BY signing_order ASC`,
        [contract.id]
      );
      if (participants.length === 0) {
        throw new Error("Cannot dispatch a contract with zero participants");
      }

      const fields = await tx.query<any[]>(
        `SELECT * FROM contract_fields WHERE contract_id = ?`,
        [contract.id]
      );
      if (fields.length === 0) {
        throw new Error("Place at least one signature or input field on the document before sending");
      }

      // Revoke any stale open sessions
      await tx.query(
        `UPDATE contract_signing_sessions
         SET status = 'revoked'
         WHERE contract_id = ? AND status IN ('pending', 'viewed', 'otp_verified')`,
        [contract.id]
      );

      const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);
      const expiresAtMysql = toMysqlUtc(expiresAt);

      const invitations: Array<{
        participantUuid: string;
        fullName: string;
        email: string;
        signingOrder: number;
        signingUrl: string;
        expiresAtUtc: string;
      }> = [];

      for (const p of participants) {
        const rawToken = crypto.randomBytes(32).toString("hex");
        const tokenHash = sha256Hex(rawToken);

        await tx.insert("contract_signing_sessions", {
          uuid: uuidv4(),
          organization_uuid: organizationUuid,
          contract_id: contract.id,
          participant_id: p.id,
          token_hash: tokenHash,
          status: "pending",
          expires_at_utc: expiresAtMysql,
        });

        invitations.push({
          participantUuid: p.uuid,
          fullName: p.full_name,
          email: p.email,
          signingOrder: Number(p.signing_order),
          signingUrl: `${baseAppUrl.replace(/\/$/, "")}/sign/${rawToken}`,
          expiresAtUtc: expiresAt.toISOString(),
        });
      }

      await tx.update(
        "contracts",
        { execution_status: "sent", sent_at_utc: toMysqlUtc(new Date()) },
        "id = ?",
        [contract.id]
      );

      await eventLedgerService.appendEvent(tx, {
        contractId: contract.id,
        organizationUuid,
        actorType: "user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        eventType: "CONTRACT_DISPATCHED_FOR_SIGNING",
        metadata: {
          recipient_count: invitations.length,
          expires_at_utc: expiresAt.toISOString(),
          custom_message: input.customMessage ?? null,
        },
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
      });

      return {
        contractUuid: contract.uuid,
        referenceNumber: contract.reference_number,
        title: contract.title,
        invitations,
      };
    });




  }

  /**
   * 3. Resolve an external signing session by raw URL token.
   */
  async getSessionByToken(
    rawToken: string,
    clientMeta: { ipAddress?: string; userAgent?: string }
  ) {
    const tokenHash = sha256Hex(rawToken);
    const rows = await db.query<any[]>(
      `SELECT css.*,
              c.uuid AS contract_uuid, c.title AS contract_title, c.reference_number,
              c.execution_status, c.jurisdiction,
              cp.uuid AS participant_uuid, cp.full_name, cp.designation, cp.email,
              cp.phone, cp.roles, cp.required_assurance_level, cp.allowed_signing_methods,
              cp.signing_order
       FROM contract_signing_sessions css
       INNER JOIN contracts c ON c.id = css.contract_id
       INNER JOIN contract_participants cp ON cp.id = css.participant_id
       WHERE css.token_hash = ?`,
      [tokenHash]
    );

    if (rows.length === 0) return null;
    const session = rows[0];

    if (new Date(session.expires_at_utc + "Z").getTime() < Date.now()) {
      return { ...session, status: "expired" };
    }

    // Check sequential signing order: ensure all earlier signing_order participants have signed
    const priorPending = await db.query<any[]>(
      `SELECT cp.full_name, cp.signing_order
       FROM contract_participants cp
       LEFT JOIN contract_signatures cs ON cs.participant_id = cp.id AND cs.contract_id = cp.contract_id
       WHERE cp.contract_id = ?
         AND cp.signing_order < ?
         AND cs.id IS NULL`,
      [session.contract_id, session.signing_order]
    );

    // Record first view timestamp if pending
    if (session.status === "pending" && priorPending.length === 0) {
      await db.transaction(async (tx) => {
        await tx.update(
          "contract_signing_sessions",
          {
            status: "viewed",
            first_viewed_at_utc: toMysqlUtc(new Date()),
            last_ip_address: clientMeta.ipAddress ?? null,
            last_user_agent: clientMeta.userAgent ?? null,
          },
          "id = ? AND status = 'pending'",
          [session.id]
        );

        await eventLedgerService.appendEvent(tx, {
          contractId: session.contract_id,
          organizationUuid: session.organization_uuid,
          actorType: "participant",
          actorId: session.participant_uuid,
          actorLabel: `${session.full_name} (${session.email})`,
          eventType: "SIGNING_LINK_VIEWED",
          ipAddress: clientMeta.ipAddress,
          userAgent: clientMeta.userAgent,
        });
      });
      session.status = "viewed";
    }

    // Load active document & this participant's fields
    const docs = await db.query<any[]>(
      `SELECT cd.uuid AS document_uuid, cd.title AS document_title, cdv.id AS version_id,
              cdv.uuid AS version_uuid, cdv.page_count, cdv.sha256_hash
       FROM contract_documents cd
       INNER JOIN contract_document_versions cdv ON cdv.id = cd.active_version_id
       WHERE cd.contract_id = ?
       ORDER BY cd.id DESC LIMIT 1`,
      [session.contract_id]
    );

    const fields = await db.query<any[]>(
      `SELECT uuid, field_type, label, page_number, x_norm, y_norm, width_norm, height_norm, is_required, field_value
       FROM contract_fields
       WHERE contract_id = ? AND participant_id = ?
       ORDER BY page_number ASC, y_norm ASC`,
      [session.contract_id, session.participant_id]
    );

    return {
      sessionUuid: session.uuid,
      status: session.status,
      waitingOnPriorSigners: priorPending.length > 0,
      priorPendingSigners: priorPending,
      otpRequired: Number(session.required_assurance_level) >= 2 && !session.otp_verified_at_utc,
      otpVerified: Boolean(session.otp_verified_at_utc),
      contract: {
        uuid: session.contract_uuid,
        title: session.contract_title,
        referenceNumber: session.reference_number,
        executionStatus: session.execution_status,
        jurisdiction: session.jurisdiction,
      },
      participant: {
        uuid: session.participant_uuid,
        fullName: session.full_name,
        designation: session.designation,
        email: session.email,
        roles: typeof session.roles === "string" ? JSON.parse(session.roles) : session.roles,
        assuranceLevel: Number(session.required_assurance_level),
        allowedSigningMethods:
          typeof session.allowed_signing_methods === "string"
            ? JSON.parse(session.allowed_signing_methods)
            : session.allowed_signing_methods,
        signingOrder: Number(session.signing_order),
      },
      document: docs[0] || null,
      fields,
    };
  }

  /**
   * 4a. Generate & store a 6-digit OTP for Assurance Level >= 2.
   */
  async issueSessionOtp(rawToken: string) {
    const tokenHash = sha256Hex(rawToken);
    const rows = await db.query<any[]>(
      `SELECT css.*, cp.email, cp.full_name, css.organization_uuid as organizationUuid
       FROM contract_signing_sessions css
       INNER JOIN contract_participants cp ON cp.id = css.participant_id
       WHERE css.token_hash = ? AND css.status IN ('pending', 'viewed', 'otp_verified')`,
      [tokenHash]
    );
    if (rows.length === 0) throw new Error("Invalid or inactive signing session");
    const session = rows[0];

    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpHash = sha256Hex(otpCode);
    const expiryMinutes = Number(process.env.OTP_EXPIRY_DURATION||10);
    const otpExpires = new Date(Date.now() + expiryMinutes * 60 * 1000); // 10 minutes

    await db.update(
      "contract_signing_sessions",
      {
        otp_code_hash: otpHash,
        otp_expires_at_utc: toMysqlUtc(otpExpires),
        otp_attempts: 0,
      },
      "id = ?",
      [session.id]
    );

    return {
      otpCode, // Returned so controller can send email
      recipientEmail: session.email,
      recipientName: session.full_name,
      expiresInMinutes: expiryMinutes,
      organizationUuid:session.organizationUuid
    };
  }

  /**
   * 4b. Verify 6-digit OTP code.
   */
  async verifySessionOtp(
    rawToken: string,
    otpCode: string,
    clientMeta: { ipAddress?: string; userAgent?: string }
  ) {
    const tokenHash = sha256Hex(rawToken);
    return db.transaction(async (tx) => {
      const rows = await tx.query<any[]>(
        `SELECT css.*, cp.uuid AS participant_uuid, cp.full_name, cp.email
         FROM contract_signing_sessions css
         INNER JOIN contract_participants cp ON cp.id = css.participant_id
         WHERE css.token_hash = ? FOR UPDATE`,
        [tokenHash]
      );
      if (rows.length === 0) throw new Error("Signing session not found");
      const session = rows[0];

      if (!session.otp_code_hash || !session.otp_expires_at_utc) {
        throw new Error("No OTP has been requested for this session");
      }
      if (Number(session.otp_attempts) >= 5) {
        throw new Error("Maximum OTP attempts exceeded. Please request a new code.");
      }
      if (new Date(session.otp_expires_at_utc + "Z").getTime() < Date.now()) {
        throw new Error("OTP code has expired. Please request a new code.");
      }

      if (sha256Hex(otpCode) !== session.otp_code_hash) {
        await tx.update(
          "contract_signing_sessions",
          { otp_attempts: Number(session.otp_attempts) + 1 },
          "id = ?",
          [session.id]
        );
        throw new Error("Invalid verification code");
      }

      const nowMysql = toMysqlUtc(new Date());
      await tx.update(
        "contract_signing_sessions",
        {
          status: "otp_verified",
          otp_verified_at_utc: nowMysql,
          last_ip_address: clientMeta.ipAddress ?? null,
          last_user_agent: clientMeta.userAgent ?? null,
        },
        "id = ?",
        [session.id]
      );

      await eventLedgerService.appendEvent(tx, {
        contractId: session.contract_id,
        organizationUuid: session.organization_uuid,
        actorType: "participant",
        actorId: session.participant_uuid,
        actorLabel: `${session.full_name} (${session.email})`,
        eventType: "PARTICIPANT_OTP_VERIFIED",
        ipAddress: clientMeta.ipAddress,
        userAgent: clientMeta.userAgent,
      });

      return { verified: true };
    });
  }

  /**
   * 5. Submit signature, update fields, and trigger final PDF flattening if all signers have completed.
   */
  async submitSignature(
    rawToken: string,
    input: SubmitSignatureInput,
    clientMeta: { ipAddress?: string; userAgent?: string }
  ) {
    const tokenHash = sha256Hex(rawToken);

    // Phase A: Record signature inside atomic DB transaction
    const txResult = await db.transaction(async (tx) => {
      const rows = await tx.query<any[]>(
        `SELECT css.*,
                c.id AS contract_id, c.uuid AS contract_uuid, c.title AS contract_title,
                c.reference_number, c.execution_status,
                cp.id AS participant_id, cp.uuid AS participant_uuid, cp.full_name,
                cp.designation, cp.email, cp.required_assurance_level, cp.signing_order
         FROM contract_signing_sessions css
         INNER JOIN contracts c ON c.id = css.contract_id
         INNER JOIN contract_participants cp ON cp.id = css.participant_id
         WHERE css.token_hash = ?
         FOR UPDATE`,
        [tokenHash]
      );

      if (rows.length === 0) throw new Error("Invalid signing session");
      const session = rows[0];

      if (!["pending", "viewed", "otp_verified"].includes(session.status)) {
        throw new Error(`Session cannot be signed in '${session.status}' state`);
      }
      if (new Date(session.expires_at_utc + "Z").getTime() < Date.now()) {
        throw new Error("This signing link has expired");
      }
      if (Number(session.required_assurance_level) >= 2 && !session.otp_verified_at_utc) {
        throw new Error("OTP identity verification is required before signing");
      }

      // Fetch frozen signing version
      const docVersions = await tx.query<any[]>(
        `SELECT cdv.*, cd.id AS parent_doc_id
         FROM contract_documents cd
         INNER JOIN contract_document_versions cdv ON cdv.id = cd.active_version_id
         WHERE cd.contract_id = ?
         ORDER BY cd.id DESC LIMIT 1`,
        [session.contract_id]
      );
      if (docVersions.length === 0 || docVersions[0].document_stage !== "signing") {
        throw new Error("Frozen signing document version not found");
      }
      const docVer = docVersions[0];

      const now = new Date();
      const nowMysql = toMysqlUtc(now);
      const signatureUuid = uuidv4();
      const consentText =
        "I agree to be legally bound by this document and my electronic signature.";

      await tx.insert("contract_signatures", {
        uuid: signatureUuid,
        organization_uuid: session.organization_uuid,
        contract_id: session.contract_id,
        participant_id: session.participant_id,
        session_id: session.id,
        document_version_id: docVer.id,
        document_sha256_at_signing: docVer.sha256_hash,
        signing_method: input.signingMethod,
        signature_payload: input.signaturePayload,
        typed_font: input.typedFont ?? null,
        consent_text: consentText,
        ip_address: clientMeta.ipAddress ?? null,
        user_agent: clientMeta.userAgent ?? null,
        signed_at_utc: nowMysql,
      });

      // Update field values submitted by this participant
      for (const fv of input.fieldValues) {
        await tx.update(
          "contract_fields",
          { field_value: fv.value, filled_at_utc: nowMysql },
          "uuid = ? AND contract_id = ? AND participant_id = ?",
          [fv.fieldUuid, session.contract_id, session.participant_id]
        );
      }

      // Auto-populate signature / date_signed fields for this participant
      await tx.update(
        "contract_fields",
        { field_value: now.toISOString().slice(0, 10), filled_at_utc: nowMysql },
        "contract_id = ? AND participant_id = ? AND field_type = 'date_signed'",
        [session.contract_id, session.participant_id]
      );

      await tx.update(
        "contract_signing_sessions",
        {
          status: "signed",
          completed_at_utc: nowMysql,
          last_ip_address: clientMeta.ipAddress ?? null,
          last_user_agent: clientMeta.userAgent ?? null,
        },
        "id = ?",
        [session.id]
      );

      const signedEvent = await eventLedgerService.appendEvent(tx, {
        contractId: session.contract_id,
        organizationUuid: session.organization_uuid,
        actorType: "participant",
        actorId: session.participant_uuid,
        actorLabel: `${session.full_name} (${session.email})`,
        eventType: "PARTICIPANT_SIGNED",
        documentVersionId: docVer.id,
        metadata: {
          signature_uuid: signatureUuid,
          signing_method: input.signingMethod,
          document_sha256: docVer.sha256_hash,
        },
        ipAddress: clientMeta.ipAddress,
        userAgent: clientMeta.userAgent,
      });

      // Check if any participants still haven't signed
      const unsignedRows = await tx.query<any[]>(
        `SELECT cp.id
         FROM contract_participants cp
         LEFT JOIN contract_signatures cs
           ON cs.participant_id = cp.id AND cs.document_version_id = ?
         WHERE cp.contract_id = ? AND cs.id IS NULL`,
        [docVer.id, session.contract_id]
      );

      const allSigned = unsignedRows.length === 0;

      if (!allSigned) {
        await tx.update(
          "contracts",
          { execution_status: "partially_signed" },
          "id = ?",
          [session.contract_id]
        );
      }

      return {
        allSigned,
        contractId: session.contract_id,
        contractUuid: session.contract_uuid,
        contractTitle: session.contract_title,
        referenceNumber: session.reference_number,
        organizationUuid: session.organization_uuid,
        docVer,
        latestEventHash: signedEvent.eventHash,
        latestSequenceNumber: signedEvent.sequenceNumber,
      };
    });

    // Phase B: If all signatories have signed, flatten PDF & generate Certificate of Execution
    if (txResult.allSigned) {
      await this.finalizeExecutedContract(txResult);
    }

    return {
      signed: true,
      contractCompleted: txResult.allSigned,
      contractTitle: txResult.contractTitle,
      referenceNumber: txResult.referenceNumber,
    };
  }

  /**
   * 6. Flattens signatures onto the frozen PDF, appends Execution Certificate,
   *    stores the immutable 'executed' PDF, and marks contract 'completed'.
   */
  private async finalizeExecutedContract(ctx: {
    contractId: number;
    contractUuid: string;
    contractTitle: string;
    referenceNumber: string;
    organizationUuid: string;
    docVer: any;
    latestEventHash: string;
    latestSequenceNumber: number;
  }) {
    const frozenBuffer = await storageService.getFileBuffer(
      ctx.docVer.storage_driver,
      ctx.docVer.storage_path
    );

    const fieldRows = await db.query<any[]>(
      `SELECT cf.*, cp.full_name AS participant_name,
              cs.signing_method, cs.signature_payload, cs.signed_at_utc
       FROM contract_fields cf
       INNER JOIN contract_participants cp ON cp.id = cf.participant_id
       LEFT JOIN contract_signatures cs
         ON cs.participant_id = cf.participant_id AND cs.document_version_id = cf.document_version_id
       WHERE cf.contract_id = ? AND cf.document_version_id = ?`,
      [ctx.contractId, ctx.docVer.id]
    );

    const participantRows = await db.query<any[]>(
      `SELECT cp.full_name, cp.designation, cp.email, cp.roles, cp.required_assurance_level,
              cs.uuid AS signature_uuid, cs.signing_method, cs.signed_at_utc, cs.ip_address
       FROM contract_participants cp
       INNER JOIN contract_signatures cs
         ON cs.participant_id = cp.id AND cs.document_version_id = ?
       WHERE cp.contract_id = ?
       ORDER BY cp.signing_order ASC, cs.signed_at_utc ASC`,
      [ctx.docVer.id, ctx.contractId]
    );

    const completedAtIso = new Date().toISOString();

    const renderFields: ExecutedFieldRender[] = fieldRows.map((f) => ({
      fieldType: f.field_type,
      pageNumber: Number(f.page_number),
      xNorm: Number(f.x_norm),
      yNorm: Number(f.y_norm),
      widthNorm: Number(f.width_norm),
      heightNorm: Number(f.height_norm),
      fieldValue: f.field_value,
      participantName: f.participant_name,
      signingMethod: f.signing_method,
      signaturePayload: f.signature_payload,
      signedAtUtc: f.signed_at_utc ? new Date(f.signed_at_utc + "Z").toISOString() : undefined,
    }));

    const { executedPdfBuffer, totalPages } =
      await pdfExecutionService.flattenAndAppendCertificate(frozenBuffer, renderFields, {
        contractTitle: ctx.contractTitle,
        referenceNumber: ctx.referenceNumber,
        contractUuid: ctx.contractUuid,
        sourceDocumentSha256: ctx.docVer.sha256_hash,
        finalLedgerEventHash: ctx.latestEventHash,
        totalLedgerEvents: Number(ctx.latestSequenceNumber) + 1,
        completedAtUtc: completedAtIso.replace("T", " ").slice(0, 19),
        participants: participantRows.map((p) => ({
          fullName: p.full_name,
          designation: p.designation,
          email: p.email,
          roles: typeof p.roles === "string" ? JSON.parse(p.roles) : p.roles,
          signingMethod: p.signing_method,
          assuranceLevel: Number(p.required_assurance_level),
          signedAtUtc: new Date(p.signed_at_utc + "Z").toISOString().replace("T", " ").slice(0, 19),
          ipAddress: p.ip_address,
          signatureUuid: p.signature_uuid,
        })),
      });

    const executedFilename =
      ctx.docVer.original_filename.replace(/\.pdf$/i, "") + "_EXECUTED.pdf";

    const stored = await storageService.putImmutableFile({
      organizationUuid: ctx.organizationUuid,
      contractUuid: ctx.contractUuid,
      stage: "executed",
      fileName: executedFilename,
      buffer: executedPdfBuffer,
      mimeType: "application/pdf",
    });

    await db.transaction(async (tx) => {
      const execVersion = await tx.insert("contract_document_versions", {
        uuid: uuidv4(),
        document_id: ctx.docVer.parent_doc_id,
        contract_id: ctx.contractId,
        organization_uuid: ctx.organizationUuid,
        version_number: Number(ctx.docVer.version_number) + 1,
        document_stage: "executed",
        storage_driver: stored.driver,
        storage_path: stored.storagePath,
        original_filename: executedFilename,
        mime_type: "application/pdf",
        file_size_bytes: stored.sizeBytes,
        page_count: totalPages,
        sha256_hash: stored.sha256Hash,
        is_locked: 1,
        created_by: null,
      });

      await tx.update(
        "contract_documents",
        { active_version_id: execVersion.id },
        "id = ?",
        [ctx.docVer.parent_doc_id]
      );

      // await tx.update(
      //   "contracts",
      //   {
      //     execution_status: "completed",
      //     lifecycle_status: "active",
      //     completed_at_utc: toMysqlUtc(new Date(completedAtIso)),
      //   },
      //   "id = ?",
      //   [ctx.contractId]
      // );
      await tx.query(`UPDATE contracts SET effective_date = COALESCE(effective_date, CURRENT_DATE()), execution_status = 'completed',lifecycle_status='active',completed_at_utc = ? WHERE id = ?`, [toMysqlUtc(new Date(completedAtIso)), ctx.contractId ]);

      await eventLedgerService.appendEvent(tx, {
        contractId: ctx.contractId,
        organizationUuid: ctx.organizationUuid,
        actorType: "system_worker",
        actorId: "pdf-execution-engine",
        actorLabel: "Cryptographic Execution Engine",
        eventType: "CONTRACT_FULLY_EXECUTED",
        documentVersionId: execVersion.id,
        metadata: {
          executed_pdf_sha256: stored.sha256Hash,
          total_pages: totalPages,
        },
      });
    });

    for (const p of participantRows) {
      try {
        await contractMailerService.sendExecutedCopy({
          orgUuid: ctx.organizationUuid,
          toEmail: p.email,
          recipientName: p.full_name,
          contractTitle: ctx.contractTitle,
          referenceNumber: ctx.referenceNumber,
          executedSha256: stored.sha256Hash,
          pdfFilename: executedFilename,
          pdfBuffer: executedPdfBuffer,
        });
      } catch (mailErr) {
        console.error(`[ContractMailer] Failed sending executed copy to ${p.email}:`, mailErr);
      }
    }

  }

  /**
   * External participant formally declines to sign.
   * Marks session as 'declined', revokes other open sessions, updates contract to 'declined',
   * and appends PARTICIPANT_DECLINED to the tamper-evident audit chain.
   */
  async declineSession(
    rawToken: string,
    input: DeclineContractInput,
    meta: { ipAddress?: string; userAgent?: string }
  ) {
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    const result = await db.transaction(async (conn) => {
      const [rows]: any = await conn.query(
        `SELECT css.*, c.id AS contract_id, c.uuid AS contract_uuid, c.title AS contract_title,
                c.reference_number, c.execution_status, c.owner_user_id, u.email AS created_by_email
                cp.full_name, cp.email AS participant_email
         FROM contract_signing_sessions css
         JOIN contracts c ON c.id = css.contract_id
         JOIN contract_participants cp ON cp.id = css.participant_id
         LEFT JOIN users u ON c.owner_user_id = u.id
         WHERE css.token_hash = ?
         FOR UPDATE`,
        [tokenHash]
      ); 

      if (!rows || rows.length === 0) {
        throw new Error("Invalid signing link");
      }
      const session = rows[0];

      if (["signed", "declined", "revoked", "expired"].includes(session.status)) {
        throw new Error(`Cannot decline: this signing session is already ${session.status}`);
      }
      if (!["sent", "partially_signed"].includes(session.execution_status)) {
        throw new Error(`Contract is not active for signing (status: ${session.execution_status})`);
      }

      const nowUtc = new Date().toISOString().slice(0, 19).replace("T", " ");

      // 1. Mark current session declined
      await conn.query(
        `UPDATE contract_signing_sessions
         SET status = 'declined', declined_at_utc = ?, decline_reason = ?
         WHERE id = ?`,
        [nowUtc, input.reason, session.id]
      );

      // 2. Revoke all remaining pending/viewed sessions for this contract
      await conn.query(
        `UPDATE contract_signing_sessions
         SET status = 'revoked'
         WHERE contract_id = ? AND id <> ? AND status IN ('pending', 'viewed', 'otp_verified')`,
        [session.contract_id, session.id]
      );

      // 3. Transition contract execution_status -> 'declined'
      await conn.query(
        `UPDATE contracts
         SET execution_status = 'declined'
         WHERE id = ?`,
        [session.contract_id]
      );

      // 4. Append cryptographic audit event
      await eventLedgerService.appendEvent(conn, {
        contractId: session.contract_id,
        organizationUuid: session.organization_uuid,
        eventType: "PARTICIPANT_DECLINED",
        actorType: "external_signer",
        actorId: String(session.participant_id),
        actorLabel: `${session.full_name} <${session.participant_email}>`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          sessionUuid: session.uuid,
          participantId: session.participant_id,
          reason: input.reason,
        },
      });

      return {
        organizationUuid: session.organization_uuid,
        contractUuid: session.contract_uuid,
        contractTitle: session.contract_title,
        referenceNumber: session.reference_number,
        createdByEmail: session.created_by_email,
        declinedByName: session.full_name,
        declinedByEmail: session.participant_email,
        reason: input.reason,
      };
    });

    // Notify contract creator outside the DB transaction
    if (result.createdByEmail) {
      try {
        await contractMailerService.sendDeclinedNotice({
          orgUuid: result.organizationUuid,
          toEmail: result.createdByEmail,
          contractTitle: result.contractTitle,
          referenceNumber: result.referenceNumber,
          declinedByName: result.declinedByName,
          declinedByEmail: result.declinedByEmail,
          reason: result.reason,
        });
      } catch (err) {
        console.error("[ContractMailer] Failed to send decline notification:", err);
      }
    }

    return {
      declined: true,
      referenceNumber: result.referenceNumber,
      status: "declined",
    };
  }

  /**
   * Internal workspace owner voids/cancels a contract before final completion.
   * Revokes all open signing sessions and logs CONTRACT_VOIDED to the audit chain.
   */
  async voidContract(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: VoidContractInput
  ) {
    const result = await db.transaction(async (conn) => {
      const [cRows]: any = await conn.query(
        `SELECT id, uuid, title, reference_number, execution_status
         FROM contracts
         WHERE uuid = ? AND organization_uuid = ?
         FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (!cRows || cRows.length === 0) {
        throw new Error("Contract not found");
      }
      const contract = cRows[0];

      if (["completed", "voided", "declined"].includes(contract.execution_status)) {
        throw new Error(`Cannot void a contract that is already ${contract.execution_status}`);
      }

      // Fetch participants with open sessions so we can notify them
      const [openSessions]: any = await conn.query(
        `SELECT css.id, cp.full_name, cp.email
         FROM contract_signing_sessions css
         JOIN contract_participants cp ON cp.id = css.participant_id
         WHERE css.contract_id = ? AND css.status IN ('pending', 'viewed', 'otp_verified')`,
        [contract.id]
      );

      await conn.query(
        `UPDATE contract_signing_sessions
         SET status = 'revoked'
         WHERE contract_id = ? AND status IN ('pending', 'viewed', 'otp_verified')`,
        [contract.id]
      );

      await conn.query(
        `UPDATE contracts
         SET execution_status = 'voided'
         WHERE id = ?`,
        [contract.id]
      );

      await eventLedgerService.appendEvent(conn, {
        contractId: contract.id,
        organizationUuid,
        eventType: "CONTRACT_VOIDED",
        actorType: "workspace_user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          previousStatus: contract.execution_status,
          revokedSessionCount: openSessions.length,
          reason: input.reason,
        },
      });

      return {
        contractTitle: contract.title,
        referenceNumber: contract.reference_number,
        recipients: openSessions as Array<{ full_name: string; email: string }>,
      };
    });

    for (const r of result.recipients) {
      try {
        await contractMailerService.sendVoidedNotice({
          orgUuid: organizationUuid,
          toEmail: r.email,
          recipientName: r.full_name,
          contractTitle: result.contractTitle,
          referenceNumber: result.referenceNumber,
          reason: input.reason,
        });
      } catch (err) {
        console.error(`[ContractMailer] Failed to notify ${r.email} of voided contract:`, err);
      }
    }

    return {
      voided: true,
      referenceNumber: result.referenceNumber,
      notifiedRecipients: result.recipients.length,
    };
  }

  async updateContractAssurance(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: { assuranceLevel: AssuranceLevel; kycProvider?: string | null; certProvider?: string | null }
  ) {
    return db.transaction(async (conn) => {
      const [rows]: any = await conn.query(
        `SELECT id, execution_status FROM contracts WHERE uuid = ? AND organization_uuid = ? FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (!rows || rows.length === 0) throw new Error("Contract not found");
      const c = rows[0];

      if (!["draft", "ready"].includes(c.execution_status)) {
        throw new Error(`Cannot change assurance level while contract is ${c.execution_status}`);
      }

      const kycProv = requiresKyc(input.assuranceLevel) ? input.kycProvider || "sandbox" : null;
      const certProv = requiresCertificate(input.assuranceLevel) ? input.certProvider || "sandbox" : null;

      await conn.query(
        `UPDATE contracts
         SET assurance_level = ?, kyc_provider = ?, cert_provider = ?
         WHERE id = ?`,
        [input.assuranceLevel, kycProv, certProv, c.id]
      );

      await eventLedgerService.appendEvent(conn, {
        contractId: c.id,
        organizationUuid,
        eventType: "CONTRACT_ASSURANCE_UPDATED",
        actorType: "workspace_user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          assuranceLevel: input.assuranceLevel,
          kycProvider: kycProv,
          certProvider: certProv,
        },
      });

      return { assuranceLevel: input.assuranceLevel, kycProvider: kycProv, certProvider: certProv };
    });
  }

  async verifySessionKyc(
    rawToken: string,
    input: { documentType: "national_id" | "passport" | "drivers_license"; documentNumber: string },
    meta: { ipAddress?: string; userAgent?: string; originUrl: string }
  ) {
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    const [rows]: any = await db.query(
      `SELECT css.*, c.id AS contract_id, c.uuid AS contract_uuid, c.assurance_level, c.kyc_provider,
              cp.full_name, cp.email AS participant_email
       FROM contract_signing_sessions css
       JOIN contracts c ON c.id = css.contract_id
       JOIN contract_participants cp ON cp.id = css.participant_id
       WHERE css.token_hash = ?`,
      [tokenHash]
    );
    if (!rows || rows.length === 0) throw new Error("Invalid signing link");
    const session = rows[0];

    if (!requiresKyc(session.assurance_level)) {
      return { kycStatus: "not_required" };
    }
    if (session.kyc_status === "verified") {
      return {
        kycStatus: "verified",
        kycReference: session.kyc_reference,
        verifiedAtUtc: session.kyc_verified_at_utc,
      };
    }

    const adapter = highAssuranceRegistry.getKycProvider(session.kyc_provider);
    const providerRes = await adapter.initiateVerification({
      organizationUuid: session.organization_uuid,
      contractUuid: session.contract_uuid,
      sessionUuid: session.uuid,
      participant: {
        id: session.participant_id,
        fullName: session.full_name,
        email: session.participant_email,
      },
      documentType: input.documentType,
      documentNumber: input.documentNumber,
      returnUrl: `${meta.originUrl}/sign/${rawToken}`,
    });

    await db.transaction(async (conn) => {
      await conn.query(
        `UPDATE contract_signing_sessions
         SET kyc_status = ?, kyc_provider = ?, kyc_reference = ?, kyc_verified_at_utc = ?
         WHERE id = ?`,
        [
          providerRes.status,
          adapter.providerKey,
          providerRes.externalReference,
          providerRes.verifiedAtUtc || null,
          session.id,
        ]
      );

      await eventLedgerService.appendEvent(conn, {
        contractId: session.contract_id,
        organizationUuid: session.organization_uuid,
        eventType: "HIGH_ASSURANCE_KYC_VERIFIED",
        actorType: "external_signer",
        actorId: String(session.participant_id),
        actorLabel: `${session.full_name} <${session.participant_email}>`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          provider: adapter.providerKey,
          externalReference: providerRes.externalReference,
          status: providerRes.status,
          ...(providerRes.metadata || {}),
        },
      });
    });

    return {
      kycStatus: providerRes.status,
      kycReference: providerRes.externalReference,
      verificationUrl: providerRes.verificationUrl || null,
      verifiedAtUtc: providerRes.verifiedAtUtc || null,
    };
  }










  //class
}

export const contractSigningRepository = new ContractSigningRepository();