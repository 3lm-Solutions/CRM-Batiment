import { Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

/** File attached to an email (16/11: the quote / invoice PDF). */
export interface MailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  /** Plain-text version: better deliverability, and readable in logs/tests */
  text: string;
  attachments?: MailAttachment[];
}

/** Abstraction over "how an email leaves the app" — swapped for a fake in tests. */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}

export const MAIL_TRANSPORT = Symbol('MAIL_TRANSPORT');

export class SmtpMailTransport implements MailTransport {
  private readonly transporter: Transporter;

  constructor(
    options: { host: string; port: number; secure: boolean; user?: string; pass?: string },
    private readonly from: string,
  ) {
    this.transporter = createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      auth: options.user ? { user: options.user, pass: options.pass } : undefined,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 12_000,
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}

/** Used when MAIL_HOST is empty: prints the email (text version) in the API console. */
export class ConsoleMailTransport implements MailTransport {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    this.logger.log(
      `\n──── EMAIL (non envoyé, MAIL_HOST vide) ────\nÀ     : ${message.to}\nSujet : ${message.subject}\n${(message.attachments ?? []).map((a) => `PJ    : ${a.filename} (${a.content.length} octets)\n`).join('')}\n${message.text}\n────────────────────────────────────────────`,
    );
    return Promise.resolve();
  }
}

/** Uses Resend HTTP REST API (port 443) when SMTP ports are blocked (e.g. Render free tier). */
export class ResendMailTransport implements MailTransport {
  private readonly logger = new Logger('ResendMail');

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: MailMessage): Promise<void> {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        // a provider that does not answer must not hold the request until Vercel's 60 s limit
        signal: AbortSignal.timeout(15_000),
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
          ...(message.attachments?.length
            ? {
                attachments: message.attachments.map((a) => ({
                  filename: a.filename,
                  content: a.content.toString('base64'),
                })),
              }
            : {}),
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`Erreur d'envoi Resend (${response.status}): ${err}`);
        throw new Error(`Resend API error (${response.status}): ${err}`);
      }

      this.logger.log(`Email envoyé via Resend à ${message.to} : "${message.subject}"`);
    } catch (error) {
      this.logger.error(`Échec envoi Resend : ${String(error)}`);
      throw error;
    }
  }
}
