import { Injectable, NotFoundException } from '@nestjs/common';
import { type AuthUser, BusinessException, paginate, toSkipTake } from '../../../common';
import { Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { FICHIER_SELECT, FichiersService } from '../../core/storage/fichiers.service';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { CHANTIER_FINI } from '../sav/sav-rules';
import { savScope } from '../sav/sav-scope';
import { couvre, etatGarantie, filtreEtat, garantiesLegales } from './garanties-rules';
import type {
  CreateGarantieDto,
  CreateReserveDto,
  DecisionGarantieDto,
  GenererGarantiesDto,
  LeverReserveDto,
  QueryGarantiesDto,
  QueryReservesDto,
  UpdateGarantieDto,
  UpdateReserveDto,
} from './garanties.dto';

const CHANTIER = {
  select: { id: true, reference: true, adresse: true, client: { select: { id: true, nom: true } } },
};
const PERSONNE = { select: { id: true, nom: true, prenom: true } };

const GARANTIE_INCLUDE = {
  chantier: CHANTIER,
  documents: { orderBy: { createdAt: 'asc' }, select: FICHIER_SELECT },
  _count: { select: { tickets: true } },
} satisfies Prisma.GarantieInclude;

const RESERVE_INCLUDE = {
  chantier: CHANTIER,
  responsable: PERSONNE,
  leveePar: PERSONNE,
  sousTraitant: { select: { id: true, nom: true } },
  preuves: { orderBy: { createdAt: 'asc' }, select: FICHIER_SELECT },
} satisfies Prisma.ReserveInclude;

export const MAX_PREUVES_RESERVE = 10;

/**
 * CDC SAV 4.4: warranties and reservations of the job sites, and the warranty decision on a
 * ticket. The CRM shows which warranty applies; the responsable SAV decides (never automatic).
 * A chef de chantier sees and updates those of his own job sites.
 */
@Injectable()
export class GarantiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fichiers: FichiersService,
  ) {}

  private chantierScope(user: AuthUser): Prisma.ChantierWhereInput {
    return {
      companyId: user.companyId,
      ...(user.role === Role.CHEF_CHANTIER && { chefChantierId: user.id }),
    };
  }

  private async assertChantier(user: AuthUser, chantierId: number) {
    const c = await this.prisma.chantier.findFirst({
      where: { id: chantierId, ...this.chantierScope(user) },
      select: { id: true, statut: true, dateFin: true, updatedAt: true },
    });
    if (!c) throw new NotFoundException(`Chantier #${chantierId} introuvable`);
    return c;
  }

  private avecEtat<T extends { dateDebut: Date; dateFin: Date }>(g: T, now = new Date()) {
    return { ...g, etat: etatGarantie(g, now) };
  }

  // ── garanties ──────────────────────────────────────────────────────────

  async listGaranties(user: AuthUser, q: QueryGarantiesDto) {
    const where: Prisma.GarantieWhereInput = {
      companyId: user.companyId,
      chantier: this.chantierScope(user),
      chantierId: q.chantierId,
      ...(q.etat && filtreEtat(q.etat)),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.garantie.findMany({
        where,
        include: GARANTIE_INCLUDE,
        orderBy: { dateFin: 'asc' },
        ...toSkipTake(q),
      }),
      this.prisma.garantie.count({ where }),
    ]);
    const now = new Date();
    return paginate(
      rows.map((g) => this.avecEtat(g, now)),
      total,
      q,
    );
  }

  /** Counts for the header of the page: warranties expiring soon, open / late reservations. */
  async resume(user: AuthUser) {
    const now = new Date();
    const chantier = this.chantierScope(user);
    const [bientot, actives, ouvertes, enRetard] = await Promise.all([
      this.prisma.garantie.count({
        where: { companyId: user.companyId, chantier, ...filtreEtat('BIENTOT', now) },
      }),
      this.prisma.garantie.count({
        where: {
          companyId: user.companyId,
          chantier,
          dateDebut: { lte: now },
          dateFin: { gte: now },
        },
      }),
      this.prisma.reserve.count({
        where: { companyId: user.companyId, chantier, statut: { not: 'LEVEE' } },
      }),
      this.prisma.reserve.count({
        where: {
          companyId: user.companyId,
          chantier,
          statut: { not: 'LEVEE' },
          dateEcheance: { lt: now },
        },
      }),
    ]);
    return {
      garantiesActives: actives,
      garantiesBientot: bientot,
      reservesOuvertes: ouvertes,
      reservesEnRetard: enRetard,
    };
  }

  private async garantie(user: AuthUser, id: number) {
    const g = await this.prisma.garantie.findFirst({
      where: { id, companyId: user.companyId, chantier: this.chantierScope(user) },
      include: GARANTIE_INCLUDE,
    });
    if (!g) throw new NotFoundException(`Garantie #${id} introuvable`);
    return this.avecEtat(g);
  }

  private assertDates(debut: Date, fin: Date) {
    if (fin <= debut)
      throw new BusinessException(
        'DATES_INVALIDES',
        'La date de fin doit être après la date de début.',
      );
  }

  async createGarantie(user: AuthUser, dto: CreateGarantieDto) {
    await this.assertChantier(user, dto.chantierId);
    this.assertDates(dto.dateDebut, dto.dateFin);
    const g = await this.prisma.garantie.create({
      data: { companyId: user.companyId, ...dto },
      select: { id: true },
    });
    return this.garantie(user, g.id);
  }

  async updateGarantie(user: AuthUser, id: number, dto: UpdateGarantieDto) {
    const g = await this.garantie(user, id);
    this.assertDates(dto.dateDebut ?? g.dateDebut, dto.dateFin ?? g.dateFin);
    await this.prisma.garantie.update({
      where: { id },
      // New end date: the "expires soon" alert can be sent again
      data: {
        ...dto,
        ...(dto.dateFin && +dto.dateFin !== +g.dateFin && { alerteNotifieeAt: null }),
      },
    });
    return this.garantie(user, id);
  }

  async removeGarantie(user: AuthUser, id: number) {
    const g = await this.garantie(user, id);
    for (const d of g.documents) await this.fichiers.remove(d.id);
    await this.prisma.garantie.delete({ where: { id } });
  }

  /** Parfait achèvement, biennale, décennale from the handover date (end of the works by default). */
  async genererLegales(user: AuthUser, chantierId: number, dto: GenererGarantiesDto) {
    const c = await this.assertChantier(user, chantierId);
    const reception =
      dto.dateReception ?? (CHANTIER_FINI.includes(c.statut) ? (c.dateFin ?? c.updatedAt) : null);
    if (!reception)
      throw new BusinessException(
        'RECEPTION_INCONNUE',
        'Le chantier n’est pas terminé : indiquez la date de réception des travaux.',
      );
    const existantes = await this.prisma.garantie.findMany({
      where: { chantierId },
      select: { type: true },
    });
    const nouvelles = garantiesLegales(
      reception,
      existantes.map((e) => e.type),
    );
    if (nouvelles.length)
      await this.prisma.garantie.createMany({
        data: nouvelles.map((n) => ({ companyId: user.companyId, chantierId, ...n })),
      });
    return { creees: nouvelles.length };
  }

  async ajouterDocuments(user: AuthUser, id: number, files: UploadedBinary[] | undefined) {
    const g = await this.garantie(user, id);
    if (!files?.length) throw new BusinessException('FICHIER_MANQUANT', 'Aucun fichier reçu.');
    for (const f of files) {
      const created = await this.fichiers.create(user, f);
      await this.prisma.fichier.update({ where: { id: created.id }, data: { garantieId: g.id } });
    }
    return this.garantie(user, id);
  }

  async supprimerDocument(user: AuthUser, id: number, fichierId: number) {
    const g = await this.garantie(user, id);
    if (!g.documents.some((d) => d.id === fichierId))
      throw new NotFoundException(`Fichier #${fichierId} introuvable`);
    await this.fichiers.remove(fichierId);
    return this.garantie(user, id);
  }

  // ── réserves ───────────────────────────────────────────────────────────

  /** Who can be made responsible for lifting a reservation: staff accounts and subcontractors. */
  async reserveOptions(user: AuthUser) {
    const [personnes, sousTraitants] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          companyId: user.companyId,
          actif: true,
          role: { notIn: [Role.SOUS_TRAITANT, Role.FOURNISSEUR] },
        },
        select: { id: true, nom: true, prenom: true, role: true },
        orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
      }),
      this.prisma.sousTraitant.findMany({
        where: { companyId: user.companyId },
        select: { id: true, nom: true },
        orderBy: { nom: 'asc' },
      }),
    ]);
    return { personnes, sousTraitants };
  }

  async listReserves(user: AuthUser, q: QueryReservesDto) {
    const now = new Date();
    const where: Prisma.ReserveWhereInput = {
      companyId: user.companyId,
      chantier: this.chantierScope(user),
      chantierId: q.chantierId,
      statut: q.enRetard ? { not: 'LEVEE' } : q.statut,
      ...(q.enRetard && { dateEcheance: { lt: now } }),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.reserve.findMany({
        where,
        include: RESERVE_INCLUDE,
        // Open first, then by due date (no due date last)
        orderBy: [
          { statut: 'asc' },
          { dateEcheance: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
        ...toSkipTake(q),
      }),
      this.prisma.reserve.count({ where }),
    ]);
    return paginate(rows, total, q);
  }

  private async reserve(user: AuthUser, id: number) {
    const r = await this.prisma.reserve.findFirst({
      where: { id, companyId: user.companyId, chantier: this.chantierScope(user) },
      include: RESERVE_INCLUDE,
    });
    if (!r) throw new NotFoundException(`Réserve #${id} introuvable`);
    return r;
  }

  private async assertIntervenants(
    user: AuthUser,
    dto: { responsableId?: number | null; sousTraitantId?: number | null },
  ) {
    if (dto.responsableId) {
      const ok = await this.prisma.user.count({
        where: { id: dto.responsableId, companyId: user.companyId, actif: true },
      });
      if (!ok) throw new BusinessException('UTILISATEUR_INTROUVABLE', 'Responsable introuvable.');
    }
    if (dto.sousTraitantId) {
      const ok = await this.prisma.sousTraitant.count({
        where: { id: dto.sousTraitantId, companyId: user.companyId },
      });
      if (!ok)
        throw new BusinessException('SOUS_TRAITANT_INTROUVABLE', 'Sous-traitant introuvable.');
    }
  }

  async createReserve(user: AuthUser, dto: CreateReserveDto) {
    await this.assertChantier(user, dto.chantierId);
    await this.assertIntervenants(user, dto);
    const r = await this.prisma.reserve.create({
      data: {
        ...dto,
        companyId: user.companyId,
        createdById: user.id,
        dateConstat: dto.dateConstat ?? new Date(),
      },
      select: { id: true },
    });
    return this.reserve(user, r.id);
  }

  async updateReserve(user: AuthUser, id: number, dto: UpdateReserveDto) {
    const r = await this.reserve(user, id);
    if (r.statut === 'LEVEE')
      throw new BusinessException('RESERVE_LEVEE', 'Cette réserve est déjà levée.');
    await this.assertIntervenants(user, dto);
    await this.prisma.reserve.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.dateEcheance !== undefined &&
          +(dto.dateEcheance ?? 0) !== +(r.dateEcheance ?? 0) && { retardNotifieAt: null }),
      },
    });
    return this.reserve(user, id);
  }

  async removeReserve(user: AuthUser, id: number) {
    const r = await this.reserve(user, id);
    for (const p of r.preuves) await this.fichiers.remove(p.id);
    await this.prisma.reserve.delete({ where: { id } });
  }

  async ajouterPreuves(user: AuthUser, id: number, photos: UploadedBinary[] | undefined) {
    const r = await this.reserve(user, id);
    if (!photos?.length) throw new BusinessException('FICHIER_MANQUANT', 'Aucune photo reçue.');
    if (r.preuves.length + photos.length > MAX_PREUVES_RESERVE)
      throw new BusinessException(
        'TROP_DE_PHOTOS',
        `${MAX_PREUVES_RESERVE} photos au maximum par réserve.`,
      );
    for (const p of photos) {
      const f = await this.fichiers.create(user, p, {}, undefined, { imagesOnly: true });
      await this.prisma.fichier.update({ where: { id: f.id }, data: { reserveId: r.id } });
    }
    return this.reserve(user, id);
  }

  async supprimerPreuve(user: AuthUser, id: number, fichierId: number) {
    const r = await this.reserve(user, id);
    if (r.statut === 'LEVEE')
      throw new BusinessException('RESERVE_LEVEE', 'La preuve d’une réserve levée est conservée.');
    if (!r.preuves.some((p) => p.id === fichierId))
      throw new NotFoundException(`Fichier #${fichierId} introuvable`);
    await this.fichiers.remove(fichierId);
    return this.reserve(user, id);
  }

  /** Lifted with a proof: what was done, and at least one photo. */
  async lever(user: AuthUser, id: number, dto: LeverReserveDto) {
    const r = await this.reserve(user, id);
    if (r.statut === 'LEVEE')
      throw new BusinessException('RESERVE_LEVEE', 'Cette réserve est déjà levée.');
    if (!r.preuves.length)
      throw new BusinessException(
        'PREUVE_MANQUANTE',
        'Ajoutez au moins une photo prouvant que la réserve est levée.',
      );
    await this.prisma.reserve.update({
      where: { id },
      data: {
        statut: 'LEVEE',
        dateLevee: new Date(),
        leveeParId: user.id,
        commentaireLevee: dto.commentaire,
      },
    });
    return this.reserve(user, id);
  }

  async rouvrir(user: AuthUser, id: number) {
    const r = await this.reserve(user, id);
    if (r.statut !== 'LEVEE')
      throw new BusinessException('RESERVE_NON_LEVEE', 'Cette réserve n’est pas levée.');
    await this.prisma.reserve.update({
      where: { id },
      data: { statut: 'OUVERTE', dateLevee: null, leveeParId: null, retardNotifieAt: null },
    });
    return this.reserve(user, id);
  }

  // ── a ticket and its warranties (CDC 4.4: human eligibility decision) ──

  private async ticket(user: AuthUser, ticketId: number) {
    const t = await this.prisma.savTicket.findFirst({
      where: { AND: [savScope(user), { id: ticketId }] },
      select: {
        id: true,
        createdAt: true,
        chantierId: true,
        clientProduit: { select: { chantierId: true } },
        garantieId: true,
        garantieDecision: true,
        garantieMotif: true,
        garantieDecideAt: true,
        garantieDecidePar: PERSONNE,
        garantie: {
          select: { id: true, type: true, libelle: true, dateDebut: true, dateFin: true },
        },
      },
    });
    if (!t) throw new NotFoundException(`Ticket SAV #${ticketId} introuvable`);
    return t;
  }

  /** The warranties of the ticket's job site, each with "does it cover the claim date?". */
  async pourTicket(user: AuthUser, ticketId: number) {
    const t = await this.ticket(user, ticketId);
    const chantierId = t.chantierId ?? t.clientProduit?.chantierId ?? null;
    const [garanties, reserves] = chantierId
      ? await Promise.all([
          this.prisma.garantie.findMany({
            where: { chantierId },
            orderBy: { dateFin: 'asc' },
            select: {
              id: true,
              type: true,
              libelle: true,
              dateDebut: true,
              dateFin: true,
              conditions: true,
            },
          }),
          this.prisma.reserve.findMany({
            where: { chantierId, statut: { not: 'LEVEE' } },
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              description: true,
              localisation: true,
              dateEcheance: true,
              statut: true,
            },
          }),
        ])
      : [[], []];
    const { clientProduit: _cp, ...decision } = t;
    return {
      chantierId,
      decision,
      garanties: garanties.map((g) => ({
        ...g,
        couvre: couvre(g, t.createdAt),
        etat: etatGarantie(g),
      })),
      reservesOuvertes: reserves,
    };
  }

  async decider(user: AuthUser, ticketId: number, dto: DecisionGarantieDto) {
    const t = await this.ticket(user, ticketId);
    let libelle = '';
    if (dto.garantieId) {
      const chantierId = t.chantierId ?? t.clientProduit?.chantierId;
      const g = await this.prisma.garantie.findFirst({
        where: { id: dto.garantieId, chantierId: chantierId ?? -1 },
      });
      if (!g)
        throw new BusinessException(
          'GARANTIE_INTROUVABLE',
          'Cette garantie ne concerne pas le chantier du ticket.',
        );
      libelle = ` (${g.libelle ?? g.type})`;
    } else if (dto.decision === 'COUVERT') {
      throw new BusinessException(
        'GARANTIE_MANQUANTE',
        'Choisissez la garantie qui couvre la demande.',
      );
    }
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.savTicket.update({
        where: { id: ticketId },
        data: {
          garantieId: dto.garantieId ?? null,
          garantieDecision: dto.decision,
          garantieMotif: dto.motif,
          garantieDecideParId: user.id,
          garantieDecideAt: now,
        },
      }),
      // Traceability (CDC 11): every warranty decision is kept in the ticket's internal notes
      this.prisma.savTicketNote.create({
        data: {
          ticketId,
          userId: user.id,
          visibleClient: false,
          contenu: `Garantie : ${dto.decision === 'COUVERT' ? `prise en charge couverte${libelle}` : 'hors garantie'}. Justification : ${dto.motif}`,
        },
      }),
    ]);
    return this.pourTicket(user, ticketId);
  }
}
