import { ClientNotifierService } from '../../core/mail/client-notifier.service';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import { type AuthUser, BusinessException } from '../../../common';
import type { Env } from '../../../config/env.validation';
import { PrismaService } from '../../../prisma/prisma.service';
import { MailService } from '../../core/mail/mail.service';
import { savEnqueteMail } from '../../core/mail/templates/portails.templates';

/** How long the client can answer after the ticket is closed. */
export const ENQUETE_VALIDITE_JOURS = 30;
/** A note at or below this threshold flags an unhappy client. */
export const SEUIL_MECONTENT = 2;

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Fields of a survey the office may see (never the token hash). */
export const ENQUETE_SELECT = {
  id: true,
  envoyeeAt: true,
  expiresAt: true,
  reponduAt: true,
  note: true,
  commentaire: true,
} as const;

/**
 * Satisfaction survey of after-sales (one per ticket): emailed when the ticket is closed,
 * answered on a public page through a secure link (only the SHA-256 of the token is stored).
 */
@Injectable()
export class SavEnquetesService {
  private readonly logger = new Logger(SavEnquetesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly notifier: ClientNotifierService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Called after closing. Never throws: closing the ticket must not fail because of the survey. */
  async envoyer(ticketId: number): Promise<void> {
    try {
      const t = await this.prisma.savTicket.findUnique({
        where: { id: ticketId },
        select: {
          companyId: true,
          reference: true,
          titre: true,
          enquete: { select: { id: true } },
          clientId: true,
          client: {
            select: { nom: true, prenom: true, email: true, telephone: true, archivedAt: true },
          },
          company: { select: { nom: true } },
        },
      });
      // One survey per ticket: a ticket reopened then closed again is not surveyed twice
      if (!t || t.enquete || (!t.client.email && !t.client.telephone) || t.client.archivedAt)
        return;

      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + ENQUETE_VALIDITE_JOURS * 86_400_000);
      await this.prisma.savEnquete.create({
        data: { companyId: t.companyId, ticketId, tokenHash: sha256(token), expiresAt },
      });
      const base = this.config.get('APP_URL', { infer: true }).replace(/\/$/, '');
      const url = `${base}/sav/enquete/${token}`;
      await this.notifier.notifier({
        clientId: t.clientId,
        companyId: t.companyId,
        evenement: 'SAV_ENQUETE',
        ticketId,
        whatsapp: [[t.client.prenom, t.client.nom].filter(Boolean).join(' '), t.reference, url],
        mail: savEnqueteMail({
          clientNom: [t.client.prenom, t.client.nom].filter(Boolean).join(' '),
          entreprise: t.company.nom,
          reference: t.reference,
          titre: t.titre,
          url,
          expiresAt,
        }),
      });
    } catch (error) {
      this.logger.error(
        `Enquête de satisfaction non envoyée (ticket #${ticketId})`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async resolve(token: string) {
    const e = await this.prisma.savEnquete.findUnique({
      where: { tokenHash: sha256(token) },
      select: {
        ...ENQUETE_SELECT,
        ticket: {
          select: {
            reference: true,
            titre: true,
            company: { select: { nom: true, logo: true, telephone: true, email: true } },
          },
        },
      },
    });
    if (!e) throw new NotFoundException('Lien invalide');
    return e;
  }

  /** What the public page shows. */
  async view(token: string) {
    const e = await this.resolve(token);
    const expire = e.expiresAt < new Date();
    return {
      reference: e.ticket.reference,
      titre: e.ticket.titre,
      entreprise: e.ticket.company,
      expiresAt: e.expiresAt,
      repondu: !!e.reponduAt,
      expire,
      note: e.note,
      commentaire: e.commentaire,
    };
  }

  /** One answer only; the conditional update protects against a double submit. */
  async repondre(token: string, note: number, commentaire?: string) {
    const e = await this.resolve(token);
    if (e.reponduAt)
      throw new BusinessException(
        'ENQUETE_DEJA_REPONDUE',
        'Vous avez déjà répondu à cette enquête. Merci !',
      );
    if (e.expiresAt < new Date())
      throw new BusinessException('ENQUETE_EXPIREE', 'Ce lien a expiré.');
    const { count } = await this.prisma.savEnquete.updateMany({
      where: { id: e.id, reponduAt: null },
      data: { note, commentaire: commentaire?.trim() || null, reponduAt: new Date() },
    });
    if (!count)
      throw new BusinessException(
        'ENQUETE_DEJA_REPONDUE',
        'Vous avez déjà répondu à cette enquête. Merci !',
      );
    return this.view(token);
  }

  /** Average note, response rate and unhappy clients over the last `jours` days (by sending date). */
  async stats(user: AuthUser, jours = 90) {
    const depuis = new Date(Date.now() - jours * 86_400_000);
    const where = { companyId: user.companyId, envoyeeAt: { gte: depuis } };
    const [envoyees, reponses, repartition, mecontents] = await Promise.all([
      this.prisma.savEnquete.count({ where }),
      this.prisma.savEnquete.aggregate({
        where: { ...where, reponduAt: { not: null } },
        _count: { _all: true },
        _avg: { note: true },
      }),
      this.prisma.savEnquete.groupBy({
        by: ['note'],
        where: { ...where, note: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.savEnquete.findMany({
        where: { ...where, note: { lte: SEUIL_MECONTENT } },
        orderBy: { reponduAt: 'desc' },
        take: 20,
        select: {
          note: true,
          commentaire: true,
          reponduAt: true,
          ticket: {
            select: {
              id: true,
              reference: true,
              titre: true,
              client: { select: { id: true, nom: true, prenom: true } },
            },
          },
        },
      }),
    ]);
    const nbReponses = reponses._count._all;
    return {
      jours,
      envoyees,
      reponses: nbReponses,
      tauxReponse: envoyees ? Math.round((nbReponses / envoyees) * 100) : null,
      moyenne: reponses._avg.note === null ? null : Math.round(reponses._avg.note * 10) / 10,
      repartition: [1, 2, 3, 4, 5].map((n) => ({
        note: n,
        nombre: repartition.find((r) => r.note === n)?._count._all ?? 0,
      })),
      mecontents,
    };
  }
}
