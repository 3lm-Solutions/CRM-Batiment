import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  type AuthUser,
  BusinessException,
  paginate,
  ReferencePrefix,
  ReferenceService,
  toSkipTake,
} from '../../../common';
import {
  Prisma,
  Role,
  SavInterventionStatut,
  SavTicketCategorie,
  SavTicketStatut,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { MailService } from '../../core/mail/mail.service';
import { FICHIER_SELECT, FichiersService } from '../../core/storage/fichiers.service';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { savSuiviClientMail } from '../../core/mail/templates/portails.templates';
import {
  AnnulerInterventionDto,
  CreateSavTicketDto,
  PhotosInterventionDto,
  PlanifierInterventionDto,
  ReplanifierInterventionDto,
  SignerInterventionDto,
  TerminerInterventionDto,
  QuerySavDto,
  ResoudreSavDto,
  SavNoteDto,
  UpdateSavTicketDto,
} from './sav.dto';
import { type SavEvent, SavEvents } from './sav.events';
import { SavMachine } from './sav-status';
import { eligibiliteSav } from './sav-rules';
import { echeanceParDefaut, SAV_TERMINE } from './sav-delais';
import { savScope } from './sav-scope';
import { ENQUETE_SELECT, SavEnquetesService } from './sav-enquetes.service';
import { MISSION_INCLUDE, SavMissionsService } from './sav-missions.service';
import { SavPlanningService } from './sav-planning.service';
import { ClientNotifierService } from '../../core/mail/client-notifier.service';

/** Internal only: the visit (date or « annulée ») sent as the WhatsApp « intervention » message. */
type Visite = { visite?: string };

/** Status words of the WhatsApp follow-up message. */
const STATUT_CLIENT: Partial<Record<SavTicketStatut, string>> = {
  OUVERT: 'demande enregistrée',
  EN_COURS: 'prise en charge',
  PLANIFIE: 'intervention planifiée',
  EN_ATTENTE_CLIENT: 'en attente de votre retour',
  RESOLU: 'résolu',
  CLOTURE: 'clôturé',
  REJETE: 'non retenu',
};

const INCLUDE = {
  client: { select: { id: true, nom: true, prenom: true, telephone: true } },
  devis: { select: { id: true, reference: true } },
  facture: { select: { id: true, reference: true } },
  chantier: { select: { id: true, reference: true } },
  createur: { select: { id: true, nom: true, prenom: true } },
  assignedTo: { select: { id: true, nom: true, prenom: true } },
  sousTraitant: { select: { id: true, nom: true, userId: true } },
  clientProduit: { select: { id: true, prestation: { select: { id: true, nom: true } } } },
  notes: {
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, nom: true, prenom: true } } },
  },
  historique: {
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { id: true, nom: true, prenom: true } } },
  },
  // Ticket photos only; those of a visit are listed under it
  photos: {
    where: { savInterventionId: null },
    orderBy: { createdAt: 'asc' },
    select: { ...FICHIER_SELECT, uploadedById: true },
  },
  interventions: {
    orderBy: { debut: 'asc' },
    include: {
      technicien: { select: { id: true, nom: true, prenom: true } },
      photos: {
        orderBy: { createdAt: 'asc' },
        select: { ...FICHIER_SELECT, uploadedById: true, savPhase: true, legende: true },
      },
    },
  },
  enquete: { select: ENQUETE_SELECT },
  missions: { orderBy: { createdAt: 'asc' }, include: MISSION_INCLUDE },
  logement: { select: { id: true, batiment: true, etage: true, numero: true } },
  equipement: { select: { id: true, categorie: true, marque: true, modele: true } },
  ordreMaintenance: { select: { id: true, reference: true } },
} satisfies Prisma.SavTicketInclude;

/** Photos per ticket (C42 of 21/10): enough to show the problem, small enough for a phone upload. */
export const MAX_PHOTOS_PAR_TICKET = 10;
export const MAX_PHOTOS_CLIENT = 5;
export const MAX_PHOTOS_PAR_INTERVENTION = 12;

