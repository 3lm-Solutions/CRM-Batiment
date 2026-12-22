import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { type AuthUser, BusinessException } from '../../../common';
import { type MissionStatut, Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { MailService } from '../../core/mail/mail.service';
import { savSousTraitantMail } from '../../core/mail/templates/portails.templates';
import { type MissionEvent, SavEvents } from './sav.events';

/** Missions the subcontractor still works on (the ticket is his until one of these ends). */
export const MISSION_ACTIVE: MissionStatut[] = [
  'TRANSMISE',
  'ACCEPTEE',
  'RDV_PROPOSE',
  'PLANIFIEE',
  'EN_COURS',
  'CR_SOUMIS',
  'REPRISE_DEMANDEE',
];
/** What the subcontractor sees in his portal (not yet sent, refused or cancelled: hidden). */
export const MISSION_VISIBLE: MissionStatut[] = [...MISSION_ACTIVE, 'VALIDEE'];

export const MISSION_INCLUDE = {
  sousTraitant: { select: { id: true, nom: true, userId: true, telephone: true } },
  validePar: { select: { id: true, nom: true, prenom: true } },
  historique: {
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, nom: true, prenom: true, role: true } } },
  },
} satisfies Prisma.MissionSousTraitanceInclude;

const creneau = (d: Date, f: Date) =>
  `${d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' })} de ${d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })} à ${f.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })}`;

/**
 * CDC SAV 14: a ticket (or part of it) given to a subcontracting company.
 *  responsable: propose → transmit → (subcontractor: accept / refuse with reason / ask for
 *  information) → subcontractor names his technician and proposes a slot → responsable validates
 *  the slot (the visit is planned, the client informed) → the technician does the visit and
 *  submits his report → responsable validates, or asks for a re-do. The subcontractor never
 *  closes the ticket: the responsable resolves and closes it.
 * Every step is timestamped in the mission history (CDC 14.7).
 */
@Injectable()
export class SavMissionsService {
  private readonly logger = new Logger(SavMissionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly mail: MailService,
  ) {}

  // ── creation and transmission (responsable SAV) ────────────────────────

  /**
   * A ticket opened on a subcontractor's product: the CRM proposes the mission; it is sent right
   * away when the company does not require the responsable's confirmation (CDC 18).
   */
  async proposerDepuisProduit(ticketId: number) {
    const t = await this.prisma.savTicket.findUnique({
      where: { id: ticketId },
      select: {
        companyId: true,
        sousTraitantId: true,
        company: { select: { savTransmissionManuelle: true } },
      },
    });
    if (!t?.sousTraitantId) return;
    const m = await this.prisma.missionSousTraitance.create({
      data: { companyId: t.companyId, ticketId, sousTraitantId: t.sousTraitantId },
    });
    await this.historiser(
      m.id,
      'A_TRANSMETTRE',
      null,
      'Proposée automatiquement (producteur du produit).',
    );
    if (t.company.savTransmissionManuelle) await this.notifier(m.id, 'A_TRANSMETTRE');
    else await this.envoyer(m.id, null);
  }

  /** The responsable gives (part of) a ticket to a subcontractor of his choice, and sends it. */
  async confier(
    user: AuthUser,
    ticketId: number,
    dto: { sousTraitantId: number; instructions?: string },
  ) {
    const ticket = await this.prisma.savTicket.findFirst({
      where: { id: ticketId, companyId: user.companyId },
      select: { id: true, statut: true },
    });
    if (!ticket) throw new NotFoundException(`Ticket SAV #${ticketId} introuvable`);
    if (['CLOTURE', 'REJETE'].includes(ticket.statut))
      throw new BusinessException('TICKET_FERME', 'Ce ticket est fermé.');
    const st = await this.prisma.sousTraitant.findFirst({
      where: { id: dto.sousTraitantId, companyId: user.companyId, statut: 'ACTIF' },
      select: { id: true },
    });
    if (!st)
      throw new BusinessException(
        'SOUS_TRAITANT_INTROUVABLE',
        'Sous-traitant introuvable ou inactif.',
      );
    const deja = await this.prisma.missionSousTraitance.count({
      where: {
        ticketId,
        sousTraitantId: st.id,
        statut: { in: [...MISSION_ACTIVE, 'A_TRANSMETTRE'] },
      },
    });
    if (deja)
      throw new BusinessException(
        'MISSION_EXISTANTE',
        'Ce sous-traitant a déjà une mission en cours sur ce ticket.',
      );
    const m = await this.prisma.missionSousTraitance.create({
      data: {
        companyId: user.companyId,
        ticketId,
        sousTraitantId: st.id,
        instructions: dto.instructions ?? null,
      },
    });
    await this.historiser(m.id, 'A_TRANSMETTRE', user.id, 'Mission créée par le responsable SAV.');
    await this.envoyer(m.id, user.id);
    return this.mission(user, m.id);
  }

