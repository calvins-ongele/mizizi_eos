import { Buffer } from "node:buffer";
import type { ReactElement } from "react";
import type { Attachment as ResendAttachment } from "resend";
import type { Attachment as NodemailerAttachment } from "nodemailer/lib/mailer";

export type EmailOptions = {
  from: string;
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  react?: ReactElement;
  attachments?: EmailAttachment[];
};

export type EmailAttachment = {
  filename: string;
  contentType?: string;
  contentId?: string;
} & (
  | {
      content: string | Buffer | Uint8Array | ArrayBuffer;
      encoding?: "base64" | "hex" | "utf8";
    }
  | {
      url: string;
    }
);


export function toResendAttachments(
  attachments?: EmailAttachment[]
): ResendAttachment[] | undefined {
  if (!attachments) return undefined;

  return attachments.map((attachment) => {
    const common = {
      filename: attachment.filename,
      contentType: attachment.contentType,
      contentId: attachment.contentId,
    };

    if ("url" in attachment) {
      return {
        ...common,
        path: attachment.url,
      };
    }

    return {
      ...common,
      content: attachment.content,
    };
  });
}

export function toNodemailerAttachments(attachments?: EmailAttachment[]) : NodemailerAttachment[] | undefined
 {
  if (!attachments) return undefined;

  return attachments.map((attachment) => {
    const common = {
      filename: attachment.filename,
      contentType: attachment.contentType,
      cid: attachment.contentId,
    };

    if ("url" in attachment) {
      return {
        ...common,
        path: attachment.url,
      };
    }

    return {
      ...common,
      content:
        typeof attachment.content === "string"
          ? attachment.content
          : attachment.content instanceof ArrayBuffer
            ? Buffer.from(new Uint8Array(attachment.content))
            : Buffer.from(attachment.content),
      encoding: attachment.encoding,
    };
  });
}

/****sample */
/*
const options: EmailOptions = {
  from: "Company <noreply@example.com>",
  to: "customer@example.com",
  subject: "Your invoice",
  html: "<h1>Thank you!</h1>",
  react: <WelcomeEmail name="Calvin" />
  attachments: [
    {
      filename: "invoice.pdf",
      content: pdfBuffer,
      contentType: "application/pdf",
    },
    {
      filename: "logo.png",
      url: "https://example.com/logo.png",
      contentType: "image/png",
      contentId: "company-logo",
    },
  ],
};

option 2
import { readFile } from "node:fs/promises";

const attachment: EmailAttachment = {
  filename: "invoice.pdf",
  content: await readFile("./invoices/invoice.pdf"),
  contentType: "application/pdf",
};

*/


export async function toSendGridAttachments(attachments?: EmailAttachment[]) {
  if (!attachments) return undefined;

  return Promise.all(
    attachments.map(async (attachment) => {
      let buffer: Buffer;

      if ("url" in attachment) {
        const response = await fetch(attachment.url);

        if (!response.ok) {
          throw new Error(`Failed to fetch attachment: ${attachment.filename}` );
        }

        buffer = Buffer.from(await response.arrayBuffer());
      } else if (typeof attachment.content === "string") {
        buffer = Buffer.from(
          attachment.content,
          attachment.encoding ?? "utf8"
        );
      } else if (attachment.content instanceof ArrayBuffer) {
        buffer = Buffer.from(new Uint8Array(attachment.content));
      } else {
        buffer = Buffer.from(attachment.content);
      }

      return {
        content: buffer.toString("base64"),
        filename: attachment.filename,
        type: attachment.contentType,
        disposition: attachment.contentId ? "inline" : "attachment",
        contentId: attachment.contentId,
      };
    })
  );
}