import { db } from "@/engine/lib/db/mysql.client";
import { eventLedgerService } from "./event-ledger.service";
import { contractMailerService } from "./contract-mailer.service";

export class ContractRemindersService {
  /**
   * Manually or automatically nudge pending/viewed signers on an active contract.
   * Enforces a minimum cooldown (default 24h) unless forced by an owner.
   */
  async sendSigningReminders(params: {
    contractUuid: string;
    organizationUuid: string;
    originUrl: string;
    actor?: { userId: string; userLabel: string; ipAddress?: string; userAgent?: string };
    cooldownHours?: number;
    force?: boolean;
  }) {
    const cooldownHours = params.cooldownHours ?? 24;

    const rows = await db.query<any[]>(
      `SELECT
          c.id AS contract_id,
          c.uuid AS contract_uuid,
          c.title AS contract_title,
          c.reference_number,
          c.execution_status,
          c.expiry_date,
          css.id AS session_id,
          css.uuid AS session_uuid,
          css.status AS session_status,
          css.reminder_count,
          css.last_reminded_at_utc,
          cp.id AS participant_id,
          cp.full_name,
          cp.email
       FROM contracts c
       JOIN contract_signing_sessions css ON css.contract_id = c.id
       JOIN contract_participants cp ON cp.id = css.participant_id
       WHERE c.uuid = ?
         AND c.organization_uuid = ?
         AND c.execution_status IN ('sent', 'partially_signed')
         AND css.status IN ('pending', 'viewed', 'otp_verified')`,
      [params.contractUuid, params.organizationUuid]
    );

    if (!rows || rows.length === 0) {
      throw new Error("No eligible pending signing sessions found for this contract.");
    }

    const now = new Date();
    const nowMysql = now.toISOString().slice(0, 19).replace("T", " ");
    const eligible = rows.filter((r) => {
      if (params.force || !r.last_reminded_at_utc) return true;
      const lastMs = new Date(String(r.last_reminded_at_utc).replace(" ", "T") + "Z").getTime();
      return now.getTime() - lastMs >= cooldownHours * 3600 * 1000;
    });

    let sentCount = 0;
    for (const item of eligible) {
      const signingUrl = `${params.originUrl}/e-contracts/sign/${item.session_uuid}`;

      await contractMailerService.sendSigningReminder({
        orgUuid: params.organizationUuid,
        toEmail: item.email,
        recipientName: item.full_name,
        contractTitle: item.contract_title,
        referenceNumber: item.reference_number,
        signingUrl,
        expiryDate: String(item.expiry_date ?? '').slice(0, 10)  
      });

      await db.transaction(async (conn) => {
        await conn.query(
          `UPDATE contract_signing_sessions
           SET reminder_count = reminder_count + 1,
               last_reminded_at_utc = ?
           WHERE id = ?`,
          [nowMysql, item.session_id]
        );

        await eventLedgerService.appendEvent(conn, {
          contractId: item.contract_id,
          organizationUuid: params.organizationUuid,
          eventType: "SIGNING_REMINDER_SENT",
          actorType: params.actor ? "workspace_user" : "system_user",
          actorId: params.actor?.userId || "system",
          actorLabel: params.actor?.userLabel || "Automated Reminder Job",
          ipAddress: params.actor?.ipAddress,
          userAgent: params.actor?.userAgent,
          metadata: {
            participantId: item.participant_id,
            participantEmail: item.email,
            sessionUuid: item.session_uuid,
            reminderNumber: Number(item.reminder_count || 0) + 1,
          },
        });
      });

      sentCount += 1;
    }

    return {
      totalOpenSessions: rows.length,
      remindersSent: sentCount,
      skippedCooldown: rows.length - sentCount,
    };
  }

