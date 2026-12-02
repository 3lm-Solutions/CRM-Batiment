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
import { ENQUETE_SELECT, SavEnquetesService } from './sav-enquetes.service';

const INCLUDE = {
  client: { select: { id: true, nom: true, prenom: true, telephone: true } },
  devis: { select: { id: true, reference: true } },
  facture: { select: { id: true, reference: true } },
  chantier: { select: { id: true, reference: true } },
  createur: { select: { id: true, nom: true, prenom: true } },
  assignedTo: { select: { id: true, nom: true, prenom: true } },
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
      photos: { orderBy: { createdAt: 'asc' }, select: { ...FICHIER_SELECT, uploadedById: true, savPhase: true, legende: true } },
    },
  },
  enquete: { select: ENQUETE_SELECT },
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
    private readonly fichiers: FichiersService,
    private readonly enquetes: SavEnquetesService,
  ) {}

  async findAll(user: AuthUser, query: QuerySavDto) {
    // The role scope (e.g. a chef's own job sites) is ANDed with the filters: a filter or a
    // search can narrow it but never replace it (a spread let `chefChantierId: undefined`
    // or a search `OR` silently override the scope).
    const where: Prisma.SavTicketWhereInput = {
      AND: [
        this.scope(user),
        {
          statut: query.statuts?.length ? { in: query.statuts } : undefined,
          priorite: query.priorite,
          categorie: query.categorie,
          clientId: query.clientId,
          assignedToId: query.assignedToId,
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
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.savTicket.findMany({
        where,
        // PostgreSQL orders enums by declaration (BASSE < … < URGENTE): urgent first, across ALL pages
        orderBy: [{ priorite: 'desc' }, { createdAt: 'desc' }],
        include: {
          client: { select: { id: true, nom: true } },
          assignedTo: { select: { id: true, nom: true, prenom: true } },
        },
        ...toSkipTake(query),
      }),
      this.prisma.savTicket.count({ where }),
    ]);
    return paginate(rows, total, query);
  }

  /**
   * Duplicate detection: tickets still open for the same client (and same job site when given),
   * shown before creating a new one so the team adds to the existing ticket instead.
   */
  async doublons(user: AuthUser, clientId: number | undefined, chantierId: number | undefined) {
    if (!clientId && !chantierId) return [];
    return this.prisma.savTicket.findMany({
      where: {
        ...this.scope(user),
        ...(clientId && { clientId }),
        ...(chantierId && { chantierId }),
        statut: { notIn: [SavTicketStatut.RESOLU, SavTicketStatut.CLOTURE, SavTicketStatut.REJETE] },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, reference: true, titre: true, statut: true, createdAt: true, chantier: { select: { reference: true } } },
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
    // Étape 2 (26/10): only on a finished job site, within the SAV period — the ADMIN may override
    const exception = await this.assertSavPossible(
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
    this.emit(SavEvents.CREE, ticket);
    return this.findOne(user, ticket.id);
  }

  async update(user: AuthUser, id: number, dto: UpdateSavTicketDto) {
    const ticket = await this.findOne(user, id);
    if (ticket.statut === 'CLOTURE')
      throw new BusinessException('TICKET_CLOTURE', 'Un ticket clôturé ne se modifie plus.');
    await this.assertAssignee(user.companyId, dto.assignedToId);

    // A new priority moves the due date (from the creation), unless a date is given at the same time
    // `new Date`: a date-only value ("2026-12-01") passes @IsDateString but Prisma wants a full ISO date
    const dateEcheance =
      dto.dateEcheance !== undefined
        ? dto.dateEcheance ? new Date(dto.dateEcheance) : null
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
  async transition(user: AuthUser, id: number, to: SavTicketStatut, dto: ResoudreSavDto = {}) {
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
    await this.notifyClient(id, { statut: to, message: dto.visibleClient ? dto.note : null });
    // Satisfaction survey (once per ticket) when it is closed
    if (to === 'CLOTURE') await this.enquetes.envoyer(id);
    return this.findOne(user, id);
  }

  async addNote(user: AuthUser, id: number, dto: SavNoteDto) {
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
    if (dto.visibleClient) await this.notifyClient(id, { message: dto.contenu });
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
    const { debut, fin } = await this.assertCreneau(user, dto);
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
    const message = `Intervention prévue le ${creneau(debut, fin)}.`;
    // The ticket follows: « Planifié » (and the client is emailed the date)
    if (ticket.statut !== 'PLANIFIE' && SavMachine.can(ticket.statut, 'PLANIFIE'))
      return this.transition(user, id, 'PLANIFIE', { note: message, visibleClient: true });
    return this.addNote(user, id, { contenu: message, visibleClient: true });
  }

  async replanifierIntervention(user: AuthUser, iid: number, dto: ReplanifierInterventionDto) {
    const i = await this.intervention(user, iid, ['PLANIFIEE']);
    const technicienId = dto.technicienId ?? i.technicienId ?? undefined;
    const { debut, fin } = await this.assertCreneau(user, { ...dto, technicienId }, iid);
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
    });
  }

  async demarrerIntervention(user: AuthUser, iid: number) {
    const i = await this.intervention(user, iid, ['PLANIFIEE']);
    await this.prisma.savIntervention.update({
      where: { id: iid },
      data: { statut: 'EN_COURS', demarreeAt: new Date(), technicienId: i.technicienId ?? user.id },
    });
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
    // The responsable checks the report, then resolves the ticket or plans another visit
    return this.addNote(user, i.ticketId, { contenu: `Intervention réalisée. Travaux : ${dto.travaux}` });
  }

  /** CDC SAV 4.8: the client signs the report of a finished visit, or signs with reservations. */
  async signerIntervention(user: AuthUser, iid: number, dto: SignerInterventionDto) {
    const i = await this.intervention(user, iid, ['REALISEE']);
    if (i.signeeAt)
      throw new BusinessException('DEJA_SIGNEE', 'Ce compte rendu est déjà signé.');
    if (!dto.accepte && !dto.reserves)
      throw new BusinessException(
        'RESERVES_REQUISES',
        'Indiquez les réserves du client.',
      );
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
  private async assertCreneau(user: AuthUser, dto: PlanifierInterventionDto, exclude?: number) {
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
    },
    photos: UploadedBinary[] = [],
  ) {
    if (photos.length > MAX_PHOTOS_CLIENT) {
      throw new BusinessException('TROP_DE_PHOTOS', `${MAX_PHOTOS_CLIENT} photos au maximum.`);
    }
    if (!input.chantierId)
      throw new BusinessException('CHANTIER_REQUIS', 'Choisissez le chantier concerné.');
    const ok = await this.prisma.chantier.count({
      where: { id: input.chantierId, companyId, clientId },
    });
    if (!ok) throw new BusinessException('LIEN_INVALIDE', 'Ce chantier ne vous concerne pas.');
    // Étape 2 (26/10): the client can open a ticket only after the works, within the SAV period
    await this.assertSavPossible(companyId, input.chantierId, false);
    const ticket = await this.prisma.$transaction(async (tx) => {
      const created = await tx.savTicket.create({
        data: {
          companyId,
          clientId,
          chantierId: input.chantierId,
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
    this.emit(SavEvents.CREE, ticket);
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
    p: { statut?: SavTicketStatut; message?: string | null },
  ) {
    const t = await this.prisma.savTicket.findUnique({
      where: { id: ticketId },
      select: {
        reference: true,
        titre: true,
        clientId: true,
        client: { select: { nom: true, prenom: true, email: true, archivedAt: true } },
        company: { select: { nom: true } },
      },
    });
    if (!t?.client.email || t.client.archivedAt) return;
    // B5: speak of the client space only if he has a working link to it
    const espaceActif = await this.prisma.clientEspaceLien.count({
      where: { clientId: t.clientId, revokedAt: null, expiresAt: { gt: new Date() } },
    });
    await this.mail.send(
      t.client.email,
      savSuiviClientMail({
        clientNom: [t.client.prenom, t.client.nom].filter(Boolean).join(' '),
        entreprise: t.company.nom,
        reference: t.reference,
        titre: t.titre,
        statut: p.statut,
        message: p.message,
        avecEspaceClient: espaceActif > 0,
      }),
    );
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
    ]);
    if (checks.includes(0)) {
      throw new BusinessException(
        'LIEN_INVALIDE',
        'Le devis, la facture ou le chantier ne correspond pas à ce client.',
      );
    }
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
    return user.role === Role.CHEF_CHANTIER
      ? {
          companyId: user.companyId,
          OR: [{ assignedToId: user.id }, { chantier: { chefChantierId: user.id } }],
        }
      : { companyId: user.companyId };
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
