import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

/**
 * CDC SAV 4.9 / 6: WhatsApp messages through Meta's WhatsApp Cloud API.
 *
 * Configuration (backend/.env): WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_API_VERSION.
 * Without them every send is logged NON_CONFIGURE and the caller falls back to email.
 *
 * A business may only START a conversation with a template approved by Meta: each event maps to
 * a template name. Default names below; a company can override one with a « modèle de message »
 * whose code is `WA_<EVENEMENT>` (sujet = Meta template name, corps = language code, e.g. fr).
 * The body variables {{1}}, {{2}}… are filled with `params`, in order.
 */
export const WHATSAPP_MODELES: Record<string, { template: string; variables: string[] }> = {
  SAV_CREE: { template: 'sav_ticket_cree', variables: ['Nom du client', 'Référence du ticket'] },
  SAV_SUIVI: {
    template: 'sav_suivi',
    variables: ['Nom du client', 'Référence du ticket', 'Nouveau statut / message'],
  },
  SAV_INTERVENTION: {
    template: 'sav_intervention',
    variables: ['Nom du client', 'Référence du ticket', 'Date et heure (ou « annulée »)'],
  },
  SAV_ENQUETE: {
    template: 'sav_enquete',
    variables: ['Nom du client', 'Référence du ticket', 'Lien de l’enquête'],
  },
  MAINTENANCE_RAPPEL: {
    template: 'maintenance_rappel',
    variables: ['Nom du client', 'Équipement', 'Date'],
  },
};

/** French numbers: 06 12 34 56 78 → 33612345678 (WhatsApp wants digits, country code first). */
export function versE164(tel: string | null | undefined): string | null {
  if (!tel) return null;
  let d = tel.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  else if (d.startsWith('00')) d = d.slice(2);
  else if (/^0[1-9]\d{8}$/.test(d)) d = `33${d.slice(1)}`;
  return /^\d{8,15}$/.test(d) ? d : null;
}

export interface WhatsappResult {
  statut: 'ENVOYE' | 'ECHEC' | 'NON_CONFIGURE';
  envoiId: number;
}

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);

  constructor(private readonly prisma: PrismaService) {}

  get configure() {
    return !!process.env.WHATSAPP_TOKEN?.trim() && !!process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  }

  async envoyer(p: {
    companyId: number;
    telephone: string;
    evenement: string;
    params: string[];
    ticketId?: number | null;
  }): Promise<WhatsappResult> {
    const modele = await this.modele(p.companyId, p.evenement);
    const contenu = `[${modele.template}] ${p.params.join(' | ')}`;
    const log = (
      statut: WhatsappResult['statut'],
      extra: { erreur?: string; fournisseurId?: string } = {},
    ) =>
      this.prisma.envoiNotification
        .create({
          data: {
            companyId: p.companyId,
            canal: 'WHATSAPP',
            destinataire: p.telephone,
            evenement: p.evenement,
            contenu,
            statut,
            ticketId: p.ticketId ?? null,
            ...extra,
          },
        })
        .then((e) => ({ statut, envoiId: e.id }));

    if (!this.configure) return log('NON_CONFIGURE');
    const to = versE164(p.telephone);
    if (!to) return log('ECHEC', { erreur: 'Numéro de téléphone invalide' });
    try {
      const id = await this.appeler(to, modele, p.params);
      this.logger.log(`WhatsApp « ${modele.template} » envoyé à ${to}`);
      return log('ENVOYE', { fournisseurId: id });
    } catch (e) {
      const cause =
        e instanceof Error
          ? (e.cause as { code?: string; message?: string } | undefined)
          : undefined;
      const erreur =
        (e instanceof Error ? e.message : String(e)) +
        (cause ? ` (${cause.code ?? cause.message})` : '');
      this.logger.error(`Échec WhatsApp « ${modele.template} » à ${to} : ${erreur}`);
      return log('ECHEC', { erreur: erreur.slice(0, 1000) });
    }
  }

  /** Retry of a logged send (cron / admin button). */
  async renvoyer(envoiId: number) {
    const e = await this.prisma.envoiNotification.findUniqueOrThrow({ where: { id: envoiId } });
    const m = e.contenu.match(/^\[([^\]]+)\] (.*)$/s);
    if (!this.configure || !m) return false;
    const modele = await this.modele(e.companyId ?? 0, e.evenement ?? '');
    try {
      const id = await this.appeler(
        versE164(e.destinataire) ?? e.destinataire,
        { ...modele, template: m[1] },
        m[2].split(' | '),
      );
      await this.prisma.envoiNotification.update({
        where: { id: envoiId },
        data: { statut: 'ENVOYE', erreur: null, fournisseurId: id, tentatives: { increment: 1 } },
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

  private async modele(companyId: number, evenement: string) {
    const perso = companyId
      ? await this.prisma.modeleMessage.findUnique({
          where: { companyId_code: { companyId, code: `WA_${evenement}` } },
        })
      : null;
    return {
      template:
        perso?.sujet?.trim() || WHATSAPP_MODELES[evenement]?.template || evenement.toLowerCase(),
      langue: perso?.corps?.trim() || 'fr',
    };
  }

  private async appeler(
    to: string,
    modele: { template: string; langue: string },
    params: string[],
  ): Promise<string | undefined> {
    const version = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';
    const url = `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID!.trim()}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN!.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: modele.template,
          language: { code: modele.langue },
          // hello_world (Meta's test template) has no variables: sending any is rejected
          ...(params.length &&
            modele.template !== 'hello_world' && {
              components: [
                {
                  type: 'body',
                  parameters: params.map((text) => ({ type: 'text', text: text.slice(0, 1000) })),
                },
              ],
            }),
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as {
      messages?: { id: string }[];
      error?: { message?: string; code?: number };
    };
    if (!res.ok)
      throw new Error(
        `Meta ${res.status}${body.error?.code ? ` (${body.error.code})` : ''} : ${body.error?.message ?? 'erreur inconnue'}`,
      );
    return body.messages?.[0]?.id;
  }
}
