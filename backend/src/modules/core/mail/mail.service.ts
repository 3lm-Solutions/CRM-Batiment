import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { type MailAttachment, MAIL_TRANSPORT, type MailTransport } from './mail.transport';
import type { RenderedMail } from './templates/layout';

/** Optional context of a send, kept in the send log (CDC SAV 4.9: « historique des envois »). */
export interface EnvoiMeta {
  companyId?: number | null;
  evenement?: string;
  ticketId?: number | null;
}

/** Automatic retries of a failed send (cron); the admin can still retry by hand afterwards. */
const MAX_TENTATIVES = 3;

/**
 * Sends rendered templates. Templates live in ./templates (one file per domain);
 * quote, invoice and supplier-order templates are ported with their modules (Steps 6–8).
 *
 * `send` never throws: it returns false on failure and logs. The caller decides what to do
 * (e.g. user creation succeeds and tells the admin the email could not be sent).
 * The old service swallowed errors in dev but threw in prod, after the DB write.
 *
 * With `meta`, the send is recorded in `envois_notification` (status, error, retries by
 * NotificationsEnvoisService). Security emails (passwords, OTP) are never logged with their body.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Third argument: the attached files (quote, invoice, order PDF) or the context to keep in
   * the send log (SAV) — both can be given with `{ ...meta, attachments }`.
   */
  async send(
    to: string,
    mail: RenderedMail,
    options?: MailAttachment[] | (EnvoiMeta & { attachments?: MailAttachment[] }),
  ): Promise<boolean> {
    const attachments = Array.isArray(options) ? options : options?.attachments;
    const meta = Array.isArray(options) ? undefined : options;
    let ok = true;
    let erreur: string | null = null;
    try {
      await this.transport.send({ to, ...mail, ...(attachments?.length ? { attachments } : {}) });
      this.logger.log(`Email « ${mail.subject} » envoyé à ${to}`);
    } catch (error) {
      ok = false;
      erreur = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Échec d'envoi de « ${mail.subject} » à ${to}`,
        error instanceof Error ? error.stack : erreur,
      );
    }
    if (meta) await this.journaliser(to, mail, meta, ok, erreur);
    return ok;
  }

  private async journaliser(
    to: string,
    mail: RenderedMail,
    meta: EnvoiMeta,
    ok: boolean,
    erreur: string | null,
  ) {
    try {
      await this.prisma.envoiNotification.create({
        data: {
          companyId: meta.companyId ?? null,
          canal: 'EMAIL',
          destinataire: to,
          evenement: meta.evenement ?? null,
          sujet: mail.subject,
          contenu: mail.text.slice(0, 10_000),
          // Kept only when it failed: needed to retry
          html: ok ? null : mail.html,
          statut: ok ? 'ENVOYE' : 'ECHEC',
          erreur: erreur?.slice(0, 1000) ?? null,
          ticketId: meta.ticketId ?? null,
        },
      });
    } catch (e) {
      this.logger.warn(
        `Journal des envois indisponible : ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /** Retry of a failed logged email. */
  async renvoyer(envoiId: number): Promise<boolean> {
    const e = await this.prisma.envoiNotification.findUniqueOrThrow({ where: { id: envoiId } });
    if (e.canal !== 'EMAIL' || !e.html || e.tentatives >= MAX_TENTATIVES + 2) return false;
    try {
      await this.transport.send({
        to: e.destinataire,
        subject: e.sujet ?? '',
        html: e.html,
        text: e.contenu,
      });
      await this.prisma.envoiNotification.update({
        where: { id: envoiId },
        data: { statut: 'ENVOYE', erreur: null, html: null, tentatives: { increment: 1 } },
      });
      return true;
    } catch (err) {
      await this.prisma.envoiNotification.update({
        where: { id: envoiId },
        data: {
          erreur: (err instanceof Error ? err.message : String(err)).slice(0, 1000),
          tentatives: { increment: 1 },
        },
      });
      return false;
    }
  }
}

export const MAX_TENTATIVES_ENVOI = MAX_TENTATIVES;