  /**
   * Dispatch expiry/expiring-soon email alerts once per stage for an organization.
   */
  async dispatchExpiryReminders(organizationUuid: string, originUrl: string) {
    const candidates = await db.query<any[]>(
      `SELECT
          c.id,
          c.uuid,
          c.title,
          c.reference_number,
          c.lifecycle_status,
          c.expiry_date,
          c.expiry_reminder_sent_at_utc,
          c.expired_notice_sent_at_utc,
          u.email AS owner_email,
          u.name AS owner_name
       FROM contracts c
       LEFT JOIN users u ON u.id = c.owner_user_id
       WHERE c.organization_uuid = ?
         AND c.execution_status = 'completed'
         AND (
           (c.lifecycle_status = 'expiring_soon' AND c.expiry_reminder_sent_at_utc IS NULL)
           OR
           (c.lifecycle_status = 'expired' AND c.expired_notice_sent_at_utc IS NULL)
         )`,
      [organizationUuid]
    );

    const nowMysql = new Date().toISOString().slice(0, 19).replace("T", " ");
    let dispatched = 0;

    for (const c of candidates || []) {
      if (!c.owner_email) continue;
      const isExpired = c.lifecycle_status === "expired";

      await contractMailerService.sendExpiryNotice({
        orgUuid: organizationUuid,
        toEmail: c.owner_email,
        ownerName: c.owner_name || "Contract Owner",
        contractTitle: c.title,
        referenceNumber: c.reference_number,
        lifecycleStatus: c.lifecycle_status,
        expiryDate: String(c.expiry_date ?? '').slice(0, 10),
        contractUrl: `${originUrl}/contract-center/${c.uuid}`,
      });

      await db.transaction(async (conn) => {
        if (isExpired) {
          await conn.query(
            `UPDATE contracts SET expired_notice_sent_at_utc = ? WHERE id = ?`,
            [nowMysql, c.id]
          );
        } else {
          await conn.query(
            `UPDATE contracts SET expiry_reminder_sent_at_utc = ? WHERE id = ?`,
            [nowMysql, c.id]
          );
        }

        await eventLedgerService.appendEvent(conn, {
          contractId: c.id,
          organizationUuid,
          eventType: isExpired ? "EXPIRY_NOTICE_SENT" : "EXPIRING_SOON_REMINDER_SENT",
          actorType: "system_user",
          actorId: "system",
          actorLabel: "Lifecycle Reminder Engine",
          metadata: {
            lifecycleStatus: c.lifecycle_status,
            expiryDate: c.expiry_date ? String(c.expiry_date).slice(0, 10) : null,
            recipientEmail: c.owner_email,
          },
        });
      });

      dispatched += 1;
    }

    return { dispatched };
  }

  /**
   * Executed periodically by cron:
   * 1. Updates lifecycle_status (expiring_soon / auto-renew / expired)
   * 2. Sends one-time expiry/expiring-soon notices to contract owners
   * 3. Sends automated signing reminders for open sessions past cooldown
   */
  async runScheduledSweep(params: {
    originUrl: string;
    organizationUuid?: string;
    signingCooldownHours?: number;
  }) {
    const { contractLifecycleService } = await import("./lifecycle.service");

    const orgRows: any[] = params.organizationUuid
      ? [{ uuid: params.organizationUuid }]
      : await db.query<any[]>(
          `SELECT DISTINCT organization_uuid AS uuid
           FROM contracts
           WHERE execution_status IN ('sent', 'partially_signed', 'completed')`
        );

    const summary = {
      organizationsProcessed: 0,
      expiringSoonFlagged: 0,
      autoRenewed: 0,
      markedExpired: 0,
      expiryNoticesSent: 0,
      signingRemindersSent: 0,
    };

    for (const org of orgRows || []) {
      const orgUuid = org.uuid;
      if (!orgUuid) continue;

      summary.organizationsProcessed += 1;

      const syncRes = await contractLifecycleService.syncOrganizationExpirations(orgUuid);
      summary.expiringSoonFlagged += syncRes.flaggedExpiringSoon;
      summary.autoRenewed += syncRes.autoRenewed;
      summary.markedExpired += syncRes.markedExpired;

      const noticeRes = await this.dispatchExpiryReminders(orgUuid, params.originUrl);
      summary.expiryNoticesSent += noticeRes.dispatched;

      // Find in-flight contracts with open sessions and nudge eligible signers
      const activeContracts = await db.query<any[]>(
        `SELECT DISTINCT c.uuid
         FROM contracts c
         JOIN contract_signing_sessions css ON css.contract_id = c.id
         WHERE c.organization_uuid = ?
           AND c.execution_status IN ('sent', 'partially_signed')
           AND css.status IN ('pending', 'viewed', 'otp_verified')`,
        [orgUuid]
      );

      for (const ac of activeContracts || []) {
        try {
          const remRes = await this.sendSigningReminders({
            contractUuid: ac.uuid,
            organizationUuid: orgUuid,
            originUrl: params.originUrl,
            cooldownHours: params.signingCooldownHours ?? 48,
            force: false,
          });
          summary.signingRemindersSent += remRes.remindersSent;
        } catch {
          // Ignore contracts with no eligible signers after cooldown check
        }
      }
    }

    return summary;
  }
}

export const contractRemindersService = new ContractRemindersService();