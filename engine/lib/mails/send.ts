import nodemailer, { Transporter } from "nodemailer"; 
import { EmailOptions, toNodemailerAttachments, toSendGridAttachments } from "./email.types"; 
import { Resend } from 'resend';  
import sgMail from "@sendgrid/mail";
import { renderToStaticMarkup } from "react-dom/server";

let transporter: Transporter | null = null;

/**
 * Initializes the SMTP transporter once
 */
function getTransporter(): Transporter {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  }); 

  return transporter;
}

/**
 * Sends an email
 */
export async function sendMailNodemailer(options: EmailOptions) {
  const transport = getTransporter();

  if (process.env.NODE_ENV == "production") {

  const info = transport.sendMail({
    from: options.from,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    attachments: toNodemailerAttachments(options.attachments)
  });

  if (process.env.NODE_ENV !== "production") {
    console.log("Email sent:");
 
  }

  return info;
 }
 return null;
}
 

/**
 * 
 * @param options 
 * @param apiKey 
 * @returns usage example
 * const response = await sendMailResend(options, apiKey); 
    const result = await response.json(); 
    if (!response.ok) {
      console.error("Email failed:", result.error.message);
      return;
    } 
    console.log("Email ID:", result.data.id);
 */
export async function sendMailResend(options: EmailOptions, apiKey?: string ): Promise<Response> {
  try {
    const key = process.env.SELF_HOSTED === "Y" ? apiKey : process.env.RESEND_API_KEY;

    if (!key) {
      return Response.json(
        {
          success: false,
          error: {
            message: "Resend API key is missing."
          }
        },
        { status: 500 }
      );
    }

    const resend = new Resend(key);

    const { data, error } = await resend.emails.send({
      from: options.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments,
      react: options.react
    });

    if (error) {
      return Response.json(
        {
          success: false,
          error: {
            name: error.name,
            message: error.message,
          }
        },
        { status: 400 }
      );
    }

    return Response.json({
      success: true,
      data: {
        id: data?.id,
        message: "Email submitted successfully."
      }
    });

  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "An unexpected error occurred.";

    return Response.json(
      {
        success: false,
        error: {
          message
        }
      },
      { status: 500 }
    );
  }
}


 

/**
 * 
 * @param options 
 * @param apiKey 
 * @returns sample usage
 * const response = await sendMailSendGrid({
    from: "Company <noreply@example.com>",
    to: "customer@example.com",
    subject: "Your invoice",
    react: <InvoiceEmail />,
    attachments: [
      {
        filename: "invoice.pdf",
        content: pdfBuffer,
        contentType: "application/pdf",
      }
    ]
  });

  const result = await response.json();
 */
export async function sendMailSendGrid(options: EmailOptions, apiKey?: string): Promise<Response> {
  try {
    const key = process.env.SELF_HOSTED === "Y" ? apiKey : process.env.SENDGRID_API_KEY;

    if (!key) {
      return Response.json(
        {
          success: false,
          error: {
            message: "SendGrid API key is missing."
          }
        },
        { status: 500 }
      );
    }

    sgMail.setApiKey(key); 
    const html = options.html ?? (options.react ? renderToStaticMarkup(options.react) : undefined);

    if (!html && !options.text) {
      return Response.json(
        {
          success: false,
          error: {
            message: "Email must contain HTML, React or text content."
          }
        },
        { status: 400 }
      );
    }

    const attachments = await toSendGridAttachments(
      options.attachments
    );

    const [result] = await sgMail.send({
      from: options.from,
      to: options.to,
      subject: options.subject,
      text: options.text ?? '',
      html,
      attachments,
    });

    return Response.json({
      success: true,
      data: {
        message: "Email submitted successfully.",
        statusCode: result.statusCode,
        messageId: result.headers?.["x-message-id"] ?? null,
      }
    });

  } catch (err: unknown) {
    const error = err as {
      message?: string;
      response?: {
        statusCode?: number;
        body?: unknown;
      };
    };

    return Response.json(
      {
        success: false,
        error: {
          message: error.message ?? "SendGrid email sending failed.",
          details: error.response?.body ?? null,
        }
      },
      {
        status: error.response?.statusCode ?? 500
      }
    );
  }
}




