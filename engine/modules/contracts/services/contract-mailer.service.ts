import { BaseModel } from "@/engine/lib/db/BaseModel"; 

export class ContractMailerService extends BaseModel<any> {
    protected table = '';
  /**
   * 1. Send initial signing invitation link to a participant
   */
  async sendSigningInvitation(params: {
    orgUuid: string;
    toEmail: string;
    recipientName: string;
    contractTitle: string;
    referenceNumber: string;
    signingUrl: string;
    expiresAtUtc: string;
    customMessage?: string; }) {
    const safeCustomMsg = params.customMessage
      ? `<div style="background:#f8f9fa;border-left:4px solid #0d6efd;padding:12px;margin:16px 0;font-size:14px;color:#333;">
           <strong>Message from Sender:</strong><br/>${params.customMessage.replace(/</g, "&lt;")}
         </div>`
      : "";

    const mailBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1e293b;">
        <h2 style="margin-bottom:4px;color:#0f172a;">Signature Requested</h2>
        <p style="color:#64748b;font-size:13px;margin-top:0;">Ref: ${params.referenceNumber}</p>
        <p>Hello <strong>${params.recipientName}</strong>,</p>
        <p>You have been invited to review and electronically sign <strong>${params.contractTitle}</strong>.</p>
        ${safeCustomMsg}
        <div style="margin:24px 0;">
          <a href="${params.signingUrl}"
             style="background:#0f172a;color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:6px;font-weight:bold;display:inline-block;">
            Review &amp; Sign Document
          </a>
        </div>
        <p style="font-size:12px;color:#64748b;">
          This secure signing link expires on <strong>${params.expiresAtUtc.slice(0, 19)} UTC</strong>.
          If the button does not work, copy and paste this URL into your browser:<br/>
          <span style="word-break:break-all;color:#0d6efd;">${params.signingUrl}</span>
        </p>
      </div>
    `;

    await this.SendMail({
      orgUuid: params.orgUuid,
      to: params.toEmail,
      subject: `Action Required: Please sign "${params.contractTitle}" (${params.referenceNumber})`,
      mailBody,
    });
  }

  /**
   * 2. Send 6-digit OTP verification code (Assurance Level >= 2)
   */
  async sendSigningOtp(params: {
    orgUuid: string;
    toEmail: string;
    recipientName: string;
    otpCode: string;
    expiresInMinutes: number;
  }) {
    const mailBody = `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1e293b;">
        <h2 style="color:#0f172a;">Identity Verification Code</h2>
        <p>Hello <strong>${params.recipientName}</strong>,</p>
        <p>Use the 6-digit verification code below to unlock and sign your contract:</p>
        <div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:16px;text-align:center;margin:20px 0;">
          <span style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:6px;color:#0f172a;">
            ${params.otpCode}
          </span>
        </div>
        <p style="font-size:12px;color:#64748b;">
          This code expires in ${params.expiresInMinutes} minutes. Do not share this code with anyone.
        </p>
      </div>
    `;

    await this.SendMail({
      orgUuid: params.orgUuid,
      to: params.toEmail,
      subject: `${params.otpCode} is your contract verification code`,
      mailBody,
    });
  }

  /**
   * 3. Send final executed PDF + Certificate of Execution to all participants
   */
  async sendExecutedCopy(params: {
    orgUuid: string;
    toEmail: string;
    recipientName: string;
    contractTitle: string;
    referenceNumber: string;
    executedSha256: string;
    pdfFilename: string;
    pdfBuffer: Buffer;
  }) {
    const mailBody = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#1e293b;">
        <h2 style="color:#15803d;">Contract Fully Executed</h2>
        <p style="color:#64748b;font-size:13px;margin-top:0;">Ref: ${params.referenceNumber}</p>
        <p>Hello <strong>${params.recipientName}</strong>,</p>
        <p>All required parties have signed <strong>${params.contractTitle}</strong>. Your finalized PDF copy—including the appended <strong>Certificate of Electronic Execution</strong>—is attached to this email.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:6px;font-family:monospace;font-size:11px;color:#475569;word-break:break-all;">
          Executed PDF SHA-256:<br/>${params.executedSha256}
        </div>
      </div>
    `;

    await this.SendMail({
      orgUuid: params.orgUuid,
      to: params.toEmail,
      subject: `Completed: "${params.contractTitle}" (${params.referenceNumber})`,
      mailBody,
      attachment: [
        {
          filename: params.pdfFilename,
          content: params.pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });
  }
}

export const contractMailerService = new ContractMailerService();