  async transmettre(user: AuthUser, id: number, dto: { instructions?: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['A_TRANSMETTRE']);
    if (dto.instructions !== undefined)
      await this.prisma.missionSousTraitance.update({
        where: { id },
        data: { instructions: dto.instructions },
      });
    await this.envoyer(id, user.id);
    return this.mission(user, id);
  }

  /** Sends the mission: deadline to answer, the ticket shows the subcontractor, email + notification. */
  private async envoyer(id: number, userId: number | null) {
    const m = await this.prisma.missionSousTraitance.findUniqueOrThrow({
      where: { id },
      select: {
        ticketId: true,
        companyId: true,
        sousTraitant: {
          select: {
            id: true,
            nom: true,
            email: true,
            userId: true,
            utilisateur: { select: { actif: true } },
          },
        },
        company: { select: { nom: true, savDelaiAcceptationHeures: true } },
        ticket: {
          select: {
            reference: true,
            titre: true,
            client: { select: { nom: true, prenom: true } },
            clientProduit: { select: { prestation: { select: { nom: true } } } },
          },
        },
      },
    });
    const now = new Date();
    const portail =
      m.sousTraitant.userId && m.sousTraitant.utilisateur?.actif ? m.sousTraitant.userId : null;
    await this.prisma.$transaction([
      this.prisma.missionSousTraitance.update({
        where: { id },
        data: {
          statut: 'TRANSMISE',
          transmiseAt: now,
          reponseAvant: new Date(now.getTime() + m.company.savDelaiAcceptationHeures * 3_600_000),
          relanceNotifieeAt: null,
        },
      }),
      this.prisma.savTicket.update({
        where: { id: m.ticketId },
        data: { sousTraitantId: m.sousTraitant.id },
      }),
    ]);
    await this.historiser(id, 'TRANSMISE', userId, null);
    if (m.sousTraitant.email)
      await this.mail.send(
        m.sousTraitant.email,
        savSousTraitantMail({
          sousTraitantNom: m.sousTraitant.nom,
          entreprise: m.company.nom,
          reference: m.ticket.reference,
          titre: m.ticket.titre,
          produit: m.ticket.clientProduit?.prestation.nom ?? 'un ouvrage que vous avez réalisé',
          clientNom: [m.ticket.client.prenom, m.ticket.client.nom].filter(Boolean).join(' '),
          avecPortail: !!portail,
        }),
      );
    await this.notifier(id, 'TRANSMISE');
  }

  // ── subcontractor's answers ─────────────────────────────────────────────

