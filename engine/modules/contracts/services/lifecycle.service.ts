import { db } from "@/engine/lib/db/mysql.client";
import { eventLedgerService } from "./event-ledger.service";
import { UpdateContractTermsInput, TransitionLifecycleInput } from "@/engine/core/validation/schemas/contract/lifecycle.schema";

export class ContractLifecycleService {
  /**
   * Update effective/expiration dates and renewal policy, logging changes to the audit chain.
   */
  async updateContractTerms(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: UpdateContractTermsInput
  ) {
    
    return db.transaction(async (conn) => {
      const rows: any = await conn.query(
        `SELECT id, execution_status, lifecycle_status, effective_date, expiry_date, renewal_notice_days, auto_renew
         FROM contracts
         WHERE uuid = ? AND organization_uuid = ?
         FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (!rows || rows.length === 0) throw new Error("Contract not found");
      const c = rows[0];
 
      if (["voided", "declined"].includes(c.execution_status)) {
        throw new Error(`Cannot modify terms on a ${c.execution_status} contract`);
      }

      const nextEffective = input.effectiveDate !== undefined ? input.effectiveDate : c.effective_date;
      const nextExpiration = input.expirationDate !== undefined ? input.expirationDate : c.expiry_date;
      const nextNoticeDays = input.renewalNoticeDays ?? c.renewal_notice_days;
      const nextAutoRenew = input.autoRenew !== undefined ? (input.autoRenew ? 1 : 0) : c.auto_renew;

      if (nextEffective && nextExpiration && String(nextExpiration) < String(nextEffective)) {
        throw new Error("Expiration date cannot be earlier than the effective date");
      }

      await conn.query(
        `UPDATE contracts
         SET effective_date = ?, expiry_date = ?, renewal_notice_days = ?, auto_renew = ?
         WHERE id = ?`,
        [nextEffective, nextExpiration, nextNoticeDays, nextAutoRenew, c.id]
      );

      await eventLedgerService.appendEvent(conn, {
        contractId: c.id,
        organizationUuid,
        eventType: "CONTRACT_TERMS_UPDATED",
        actorType: "workspace_user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          effectiveDate: nextEffective,
          expirationDate: nextExpiration,
          renewalNoticeDays: nextNoticeDays,
          autoRenew: Boolean(nextAutoRenew),
        },
      });

      return {
        updated: true,
        effectiveDate: nextEffective,
        expirationDate: nextExpiration,
        renewalNoticeDays: nextNoticeDays,
        autoRenew: Boolean(nextAutoRenew),
      };
    });
  }

  /**
   * Transition post-execution lifecycle state (activate, renew, terminate, archive).
   */
  async transitionLifecycle(
    contractUuid: string,
    organizationUuid: string,
    actor: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string },
    input: TransitionLifecycleInput
  ) {
    return db.transaction(async (conn) => {
      const [rows]: any = await conn.query(
        `SELECT id, execution_status, lifecycle_status, expiry_date
         FROM contracts
         WHERE uuid = ? AND organization_uuid = ?
         FOR UPDATE`,
        [contractUuid, organizationUuid]
      );
      if (!rows || rows.length === 0) throw new Error("Contract not found");
      const c = rows[0];

      if (c.execution_status !== "completed" && input.action !== "archive") {
        throw new Error("Lifecycle transitions (activate/renew/terminate) require a completed contract");
      }

      const nowUtc = new Date().toISOString().slice(0, 19).replace("T", " ");
      let nextLifecycle = c.lifecycle_status;
      let nextExpiration = c.expiry_date;

      if (input.action === "activate") {
        nextLifecycle = "active";
        await conn.query(
          `UPDATE contracts SET lifecycle_status = 'active', effective_date = COALESCE(effective_date, CURRENT_DATE()) WHERE id = ?`,
          [c.id]
        );
      } else if (input.action === "renew") {
        if (!input.newExpirationDate) {
          throw new Error("A new expiration date (YYYY-MM-DD) is required when renewing a contract");
        }
        nextLifecycle = "renewed";
        nextExpiration = input.newExpirationDate;
        await conn.query(
          `UPDATE contracts SET lifecycle_status = 'renewed', expiry_date = ? WHERE id = ?`,
          [input.newExpirationDate, c.id]
        );
      } else if (input.action === "terminate") {
        if (!input.reason || input.reason.trim().length < 5) {
          throw new Error("Please provide a termination reason (at least 5 characters)");
        }
        nextLifecycle = "terminated";
        await conn.query(
          `UPDATE contracts
           SET lifecycle_status = 'terminated', terminated_at_utc = ?, termination_reason = ?
           WHERE id = ?`,
          [nowUtc, input.reason.trim(), c.id]
        );
      } else if (input.action === "archive") {
        nextLifecycle = "archived";
        await conn.query(`UPDATE contracts SET lifecycle_status = 'archived' WHERE id = ?`, [c.id]);
      }

      await eventLedgerService.appendEvent(conn, {
        contractId: c.id,
        organizationUuid,
        eventType: `LIFECYCLE_${input.action.toUpperCase()}`,
        actorType: "workspace_user",
        actorId: actor.userId,
        actorLabel: actor.userLabel,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
          previousLifecycle: c.lifecycle_status,
          nextLifecycle,
          newExpirationDate: nextExpiration ?? null,
          reason: input.reason || null,
        },
      });

      return {
        lifecycleStatus: nextLifecycle,
        expirationDate: nextExpiration,
      };
    });
  }

  /**
   * Sweep completed contracts for an organization to flag 'expiring_soon' and 'expired'
   * (or auto-extend if auto_renew = 1). Safe to trigger on dashboard load or via daily cron.
   */
  async syncOrganizationExpirations(organizationUuid: string) {
    // 1. Mark active/renewed contracts within renewal_notice_days as 'expiring_soon'
    const [soonRes]: any = await db.query(
      `UPDATE contracts
       SET lifecycle_status = 'expiring_soon'
       WHERE organization_uuid = ?
         AND execution_status = 'completed'
         AND lifecycle_status IN ('active', 'renewed')
         AND expiry_date IS NOT NULL
         AND expiry_date >= CURRENT_DATE()
         AND DATEDIFF(expiry_date, CURRENT_DATE()) <= renewal_notice_days`,
      [organizationUuid]
    );

    // 2. Auto-renew contracts with auto_renew = 1 whose expiry_date has passed
    const [autoRenewedRes]: any = await db.query(
      `UPDATE contracts
       SET expiry_date = DATE_ADD(expiry_date, INTERVAL 1 YEAR),
           lifecycle_status = 'renewed'
       WHERE organization_uuid = ?
         AND execution_status = 'completed'
         AND lifecycle_status IN ('active', 'expiring_soon', 'renewed')
         AND auto_renew = 1
         AND expiry_date IS NOT NULL
         AND expiry_date < CURRENT_DATE()`,
      [organizationUuid]
    );

    // 3. Mark non-auto-renewing past-due contracts as 'expired'
    const [expiredRes]: any = await db.query(
      `UPDATE contracts
       SET lifecycle_status = 'expired'
       WHERE organization_uuid = ?
         AND execution_status = 'completed'
         AND lifecycle_status IN ('active', 'expiring_soon', 'renewed')
         AND auto_renew = 0
         AND expiry_date IS NOT NULL
         AND expiry_date < CURRENT_DATE()`,
      [organizationUuid]
    );

    return {
      flaggedExpiringSoon: soonRes?.affectedRows || 0,
      autoRenewed: autoRenewedRes?.affectedRows || 0,
      markedExpired: expiredRes?.affectedRows || 0,
    };
  }
}

export const contractLifecycleService = new ContractLifecycleService();