@Injectable()
export class SavService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly references: ReferenceService,
    private readonly events: EventEmitter2,
    private readonly mail: MailService,
    private readonly notifier: ClientNotifierService,
    private readonly fichiers: FichiersService,
    private readonly enquetes: SavEnquetesService,
    private readonly missions: SavMissionsService,
    private readonly planning: SavPlanningService,
  ) {}

  async findAll(user: AuthUser, query: QuerySavDto) {
    const where = this.where(user, query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.savTicket.findMany({
        where,
        // PostgreSQL orders enums by declaration (BASSE < … < URGENTE): urgent first, across ALL pages
        orderBy: [{ priorite: 'desc' }, { createdAt: 'desc' }],
        include: {
          client: { select: { id: true, nom: true } },
          assignedTo: { select: { id: true, nom: true, prenom: true } },
          sousTraitant: { select: { id: true, nom: true, userId: true } },
          clientProduit: { select: { id: true, prestation: { select: { id: true, nom: true } } } },
        },
        ...toSkipTake(query),
      }),
      this.prisma.savTicket.count({ where }),
    ]);
    return paginate(rows, total, query);
  }

  /** Filters of the list (also used by the export). */
  where(user: AuthUser, query: Omit<QuerySavDto, 'page' | 'limit'>): Prisma.SavTicketWhereInput {
    // The role scope (e.g. a chef's own job sites) is ANDed with the filters: a filter or a
    // search can narrow it but never replace it (a spread let `chefChantierId: undefined`
    // or a search `OR` silently override the scope).
    return {
      AND: [
        this.scope(user),
        {
          statut: query.statuts?.length ? { in: query.statuts } : undefined,
          priorite: query.priorite,
          categorie: query.categorie,
          clientId: query.clientId,
          assignedToId: query.assignedToId,
          sousTraitantId: query.sousTraitantId,
          ...(query.enRetard && {
            dateEcheance: { lt: new Date() },
            statut: { notIn: SAV_TERMINE, ...(query.statuts?.length && { in: query.statuts }) },
          }),
          ...(query.search && {
            OR: [
              { reference: { contains: query.search, mode: 'insensitive' } },
              { titre: { contains: query.search, mode: 'insensitive' } },
              { client: { nom: { contains: query.search, mode: 'insensitive' } } },
            ],
          }),
        },
      ],
    };
  }

  /**
   * Duplicate detection: tickets still open for the same client (and same job site when given),
   * shown before creating a new one so the team adds to the existing ticket instead.
   */
  async doublons(
    user: AuthUser,
    clientId: number | undefined,
    chantierId: number | undefined,
    logementId?: number,
  ) {
    if (!clientId && !chantierId) return [];
    return this.prisma.savTicket.findMany({
      where: {
        ...this.scope(user),
        ...(clientId && { clientId }),
        ...(chantierId && { chantierId }),
        // Collective housing: a ticket of another flat is not a duplicate (CDC 4.3)
        ...(logementId && { OR: [{ logementId }, { logementId: null }] }),
        statut: {
          notIn: [SavTicketStatut.RESOLU, SavTicketStatut.CLOTURE, SavTicketStatut.REJETE],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        reference: true,
        titre: true,
        statut: true,
        createdAt: true,
        chantier: { select: { reference: true } },
        logement: { select: { batiment: true, numero: true } },
      },
    });
  }

  async findOne(user: AuthUser, id: number) {
    const ticket = await this.prisma.savTicket.findFirst({
      where: { id, ...this.scope(user) },
      include: INCLUDE,
    });
    if (!ticket) throw new NotFoundException(`Ticket #${id} introuvable`);
    // 29/10: the chef de chantier has no access to invoices — not even their reference
    return user.role === Role.CHEF_CHANTIER ? { ...ticket, facture: null } : ticket;
  }

  async create(user: AuthUser, dto: CreateSavTicketDto) {
    if (user.role === Role.CHEF_CHANTIER) dto = await this.chefDto(user, dto);
    await this.assertLinks(user.companyId, dto);
    await this.assertAssignee(user.companyId, dto.assignedToId);
    const route = await this.routage(user.companyId, dto.clientId, dto.clientProduitId);
    if (route.chantierId && !dto.chantierId) dto = { ...dto, chantierId: route.chantierId };
    // Étape 2 (26/10): only on a finished job site, within the SAV period — the ADMIN may override.
    // A product without job site (sold / installed apart) is under its producer's guarantee.
    const exception =
      route.produit && !dto.chantierId
        ? null
        : await this.assertSavPossible(
            user.companyId,
            dto.chantierId,
            user.role === Role.ADMIN || user.role === Role.RESPONSABLE_SAV,
          );

    const ticket = await this.prisma.$transaction(async (tx) => {
      const created = await tx.savTicket.create({
        data: {
          ...dto,
          // Due date: the one given, else the default delay of the priority
          dateEcheance: dto.dateEcheance
            ? new Date(dto.dateEcheance)
            : echeanceParDefaut(dto.priorite ?? 'NORMALE', new Date()),
          companyId: user.companyId,
          createurId: user.id,
          // Producer of the product: proposed as subcontractor (a mission, CDC 14.3)
          sousTraitantId: route.sousTraitantId,
          reference: await this.references.next(ReferencePrefix.SAV, user.companyId, tx),
        },
      });
      await tx.savTicketHistorique.create({
        data: { ticketId: created.id, statut: 'OUVERT', userId: user.id },
      });
      // Traceability of the override (internal note, never shown to the client)
      if (exception)
        await tx.savTicketNote.create({
          data: {
            ticketId: created.id,
            userId: user.id,
            contenu: `Ouvert par un administrateur hors règle SAV : ${exception}`,
          },
        });
      return created;
    });
    // The subcontractor is told by his own notification (link to his portal)
    this.emit(SavEvents.CREE, ticket);
    await this.missions.proposerDepuisProduit(ticket.id);
    // CDC 4.9: acknowledgement to the client (email / WhatsApp « ticket créé »)
    await this.notifyClient(ticket.id, { statut: 'OUVERT', creation: true });
    return this.findOne(user, ticket.id);
  }

  async update(user: AuthUser, id: number, dto: UpdateSavTicketDto) {
    const ticket = await this.findOne(user, id);
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Un ticket clôturé ne se modifie plus.');
    await this.assertAssignee(user.companyId, dto.assignedToId);
    if (dto.logementId) {
      const ok = await this.prisma.logement.count({
        where: {
          id: dto.logementId,
          companyId: user.companyId,
          chantierId: ticket.chantier?.id ?? -1,
        },
      });
      if (!ok)
        throw new BusinessException(
          'LIEN_INVALIDE',
          'Ce logement n’appartient pas au chantier du ticket.',
        );
    }

    // A new priority moves the due date (from the creation), unless a date is given at the same time
    // `new Date`: a date-only value ("2026-12-01") passes @IsDateString but Prisma wants a full ISO date
    const dateEcheance =
      dto.dateEcheance !== undefined
        ? dto.dateEcheance
          ? new Date(dto.dateEcheance)
          : null
        : dto.priorite && dto.priorite !== ticket.priorite
          ? echeanceParDefaut(dto.priorite, ticket.createdAt)
          : undefined;
    const echeanceChange =
      dateEcheance !== undefined &&
      (dateEcheance?.getTime() ?? null) !== (ticket.dateEcheance?.getTime() ?? null);
    const updated = await this.prisma.savTicket.update({
      where: { id },
      data: {
        ...dto,
        dateEcheance,
        // New due date: a new overdue alert will be due if it is missed too
        ...(echeanceChange && { retardNotifieAt: null }),
      },
    });
    if (dto.assignedToId && dto.assignedToId !== ticket.assignedTo?.id)
      this.emit(SavEvents.ASSIGNE, updated);
    return this.findOne(user, id);
  }

  /** prendre-en-charge / attente-client / resoudre / cloturer / rouvrir */
  async transition(
    user: AuthUser,
    id: number,
    to: SavTicketStatut,
    dto: ResoudreSavDto & Visite = {},
  ) {
    const ticket = await this.findOne(user, id);
    SavMachine.assert(ticket.statut, to);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.savTicket.updateMany({
        where: { id, statut: ticket.statut },
        data: {
          statut: to,
          ...(to === 'RESOLU' && { dateResolution: new Date() }),
          ...(to === 'EN_COURS' && ticket.statut === 'RESOLU' && { dateResolution: null }),
          ...(to === 'REJETE' && { dateResolution: new Date() }),
          // Closed without going through RESOLU (duplicate, no follow-up…): it ends now
          ...(to === 'CLOTURE' && !ticket.dateResolution && { dateResolution: new Date() }),
          ...(to === 'EN_COURS' && ticket.statut === 'REJETE' && { dateResolution: null }),
          // Taking a ticket assigns it to you if nobody had it
          ...(to === 'EN_COURS' && !ticket.assignedTo && { assignedToId: user.id }),
        },
      });
      if (!count)
        throw new BusinessException(
          'TICKET_MODIFIE',
          'Le ticket vient de changer de statut. Rechargez.',
        );
      await tx.savTicketHistorique.create({ data: { ticketId: id, statut: to, userId: user.id } });
      if (dto.note) {
        await tx.savTicketNote.create({
          data: {
            ticketId: id,
            userId: user.id,
            contenu: dto.note,
            visibleClient: !!dto.visibleClient,
          },
        });
      }
    });
    // Follow-up for the client (decision G of 20/10): every status change is emailed to him
    await this.notifyClient(id, {
      statut: to,
      message: dto.visibleClient ? dto.note : null,
      visite: dto.visite,
    });
    // Satisfaction survey (once per ticket) when it is closed
    if (to === 'CLOTURE') await this.enquetes.envoyer(id);
    return this.findOne(user, id);
  }

  async addNote(user: AuthUser, id: number, dto: SavNoteDto & Visite) {
    const ticket = await this.findOne(user, id);
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Un ticket clôturé ne reçoit plus de notes.');
    await this.prisma.savTicketNote.create({
      data: {
        ticketId: id,
        userId: user.id,
        contenu: dto.contenu,
        visibleClient: !!dto.visibleClient,
      },
    });
    // A reply to the client shows in his online space and is emailed to him
    if (dto.visibleClient)
      await this.notifyClient(id, { message: dto.contenu, visite: dto.visite });
    return this.findOne(user, id);
  }

  // ── interventions (CDC SAV 4.5 / 11): visits of a technician, several per ticket ──

  async planifierIntervention(user: AuthUser, id: number, dto: PlanifierInterventionDto) {
    const ticket = await this.findOne(user, id);
    if (['RESOLU', 'CLOTURE', 'REJETE'].includes(ticket.statut))
      throw new BusinessException(
        'TICKET_FERME',
        'Rouvrez le ticket avant de planifier une intervention.',
      );
    // CDC 14.3: the subcontractor proposes a slot in his mission; the responsable validates it
    if (user.role === Role.SOUS_TRAITANT)
      throw new BusinessException(
        'PROPOSER_CRENEAU',
        'Proposez un créneau depuis la mission : le responsable SAV le valide.',
      );
    const { debut, fin } = await this.assertCreneau(user, dto, undefined, id);
    const visite = creneau(debut, fin);
    await this.prisma.savIntervention.create({
      data: {
        ticketId: id,
        technicienId: dto.technicienId ?? null,
        debut,
        fin,
        consignes: dto.consignes ?? null,
        createdById: user.id,
      },
    });
    const message = `Intervention prévue le ${visite}.`;
    // The ticket follows: « Planifié » (and the client is told the date: email / WhatsApp)
    if (ticket.statut !== 'PLANIFIE' && SavMachine.can(ticket.statut, 'PLANIFIE'))
      return this.transition(user, id, 'PLANIFIE', { note: message, visibleClient: true, visite });
    return this.addNote(user, id, { contenu: message, visibleClient: true, visite });
  }

  /** A subcontractor's slot was validated (the visit exists): the ticket and the client follow. */
  async planifieParMission(user: AuthUser, id: number, debut: Date, fin: Date) {
    const ticket = await this.findOne(user, id);
    const visite = creneau(debut, fin);
    const message = `Intervention prévue le ${visite}.`;
    if (ticket.statut !== 'PLANIFIE' && SavMachine.can(ticket.statut, 'PLANIFIE'))
      return this.transition(user, id, 'PLANIFIE', { note: message, visibleClient: true, visite });
    return this.addNote(user, id, { contenu: message, visibleClient: true, visite });
  }

  async replanifierIntervention(user: AuthUser, iid: number, dto: ReplanifierInterventionDto) {
    const i = await this.intervention(user, iid, ['PLANIFIEE']);
    const technicienId =
      user.role === Role.SOUS_TRAITANT
        ? user.id
        : (dto.technicienId ?? i.technicienId ?? undefined);
    const { debut, fin } = await this.assertCreneau(
      user,
      { ...dto, technicienId },
      iid,
      i.ticketId,
    );
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: {
        debut,
        fin,
        technicienId: technicienId ?? null,
        ...(dto.consignes !== undefined && { consignes: dto.consignes }),
        motif: dto.motif,
        nbReports: { increment: 1 },
      },
    });
    // CDC 4.5: the move is kept in the history; CDC 4.9: the client is told the new date
    return this.addNote(user, i.ticketId, {
      contenu: `Intervention du ${creneau(i.debut, i.fin)} reportée au ${creneau(debut, fin)}. Motif : ${dto.motif}`,
      visibleClient: true,
      visite: `${creneau(debut, fin)} (report)`,
    });
  }

  async demarrerIntervention(user: AuthUser, iid: number) {
    const i = await this.intervention(user, iid, ['PLANIFIEE']);
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: { statut: 'EN_COURS', demarreeAt: new Date(), technicienId: i.technicienId ?? user.id },
    });
    await this.missions.surIntervention(iid, 'DEMARREE');
    const ticket = await this.findOne(user, i.ticketId);
    if (ticket.statut !== 'EN_COURS' && SavMachine.can(ticket.statut, 'EN_COURS'))
      return this.transition(user, i.ticketId, 'EN_COURS');
    return ticket;
  }

  async terminerIntervention(user: AuthUser, iid: number, dto: TerminerInterventionDto) {
    const i = await this.intervention(user, iid, ['PLANIFIEE', 'EN_COURS']);
    const now = new Date();
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: {
        statut: 'REALISEE',
        diagnostic: dto.diagnostic ?? null,
        travaux: dto.travaux,
        piecesUtilisees: dto.piecesUtilisees ?? null,
        demarreeAt: i.demarreeAt ?? now,
        realiseeAt: now,
        technicienId: i.technicienId ?? user.id,
      },
    });
    await this.missions.surIntervention(iid, 'TERMINEE', dto.travaux);
    // The responsable checks the report, then resolves the ticket or plans another visit
    return this.addNote(user, i.ticketId, {
      contenu: `Intervention réalisée. Travaux : ${dto.travaux}`,
    });
  }

  /** CDC SAV 4.8: the client signs the report of a finished visit, or signs with reservations. */
  async signerIntervention(user: AuthUser, iid: number, dto: SignerInterventionDto) {
    const i = await this.intervention(user, iid, ['REALISEE']);
    if (i.signeeAt) throw new BusinessException('DEJA_SIGNEE', 'Ce compte rendu est déjà signé.');
    if (!dto.accepte && !dto.reserves)
      throw new BusinessException('RESERVES_REQUISES', 'Indiquez les réserves du client.');
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: {
        signatureClientBase64: dto.signatureBase64,
        signataireNom: dto.signataireNom,
        signeeAt: new Date(),
        clientAccepte: dto.accepte,
        reservesClient: dto.accepte ? null : dto.reserves,
      },
    });
    // Traceability in the follow-up; reservations go to the responsable, who decides the next step
    return this.addNote(user, i.ticketId, {
      contenu: dto.accepte
        ? `Compte rendu signé par ${dto.signataireNom} : intervention acceptée.`
        : `Compte rendu signé par ${dto.signataireNom} AVEC RÉSERVES : ${dto.reserves}`,
    });
  }

  /** CDC SAV 4.7: photos of a visit, tagged before / during / after, with a caption. */
  async photosIntervention(
    user: AuthUser,
    iid: number,
    photos: UploadedBinary[] | undefined,
    dto: PhotosInterventionDto,
  ) {
    const i = await this.intervention(user, iid, ['PLANIFIEE', 'EN_COURS', 'REALISEE']);
    if (!photos?.length) throw new BusinessException('FICHIER_MANQUANT', 'Aucune photo reçue.');
    const deja = await this.prisma.fichier.count({ where: { savInterventionId: iid } });
    if (deja + photos.length > MAX_PHOTOS_PAR_INTERVENTION)
      throw new BusinessException(
        'TROP_DE_PHOTOS',
        `${MAX_PHOTOS_PAR_INTERVENTION} photos au maximum par intervention (déjà ${deja}).`,
      );
    const ticket = await this.prisma.savTicket.findUniqueOrThrow({
      where: { id: i.ticketId },
      select: { chantierId: true },
    });
    for (const photo of photos) {
      const f = await this.fichiers.create(
        user,
        photo,
        { savTicketId: i.ticketId, chantierId: ticket.chantierId ?? undefined },
        undefined,
        { imagesOnly: true },
      );
      await this.prisma.fichier.update({
        where: { id: f.id },
        data: { savInterventionId: iid, savPhase: dto.phase, legende: dto.legende ?? null },
      });
    }
    return this.findOne(user, i.ticketId);
  }

  async annulerIntervention(user: AuthUser, iid: number, dto: AnnulerInterventionDto) {
    const i = await this.intervention(user, iid, ['PLANIFIEE', 'EN_COURS']);
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: { statut: 'ANNULEE', motif: dto.motif },
    });
    return this.addNote(user, i.ticketId, {
      contenu: `Intervention du ${creneau(i.debut, i.fin)} annulée. Motif : ${dto.motif}`,
      visibleClient: true,
      visite: `annulée (${creneau(i.debut, i.fin)})`,
    });
  }

  /** The intervention, within the user's tickets, in one of the expected states. */
  private async intervention(user: AuthUser, iid: number, statuts: SavInterventionStatut[]) {
    const i = await this.prisma.savIntervention.findFirst({
      where: { id: iid, ticket: this.scope(user) },
      include: { ticket: { select: { statut: true } } },
    });
    if (!i) throw new NotFoundException(`Intervention #${iid} introuvable`);
    if (i.ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Le ticket est clôturé.');
    if (!statuts.includes(i.statut))
      throw new BusinessException(
        'INTERVENTION_STATUT',
        'Cette action n’est plus possible pour cette intervention.',
      );
    return i;
  }

  /** Valid slot, valid technician, and no overlap with his other visits (CDC 4.5: conflicts). */
  private async assertCreneau(
    user: AuthUser,
    dto: PlanifierInterventionDto,
    exclude?: number,
    ticketId?: number,
  ) {
    const debut = new Date(dto.debut);
    const fin = new Date(dto.fin);
    if (!(fin > debut))
      throw new BusinessException('CRENEAU_INVALIDE', 'La fin doit être après le début.');
    if (!dto.technicienId) return { debut, fin };
    await this.assertAssignee(user.companyId, dto.technicienId);
    const conflit = await this.prisma.savIntervention.findFirst({
      where: {
        technicienId: dto.technicienId,
        statut: { in: ['PLANIFIEE', 'EN_COURS'] },
        debut: { lt: fin },
        fin: { gt: debut },
        ...(exclude && { id: { not: exclude } }),
      },
      select: { debut: true, fin: true, ticket: { select: { reference: true } } },
    });
    if (conflit)
      throw new BusinessException(
        'CRENEAU_OCCUPE',
        `Ce technicien a déjà une intervention le ${creneau(conflit.debut, conflit.fin)} (${conflit.ticket.reference}).`,
      );
    // CDC 4.5 / 11: absences, and the skill the ticket requires
    await this.planning.assertDisponibleEtCompetent(dto.technicienId, debut, fin, ticketId);
    return { debut, fin };
  }

  // ── client online space (Step 11) ───────────────────────────────────────

  /**
   * Ticket opened by the client himself (no user account: createur = null, origine ESPACE_CLIENT).
   * The job site, if given, must be one of his.
   */
  async createFromClient(
    companyId: number,
    clientId: number,
    input: {
      titre: string;
      description: string;
      chantierId?: number;
      categorie?: SavTicketCategorie;
      clientProduitId?: number;
    },
    photos: UploadedBinary[] = [],
  ) {
    if (photos.length > MAX_PHOTOS_CLIENT) {
      throw new BusinessException('TROP_DE_PHOTOS', `${MAX_PHOTOS_CLIENT} photos au maximum.`);
    }
    const route = await this.routage(companyId, clientId, input.clientProduitId);
    const chantierId = input.chantierId ?? route.chantierId ?? undefined;
    if (!chantierId && !route.produit)
      throw new BusinessException(
        'CHANTIER_REQUIS',
        'Choisissez le produit ou le chantier concerné.',
      );
    if (chantierId) {
      const ok = await this.prisma.chantier.count({
        where: { id: chantierId, companyId, clientId },
      });
      if (!ok) throw new BusinessException('LIEN_INVALIDE', 'Ce chantier ne vous concerne pas.');
      // Étape 2 (26/10): the client can open a ticket only after the works, within the SAV period
      await this.assertSavPossible(companyId, chantierId, false);
    }
    const ticket = await this.prisma.$transaction(async (tx) => {
      const created = await tx.savTicket.create({
        data: {
          companyId,
          clientId,
          chantierId: chantierId ?? null,
          clientProduitId: route.produit?.id ?? null,
          sousTraitantId: route.sousTraitantId,
          titre: input.titre,
          description: input.description,
          categorie: input.categorie ?? 'AUTRE',
          // Normal priority until the team qualifies it
          dateEcheance: echeanceParDefaut('NORMALE', new Date()),
          origine: 'ESPACE_CLIENT',
          // Sent by the client: the team checks it first (CDC 4.1)
          statut: 'A_QUALIFIER',
          createurId: null,
          reference: await this.references.next(ReferencePrefix.SAV, companyId, tx),
        },
      });
      await tx.savTicketHistorique.create({
        data: { ticketId: created.id, statut: 'A_QUALIFIER', userId: null },
      });
      return created;
    });
    // Photos after the ticket exists; a refused file (not an image) removes the ticket, so the
    // client can simply send again without a duplicate
    try {
      for (const photo of photos) {
        await this.fichiers.store(
          companyId,
          null,
          photo,
          { savTicketId: ticket.id, chantierId: ticket.chantierId ?? undefined },
          undefined,
          { imagesOnly: true },
        );
      }
    } catch (error) {
      await this.removeTicketWithPhotos(ticket.id);
      throw error;
    }
    // The subcontractor is told by his own notification (link to his portal)
    this.emit(SavEvents.CREE, ticket);
    await this.missions.proposerDepuisProduit(ticket.id);
    return ticket;
  }

  // ── photos (C42 of 21/10) ───────────────────────────────────────────────

  /** The team adds photos to a ticket (before / after the repair, on site...). */
  async ajouterPhotos(user: AuthUser, id: number, photos: UploadedBinary[] | undefined) {
    const ticket = await this.prisma.savTicket.findFirst({
      where: { id, ...this.scope(user) },
      select: {
        id: true,
        statut: true,
        chantierId: true,
        _count: { select: { photos: { where: { savInterventionId: null } } } },
      },
    });
    if (!ticket) throw new NotFoundException(`Ticket #${id} introuvable`);
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Ce ticket est clôturé.');
    if (!photos?.length) throw new BusinessException('FICHIER_MANQUANT', 'Aucune photo reçue.');
    if (ticket._count.photos + photos.length > MAX_PHOTOS_PAR_TICKET) {
      throw new BusinessException(
        'TROP_DE_PHOTOS',
        `${MAX_PHOTOS_PAR_TICKET} photos au maximum par ticket (déjà ${ticket._count.photos}).`,
      );
    }
    const added: Awaited<ReturnType<FichiersService['create']>>[] = [];
    for (const photo of photos) {
      added.push(
        await this.fichiers.create(
          user,
          photo,
          { savTicketId: ticket.id, chantierId: ticket.chantierId ?? undefined },
          undefined,
          { imagesOnly: true },
        ),
      );
    }
    return added;
  }

  async supprimerPhoto(user: AuthUser, id: number, fichierId: number) {
    const ticket = await this.prisma.savTicket.findFirst({
      where: { id, ...this.scope(user) },
      select: { id: true },
    });
    if (!ticket) throw new NotFoundException(`Ticket #${id} introuvable`);
    const photo = await this.prisma.fichier.findFirst({
      where: { id: fichierId, savTicketId: id },
      select: { id: true },
    });
    if (!photo) throw new NotFoundException(`Photo #${fichierId} introuvable`);
    await this.fichiers.remove(photo.id);
  }

  /** A photo of one of the client's tickets (the client space streams it with his token). */
  async photoClient(companyId: number, clientId: number, fichierId: number) {
    const photo = await this.prisma.fichier.findFirst({
      where: { id: fichierId, companyId, savTicket: { clientId, companyId } },
      select: { cle: true, mime: true, nom: true },
    });
    if (!photo) throw new NotFoundException('Photo introuvable');
    return this.fichiers.stream(photo);
  }

  private async removeTicketWithPhotos(ticketId: number) {
    const photos = await this.prisma.fichier.findMany({
      where: { savTicketId: ticketId },
      select: { id: true },
    });
    for (const p of photos) await this.fichiers.remove(p.id);
    await this.prisma.savTicket.delete({ where: { id: ticketId } });
  }

  /** Message from the client on one of his tickets (author = null = the client). */
  async addClientNote(companyId: number, clientId: number, ticketId: number, contenu: string) {
    const ticket = await this.prisma.savTicket.findFirst({
      where: { id: ticketId, companyId, clientId },
    });
    if (!ticket) throw new NotFoundException(`Ticket #${ticketId} introuvable`);
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Ce ticket est clôturé.');
    await this.prisma.$transaction(async (tx) => {
      await tx.savTicketNote.create({ data: { ticketId, userId: null, contenu } });
      // The client answered: a ticket waiting for him goes back to the team
      if (ticket.statut === 'EN_ATTENTE_CLIENT') {
        const { count } = await tx.savTicket.updateMany({
          where: { id: ticketId, statut: 'EN_ATTENTE_CLIENT' },
          data: { statut: 'EN_COURS' },
        });
        if (count)
          await tx.savTicketHistorique.create({
            data: { ticketId, statut: 'EN_COURS', userId: null },
          });
      }
    });
  }

  // ── SAV period (Étape 2 of 26/10) ───────────────────────────────────────

  /** The client's job sites, with whether a ticket can be opened on each (the office form). */
  /**
   * Job sites that can receive a ticket. The office gives the client; the chef de chantier (no
   * access to the client list, 29/10) gets HIS job sites, all clients, with the client's name.
   */
  async chantiersEligibles(user: AuthUser, clientId: number | undefined) {
    const chef = user.role === Role.CHEF_CHANTIER;
    if (!chef && !clientId) throw new BusinessException('CLIENT_REQUIS', 'Choisissez le client.');
    const [company, chantiers] = await Promise.all([
      this.prisma.company.findUniqueOrThrow({
        where: { id: user.companyId },
        select: { savDureeMois: true },
      }),
      this.prisma.chantier.findMany({
        where: {
          companyId: user.companyId,
          clientId,
          statut: { not: 'ANNULE' },
          ...(chef && { chefChantierId: user.id }),
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          reference: true,
          adresse: true,
          statut: true,
          dateFin: true,
          updatedAt: true,
          client: { select: { id: true, nom: true, prenom: true } },
        },
      }),
    ]);
    return {
      savDureeMois: company.savDureeMois,
      chantiers: chantiers.map(({ updatedAt, ...c }) => {
        const e = eligibiliteSav(
          { statut: c.statut, dateFin: c.dateFin, updatedAt },
          company.savDureeMois,
        );
        return { ...c, savPossible: e.possible, savJusquau: e.jusquau, savMotif: e.message };
      }),
    };
  }

  /**
   * Throws when no ticket may be opened; for the ADMIN, returns instead the reason he is overriding
   * (null when the rule is met).
   */
  private async assertSavPossible(
    companyId: number,
    chantierId: number | undefined,
    admin: boolean,
  ): Promise<string | null> {
    if (!chantierId) {
      const motif = 'aucun chantier terminé n’est rattaché au ticket.';
      if (admin) return motif;
      throw new BusinessException(
        'CHANTIER_REQUIS',
        'Le SAV concerne un chantier terminé : choisissez le chantier.',
      );
    }
    const [company, chantier] = await Promise.all([
      this.prisma.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { savDureeMois: true },
      }),
      this.prisma.chantier.findFirstOrThrow({
        where: { id: chantierId, companyId },
        select: { statut: true, dateFin: true, updatedAt: true },
      }),
    ]);
    const e = eligibiliteSav(chantier, company.savDureeMois);
    if (e.possible) return null;
    if (admin)
      return e.code === 'CHANTIER_NON_TERMINE' ? 'le chantier n’est pas terminé.' : e.message;
    throw new BusinessException(e.code, e.message);
  }

  // ── helpers ─────────────────────────────────────────────────────────────

  /** Emails the client (if he has an email): status change and/or a reply of the team. Never blocks the action. */
  private async notifyClient(
    ticketId: number,
    p: { statut?: SavTicketStatut; message?: string | null; creation?: boolean; visite?: string },
  ) {
    const t = await this.prisma.savTicket.findUnique({
      where: { id: ticketId },
      select: {
        reference: true,
        titre: true,
        clientId: true,
        companyId: true,
        client: {
          select: { nom: true, prenom: true, email: true, telephone: true, archivedAt: true },
        },
        company: { select: { nom: true } },
        sousTraitant: { select: { nom: true } },
      },
    });
    if (!t || t.client.archivedAt || (!t.client.email && !t.client.telephone)) return;
    // B5: speak of the client space only if he has a working link to it
    const espaceActif = await this.prisma.clientEspaceLien.count({
      where: { clientId: t.clientId, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    const clientNom = [t.client.prenom, t.client.nom].filter(Boolean).join(' ');
    // CDC 4.9: the client's preferred channel (email / WhatsApp with consent), logged
    await this.notifier.notifier({
      clientId: t.clientId,
      companyId: t.companyId,
      evenement: p.creation ? 'SAV_CREE' : p.visite ? 'SAV_INTERVENTION' : 'SAV_SUIVI',
      ticketId,
      whatsapp: p.creation
        ? [clientNom, t.reference]
        : p.visite
          ? [clientNom, t.reference, p.visite]
          : [
              clientNom,
              t.reference,
              p.message?.slice(0, 500) ||
                (p.statut ? (STATUT_CLIENT[p.statut] ?? p.statut) : 'mise à jour'),
            ],
      mail: savSuiviClientMail({
        clientNom,
        entreprise: t.company.nom,
        reference: t.reference,
        titre: t.titre,
        statut: p.statut,
        message: p.message,
        avecEspaceClient: espaceActif > 0,
        traitePar: t.sousTraitant?.nom ?? null,
      }),
    });
  }

  /**
   * Chef de chantier (29/10): the ticket goes on one of HIS job sites; the client is the job site's
   * (he cannot browse clients) and he cannot link a quote or an invoice.
   */
  private async chefDto(user: AuthUser, dto: CreateSavTicketDto): Promise<CreateSavTicketDto> {
    if (!dto.chantierId)
      throw new BusinessException(
        'CHANTIER_REQUIS',
        'Le SAV concerne un chantier terminé : choisissez le chantier.',
      );
    const chantier = await this.prisma.chantier.findFirst({
      where: { id: dto.chantierId, companyId: user.companyId, chefChantierId: user.id },
      select: { clientId: true },
    });
    if (!chantier)
      throw new BusinessException('LIEN_INVALIDE', 'Ce chantier n’est pas l’un de vos chantiers.');
    return { ...dto, clientId: chantier.clientId, devisId: undefined, factureId: undefined };
  }

  /** Linked quote / invoice / job site must belong to the same company AND the same client. */
  private async assertLinks(companyId: number, dto: CreateSavTicketDto): Promise<void> {
    const client = await this.prisma.client.count({ where: { id: dto.clientId, companyId } });
    if (!client) throw new BusinessException('CLIENT_INTROUVABLE', 'Client introuvable.');
    const checks = await Promise.all([
      dto.devisId
        ? this.prisma.devis.count({ where: { id: dto.devisId, companyId, clientId: dto.clientId } })
        : 1,
      dto.factureId
        ? this.prisma.facture.count({
            where: { id: dto.factureId, companyId, devis: { clientId: dto.clientId } },
          })
        : 1,
      dto.chantierId
        ? this.prisma.chantier.count({
            where: { id: dto.chantierId, companyId, clientId: dto.clientId },
          })
        : 1,
      // A housing unit of the ticket's job site (CDC 4.3)
      dto.logementId
        ? this.prisma.logement.count({
            where: { id: dto.logementId, companyId, chantierId: dto.chantierId ?? -1 },
          })
        : 1,
      dto.equipementId
        ? this.prisma.equipement.count({ where: { id: dto.equipementId, companyId } })
        : 1,
    ]);
    if (checks.includes(0)) {
      throw new BusinessException(
        'LIEN_INVALIDE',
        'Le devis, la facture, le chantier, le logement ou l’équipement ne correspond pas à ce client.',
      );
    }
  }

  /**
   * Routing of a claim by its product: made by a subcontractor → the ticket is his (assigned to his
   * portal account); made by us, or no product → usual flow (the responsable assigns an agent).
   */
  private async routage(companyId: number, clientId: number, clientProduitId?: number) {
    if (!clientProduitId)
      return { produit: null, sousTraitantId: null, assignedToId: null, chantierId: null };
    const produit = await this.prisma.clientProduit.findFirst({
      where: { id: clientProduitId, companyId, clientId },
      select: {
        id: true,
        chantierId: true,
        sousTraitantId: true,
        sousTraitant: { select: { utilisateur: { select: { id: true, actif: true } } } },
      },
    });
    if (!produit)
      throw new BusinessException('LIEN_INVALIDE', 'Ce produit ne concerne pas ce client.');
    const compte = produit.sousTraitant?.utilisateur;
    return {
      produit,
      sousTraitantId: produit.sousTraitantId,
      assignedToId: compte?.actif ? compte.id : null,
      chantierId: produit.chantierId,
    };
  }

  /** The company takes back a ticket handled by the subcontractor (then assigns it to an agent). */
  async reprendre(user: AuthUser, id: number) {
    const ticket = await this.findOne(user, id);
    if (!ticket.sousTraitant)
      throw new BusinessException('PAS_SOUS_TRAITANT', 'Ce ticket est déjà traité en interne.');
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Ce ticket est clôturé.');
    const parLui = ticket.assignedTo?.id === ticket.sousTraitant.userId;
    await this.missions.annulerToutes(user, id, 'Ticket repris en interne.');
    await this.prisma.$transaction([
      this.prisma.savTicket.update({
        where: { id },
        data: { sousTraitantId: null, ...(parLui && { assignedToId: null }) },
      }),
      this.prisma.savTicketNote.create({
        data: {
          ticketId: id,
          userId: user.id,
          contenu: `Ticket repris en interne (était traité par ${ticket.sousTraitant.nom}).`,
        },
      }),
    ]);
    return this.findOne(user, id);
  }

  private async assertAssignee(
    companyId: number,
    userId: number | null | undefined,
  ): Promise<void> {
    if (!userId) return;
    const ok = await this.prisma.user.count({
      where: {
        id: userId,
        companyId,
        actif: true,
        role: {
          in: [
            Role.ADMIN,
            Role.TECHNICO,
            Role.ASSISTANTE,
            Role.CHEF_CHANTIER,
            Role.RESPONSABLE_SAV,
            Role.AGENT_SAV,
            Role.SOUS_TRAITANT,
          ],
        },
      },
    });
    if (!ok)
      throw new BusinessException(
        'ASSIGNATION_INVALIDE',
        'Le ticket doit être assigné à un membre actif de l’équipe.',
      );
  }

  /** Chef de chantier: tickets of his job sites or assigned to him. */
  private scope(user: AuthUser): Prisma.SavTicketWhereInput {
    return savScope(user);
  }

  private emit(
    event: string,
    t: {
      id: number;
      companyId: number;
      reference: string;
      titre: string;
      priorite: string;
      assignedToId: number | null;
    },
  ) {
    this.events.emit(event, {
      companyId: t.companyId,
      ticketId: t.id,
      reference: t.reference,
      titre: t.titre,
      priorite: t.priorite,
      assignedToId: t.assignedToId,
    } satisfies SavEvent);
  }
}

const TZ = 'Europe/Paris';
/** « mardi 3 décembre de 09:00 à 11:00 » */
function creneau(debut: Date, fin: Date) {
  const jour = debut.toLocaleDateString('fr-FR', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const h = (d: Date) =>
    d.toLocaleTimeString('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  return `${jour} de ${h(debut)} à ${h(fin)}`;
}