  async accepter(user: AuthUser, id: number) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['TRANSMISE']);
    await this.maj(id, { statut: 'ACCEPTEE', accepteeAt: new Date() }, user.id, null);
    // His account takes the ticket (he then works it like an agent)
    if (m.sousTraitant.userId)
      await this.prisma.savTicket.update({
        where: { id: m.ticketId },
        data: { assignedToId: m.sousTraitant.userId },
      });
    await this.notifier(id, 'ACCEPTEE');
    return this.mission(user, id);
  }

  async refuser(user: AuthUser, id: number, dto: { motif: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['TRANSMISE', 'ACCEPTEE']);
    await this.maj(id, { statut: 'REFUSEE', refusMotif: dto.motif }, user.id, dto.motif);
    await this.liberer(m.ticketId, m.sousTraitant.userId);
    await this.notifier(id, 'REFUSEE', dto.motif);
    return this.mission(user, id);
  }

  /** Question from the subcontractor: an internal note on the ticket, and the responsable is told. */
  async demanderInfos(user: AuthUser, id: number, dto: { message: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, MISSION_ACTIVE);
    await this.prisma.savTicketNote.create({
      data: {
        ticketId: m.ticketId,
        userId: user.id,
        contenu: `Question du sous-traitant : ${dto.message}`,
      },
    });
    await this.historiser(id, m.statut, user.id, `Demande d’informations : ${dto.message}`);
    await this.notifier(id, 'INFOS', dto.message);
    return this.mission(user, id);
  }

  /** He names his technician and proposes a slot (also after a re-do request, or to move a visit). */
  async proposerRdv(
    user: AuthUser,
    id: number,
    dto: { technicienNom: string; technicienTelephone?: string; debut: Date; fin: Date },
  ) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['ACCEPTEE', 'RDV_PROPOSE', 'PLANIFIEE', 'REPRISE_DEMANDEE']);
    if (dto.fin <= dto.debut)
      throw new BusinessException('CRENEAU_INVALIDE', 'La fin doit être après le début.');
    if (dto.debut < new Date())
      throw new BusinessException('CRENEAU_PASSE', 'Proposez un créneau à venir.');
    const technicienChange = m.technicienNom && m.technicienNom !== dto.technicienNom;
    await this.maj(
      id,
      {
        statut: 'RDV_PROPOSE',
        technicienNom: dto.technicienNom,
        technicienTelephone: dto.technicienTelephone ?? null,
        creneauDebut: dto.debut,
        creneauFin: dto.fin,
        creneauValideAt: null,
      },
      user.id,
      `${technicienChange ? `Technicien changé : ${m.technicienNom} → ${dto.technicienNom}. ` : `Technicien : ${dto.technicienNom}. `}Créneau proposé : ${creneau(dto.debut, dto.fin)}`,
    );
    await this.notifier(id, 'RDV_PROPOSE', creneau(dto.debut, dto.fin));
    return this.mission(user, id);
  }

  // ── responsable: slot, report ───────────────────────────────────────────

  /** Validated slot → the visit is planned in the SAV planning; the ticket (and client) follow. */
  async validerRdv(user: AuthUser, id: number) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['RDV_PROPOSE']);
    const consignes = `Technicien ${m.sousTraitant.nom} : ${m.technicienNom}${m.technicienTelephone ? ` (${m.technicienTelephone})` : ''}${m.instructions ? `\n${m.instructions}` : ''}`;
    const i = await this.prisma.$transaction(async (tx) => {
      // A moved visit replaces the previous planned one
      if (m.interventionId)
        await tx.savIntervention.updateMany({
          where: { id: m.interventionId, statut: 'PLANIFIEE' },
          data: { statut: 'ANNULEE', motif: 'Nouveau créneau validé avec le sous-traitant' },
        });
      return tx.savIntervention.create({
        data: {
          ticketId: m.ticketId,
          technicienId: m.sousTraitant.userId,
          debut: m.creneauDebut!,
          fin: m.creneauFin!,
          consignes,
          createdById: user.id,
        },
      });
    });
    await this.maj(
      id,
      { statut: 'PLANIFIEE', creneauValideAt: new Date(), interventionId: i.id },
      user.id,
      null,
    );
    await this.notifier(id, 'PLANIFIEE', creneau(m.creneauDebut!, m.creneauFin!));
    return { mission: await this.mission(user, id), debut: m.creneauDebut!, fin: m.creneauFin! };
  }

  async refuserRdv(user: AuthUser, id: number, dto: { motif: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['RDV_PROPOSE']);
    await this.maj(
      id,
      { statut: m.interventionId ? 'PLANIFIEE' : 'ACCEPTEE' },
      user.id,
      `Créneau refusé : ${dto.motif}`,
    );
    await this.notifier(id, 'RDV_REFUSE', dto.motif);
    return this.mission(user, id);
  }

  async valider(user: AuthUser, id: number, dto: { commentaire?: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['CR_SOUMIS']);
    await this.maj(
      id,
      { statut: 'VALIDEE', valideeAt: new Date(), validePar: { connect: { id: user.id } } },
      user.id,
      dto.commentaire ?? null,
    );
    await this.notifier(id, 'VALIDEE');
    return this.mission(user, id);
  }

  async demanderReprise(user: AuthUser, id: number, dto: { motif: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['CR_SOUMIS', 'VALIDEE']);
    await this.maj(
      id,
      {
        statut: 'REPRISE_DEMANDEE',
        repriseMotif: dto.motif,
        nbReprises: { increment: 1 },
        valideeAt: null,
      },
      user.id,
      dto.motif,
    );
    await this.notifier(id, 'REPRISE_DEMANDEE', dto.motif);
    return this.mission(user, id);
  }

  async annuler(user: AuthUser, id: number, dto: { motif?: string }) {
    const m = await this.mission(user, id);
    this.assertStatut(m.statut, ['A_TRANSMETTRE', ...MISSION_ACTIVE]);
    await this.maj(id, { statut: 'ANNULEE' }, user.id, dto.motif ?? null);
    await this.liberer(m.ticketId, m.sousTraitant.userId);
    if (m.statut !== 'A_TRANSMETTRE') await this.notifier(id, 'ANNULEE', dto.motif);
    return this.mission(user, id);
  }

  /** « Reprendre en interne »: every mission still running on the ticket is cancelled. */
  async annulerToutes(user: AuthUser, ticketId: number, motif: string) {
    const ms = await this.prisma.missionSousTraitance.findMany({
      where: { ticketId, statut: { in: ['A_TRANSMETTRE', ...MISSION_ACTIVE] } },
      select: { id: true, statut: true },
    });
    for (const m of ms) {
      await this.maj(m.id, { statut: 'ANNULEE' }, user.id, motif);
      if (m.statut !== 'A_TRANSMETTRE') await this.notifier(m.id, 'ANNULEE', motif);
    }
  }

  // ── hooks of the visit (called by SavService) ──────────────────────────

  async surIntervention(interventionId: number, etape: 'DEMARREE' | 'TERMINEE', travaux?: string) {
    const m = await this.prisma.missionSousTraitance.findFirst({
      where: { interventionId, statut: { in: ['PLANIFIEE', 'EN_COURS', 'REPRISE_DEMANDEE'] } },
      select: { id: true },
    });
    if (!m) return;
    if (etape === 'DEMARREE') await this.maj(m.id, { statut: 'EN_COURS' }, null, null);
    else {
      await this.maj(
        m.id,
        { statut: 'CR_SOUMIS', compteRendu: travaux ?? null, crSoumisAt: new Date() },
        null,
        'Compte rendu soumis au contrôle.',
      );
      await this.notifier(m.id, 'CR_SOUMIS');
    }
  }

  // ── reading ─────────────────────────────────────────────────────────────

  /** The subcontractor reads only his own missions (never those not yet sent). */
  async mission(user: AuthUser, id: number) {
    const m = await this.prisma.missionSousTraitance.findFirst({
      where: {
        id,
        companyId: user.companyId,
        ...(user.role === Role.SOUS_TRAITANT && {
          sousTraitant: { userId: user.id },
          statut: { in: [...MISSION_VISIBLE, 'REFUSEE'] },
        }),
      },
      include: MISSION_INCLUDE,
    });
    if (!m) throw new NotFoundException(`Mission #${id} introuvable`);
    return m;
  }

  /** Missions to act on, for the portal home and the responsable's list. */
  async aTraiter(user: AuthUser) {
    const where: Prisma.MissionSousTraitanceWhereInput =
      user.role === Role.SOUS_TRAITANT
        ? {
            companyId: user.companyId,
            sousTraitant: { userId: user.id },
            statut: { in: ['TRANSMISE', 'ACCEPTEE', 'REPRISE_DEMANDEE'] },
          }
        : {
            companyId: user.companyId,
            statut: { in: ['A_TRANSMETTRE', 'RDV_PROPOSE', 'CR_SOUMIS', 'REFUSEE'] },
            ticket: { statut: { notIn: ['CLOTURE', 'REJETE'] } },
          };
    return this.prisma.missionSousTraitance.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 50,
      include: {
        sousTraitant: { select: { id: true, nom: true } },
        ticket: {
          select: {
            id: true,
            reference: true,
            titre: true,
            priorite: true,
            client: { select: { nom: true } },
          },
        },
      },
    });
  }

  // ── alert: no answer in time ────────────────────────────────────────────

  @Cron(CronExpression.EVERY_HOUR, { timeZone: 'Europe/Paris' })
  async relancer(now: Date = new Date()) {
    const rows = await this.prisma.missionSousTraitance.findMany({
      where: { statut: 'TRANSMISE', reponseAvant: { lt: now }, relanceNotifieeAt: null },
      select: { id: true },
    });
    if (!rows.length) return 0;
    const { count } = await this.prisma.missionSousTraitance.updateMany({
      where: { id: { in: rows.map((r) => r.id) }, relanceNotifieeAt: null },
      data: { relanceNotifieeAt: now },
    });
    if (count !== rows.length) return 0;
    for (const r of rows) await this.notifier(r.id, 'SANS_REPONSE');
    this.logger.log(`${rows.length} mission(s) sans réponse du sous-traitant`);
    return rows.length;
  }

  // ── helpers ─────────────────────────────────────────────────────────────

  private assertStatut(actuel: MissionStatut, permis: MissionStatut[]) {
    if (!permis.includes(actuel))
      throw new BusinessException(
        'MISSION_STATUT',
        'Cette action n’est pas possible à cette étape de la mission. Rechargez.',
      );
  }

  private async maj(
    id: number,
    data: Prisma.MissionSousTraitanceUpdateInput,
    userId: number | null,
    commentaire: string | null,
  ) {
    const m = await this.prisma.missionSousTraitance.update({
      where: { id },
      data,
      select: { statut: true },
    });
    await this.historiser(id, m.statut, userId, commentaire);
  }

  private historiser(
    missionId: number,
    statut: MissionStatut,
    userId: number | null,
    commentaire: string | null,
  ) {
    return this.prisma.missionHistorique.create({
      data: { missionId, statut, userId, commentaire },
    });
  }

  /** The ticket is no longer the subcontractor's: back to the responsable to give it to someone else. */
  private async liberer(ticketId: number, stUserId: number | null) {
    const autre = await this.prisma.missionSousTraitance.findFirst({
      where: { ticketId, statut: { in: MISSION_ACTIVE } },
      select: { sousTraitantId: true },
    });
    const t = await this.prisma.savTicket.findUniqueOrThrow({
      where: { id: ticketId },
      select: { assignedToId: true },
    });
    await this.prisma.savTicket.update({
      where: { id: ticketId },
      data: {
        sousTraitantId: autre?.sousTraitantId ?? null,
        ...(stUserId && t.assignedToId === stUserId && { assignedToId: null }),
      },
    });
  }

  private async notifier(missionId: number, type: MissionEvent['type'], detail?: string | null) {
    const m = await this.prisma.missionSousTraitance.findUnique({
      where: { id: missionId },
      select: {
        companyId: true,
        ticketId: true,
        ticket: { select: { reference: true, titre: true } },
        sousTraitant: {
          select: { nom: true, userId: true, utilisateur: { select: { actif: true } } },
        },
      },
    });
    if (!m) return;
    this.events.emit(SavEvents.MISSION, {
      companyId: m.companyId,
      missionId,
      ticketId: m.ticketId,
      reference: m.ticket.reference,
      titre: m.ticket.titre,
      sousTraitantNom: m.sousTraitant.nom,
      sousTraitantUserId: m.sousTraitant.utilisateur?.actif ? m.sousTraitant.userId : null,
      type,
      detail: detail ?? null,
    } satisfies MissionEvent);
  }
}
