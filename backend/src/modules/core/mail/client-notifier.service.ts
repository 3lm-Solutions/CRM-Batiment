import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { MailService } from './mail.service';
import { escapeHtml, layout, type RenderedMail } from './templates/layout';
import { WhatsappService } from './whatsapp.service';

export type Canal = 'EMAIL' | 'WHATSAPP' | 'EMAIL_WHATSAPP';
export const CANAUX: Canal[] = ['EMAIL', 'WHATSAPP', 'EMAIL_WHATSAPP'];

/**
 * CDC SAV 4.9 / 6: tells a client through his preferred channel.
 *  - WhatsApp only with his recorded consent and a phone number;
 *  - if WhatsApp is not possible (no consent, not configured, failure), the email goes out instead;
 *  - every send is logged in `envois_notification`.
 */
@Injectable()
export class ClientNotifierService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly whatsapp: WhatsappService,
  ) {}

  async notifier(p: {
    clientId: number;
    companyId: number;
    evenement: string;
    mail: RenderedMail;
    /** Body variables of the WhatsApp template ({{1}}, {{2}}…) */
    whatsapp?: string[];
    ticketId?: number | null;
  }): Promise<{ email: boolean; whatsapp: boolean }> {
    const c = await this.prisma.client.findUnique({
      where: { id: p.clientId },
      select: {
        email: true,
        telephone: true,
        canalPrefere: true,
        consentementWhatsapp: true,
        archivedAt: true,
      },
    });
    if (!c || c.archivedAt) return { email: false, whatsapp: false };
    const meta = { companyId: p.companyId, evenement: p.evenement, ticketId: p.ticketId };

    const veutWa = c.canalPrefere === 'WHATSAPP' || c.canalPrefere === 'EMAIL_WHATSAPP';
    let whatsapp = false;
    if (veutWa && p.whatsapp && c.telephone) {
      if (!c.consentementWhatsapp) {
        await this.prisma.envoiNotification.create({
          data: {
            ...meta,
            canal: 'WHATSAPP',
            destinataire: c.telephone,
            contenu: '—',
            statut: 'SANS_CONSENTEMENT',
            ticketId: p.ticketId ?? null,
          },
        });
      } else {
        const r = await this.whatsapp.envoyer({
          companyId: p.companyId,
          telephone: c.telephone,
          evenement: p.evenement,
          params: p.whatsapp,
          ticketId: p.ticketId,
        });
        whatsapp = r.statut === 'ENVOYE';
      }
    }
    // Email: always unless WhatsApp alone was asked for and delivered
    const email =
      c.email && !(c.canalPrefere === 'WHATSAPP' && whatsapp)
        ? await this.mail.send(
            c.email,
            await this.personnaliser(p.companyId, p.evenement, p.mail, p.whatsapp),
            meta,
          )
        : false;
    return { email, whatsapp };
  }

  /**
   * CDC SAV 6: the company may rewrite the email of an event (« Modèles » screen, code MAIL_<EVENT>).
   * {{1}}, {{2}}… are the same variables as the WhatsApp message. No custom text → the standard email.
   */
  private async personnaliser(
    companyId: number,
    evenement: string,
    standard: RenderedMail,
    vars: string[] = [],
  ): Promise<RenderedMail> {
    const m = await this.prisma.modeleMessage.findUnique({
      where: { companyId_code: { companyId, code: `MAIL_${evenement}` } },
    });
    if (!m?.sujet || !m.corps.trim()) return standard;
    return rendreModeleEmail(m.sujet, m.corps, vars);
  }
}

/** {{n}} → nth variable (unknown ones are left empty); the body becomes paragraphs. */
export function rendreModeleEmail(sujet: string, corps: string, vars: string[]): RenderedMail {
  const r = (s: string) =>
    s.replace(/\{\{\s*(\d+)\s*\}\}/g, (_, n: string) => vars[Number(n) - 1] ?? '');
  const subject = r(sujet).replace(/\s+/g, ' ').trim();
  const text = r(corps).trim();
  const html = layout(
    subject,
    text
      .split(/\n\s*\n/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
      .join('\n'),
  );
  return { subject, html, text };
}
