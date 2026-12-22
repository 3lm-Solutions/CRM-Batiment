import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron } from '@nestjs/schedule';
import {
  type AuthUser,
  BusinessException,
  ReferencePrefix,
  ReferenceService,
} from '../../../common';
import { col, dateFr, lireCsv, nombre } from '../../../common/csv';
import { OrdreStatut, Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { FichiersService } from '../../core/storage/fichiers.service';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { ClientNotifierService } from '../../core/mail/client-notifier.service';
import { maintenanceRappelClientMail } from '../../core/mail/templates/portails.templates';
import {
  aGenerer,
  enRetard,
  ORDRE_OUVERT,
  type PointChecklist,
  suivante,
  verifierCloture,
} from './maintenance-rules';

export const MaintenanceEvents = {
  ORDRE_A_VALIDER: 'maintenance.ordre-a-valider',
  RAPPEL: 'maintenance.rappel',
  RETARD: 'maintenance.retard',
  REALISE: 'maintenance.realise',
} as const;
export interface MaintenanceEvent {
  companyId: number;
  ordreId: number;
  reference: string;
  equipement: string;
  chantierReference: string;
  echeance: Date;
  debut?: Date | null;
  technicienId?: number | null;
  sousTraitantUserId?: number | null;
}

const PERSONNE = { select: { id: true, nom: true, prenom: true } } as const;
const EQUIPEMENT_INCLUDE = {
  chantier: {
    select: {
      id: true,
      reference: true,
      adresse: true,
      client: { select: { id: true, nom: true, prenom: true } },
    },
  },
  logement: {
    select: { id: true, batiment: true, numero: true, partieCommune: true, etage: true },
  },
  installateur: { select: { id: true, nom: true } },
  mainteneur: { select: { id: true, nom: true } },
} satisfies Prisma.EquipementInclude;
const ORDRE_INCLUDE = {
  plan: { select: { id: true, libelle: true, periodiciteMois: true, toleranceJours: true } },
  equipement: {
    include: {
      chantier: { select: { id: true, reference: true, adresse: true } },
      logement: { select: { batiment: true, numero: true } },
    },
  },
  technicien: PERSONNE,
  sousTraitant: { select: { id: true, nom: true } },
  ticketsCorrectifs: { select: { id: true, reference: true, statut: true } },
  photos: {
    select: { id: true, nom: true, mime: true, savPhase: true, legende: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.OrdreMaintenanceInclude;

export const MAX_LIGNES_EQUIPEMENTS = 2000;
export const MAX_PHOTOS_ORDRE = 12;

/**
 * CDC SAV 15: the installed equipment, its maintenance plans, the orders generated before each
 * due date, their execution (checklist + report) and the corrective tickets they lead to.
 */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly references: ReferenceService,
    private readonly events: EventEmitter2,
    private readonly notifier: ClientNotifierService,
    private readonly fichiers: FichiersService,
  ) {}

  // ── équipements ─────────────────────────────────────────────────────────

  async equipements(
    user: AuthUser,
    q: { chantierId?: number; categorie?: string; search?: string },
  ) {
    return this.prisma.equipement.findMany({
      where: {
        companyId: user.companyId,
        chantierId: q.chantierId,
        categorie: q.categorie ? { equals: q.categorie, mode: 'insensitive' } : undefined,
        ...(q.search && {
          OR: [
            { marque: { contains: q.search, mode: 'insensitive' } },
            { modele: { contains: q.search, mode: 'insensitive' } },
            { numeroSerie: { contains: q.search, mode: 'insensitive' } },
            { chantier: { reference: { contains: q.search, mode: 'insensitive' } } },
          ],
        }),
      },
      include: {
        ...EQUIPEMENT_INCLUDE,
        plans: {
          where: { statut: 'ACTIF' },
          select: { id: true, libelle: true, prochaineEcheance: true },
        },
      },
      orderBy: [{ chantierId: 'desc' }, { categorie: 'asc' }],
      take: 500,
    });
  }

  async equipement(user: AuthUser, id: number) {
    const e = await this.prisma.equipement.findFirst({
      where: { id, companyId: user.companyId },
      include: {
        ...EQUIPEMENT_INCLUDE,
        plans: {
          orderBy: { createdAt: 'desc' },
          include: { technicien: PERSONNE, sousTraitant: { select: { id: true, nom: true } } },
        },
        ordres: { orderBy: { echeance: 'desc' }, take: 50, include: ORDRE_INCLUDE },
        savTickets: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: { id: true, reference: true, titre: true, statut: true, createdAt: true },
        },
        garanties: {
          select: { id: true, type: true, libelle: true, dateDebut: true, dateFin: true },
        },
      },
    });
    if (!e) throw new NotFoundException(`Équipement #${id} introuvable`);
    return e;
  }

  private async assertLiensEquipement(
    user: AuthUser,
    dto: {
      chantierId?: number;
      logementId?: number | null;
      installateurId?: number | null;
      mainteneurId?: number | null;
    },
    chantierId?: number,
  ) {
    const cid = dto.chantierId ?? chantierId;
    const [c, l, st] = await Promise.all([
      cid ? this.prisma.chantier.count({ where: { id: cid, companyId: user.companyId } }) : 1,
      dto.logementId
        ? this.prisma.logement.count({ where: { id: dto.logementId, chantierId: cid ?? -1 } })
        : 1,
      this.prisma.sousTraitant.count({
        where: {
          id: { in: [dto.installateurId, dto.mainteneurId].filter((x): x is number => !!x) },
          companyId: user.companyId,
        },
      }),
    ]);
    if (!c || !l || st < new Set([dto.installateurId, dto.mainteneurId].filter(Boolean)).size)
      throw new BusinessException(
        'LIEN_INVALIDE',
        'Chantier, logement ou sous-traitant introuvable.',
      );
  }

  private equipementData(dto: Record<string, unknown>) {
    const d = (v: unknown) => (v === undefined ? undefined : v ? new Date(v as string) : null);
    return {
      ...dto,
      dateInstallation: d(dto.dateInstallation),
      garantieDebut: d(dto.garantieDebut),
      garantieFin: d(dto.garantieFin),
    } as Prisma.EquipementUncheckedUpdateInput;
  }

  async createEquipement(
    user: AuthUser,
    dto: { chantierId: number; categorie: string } & Record<string, unknown>,
  ) {
    await this.assertLiensEquipement(user, dto);
    const ch = await this.prisma.chantier.findFirst({
      where: { id: dto.chantierId },
      select: { clientId: true },
    });
    return this.prisma.equipement.create({
      data: {
        ...(this.equipementData(dto) as Prisma.EquipementUncheckedCreateInput),
        companyId: user.companyId,
        clientId: ch?.clientId ?? null,
      },
      include: EQUIPEMENT_INCLUDE,
    });
  }

  async updateEquipement(user: AuthUser, id: number, dto: Record<string, unknown>) {
    const e = await this.prisma.equipement.findFirst({
      where: { id, companyId: user.companyId },
      select: { chantierId: true },
    });
    if (!e) throw new NotFoundException(`Équipement #${id} introuvable`);
    const { chantierId: _ignored, ...rest } = dto;
    await this.assertLiensEquipement(user, rest, e.chantierId);
    return this.prisma.equipement.update({
      where: { id },
      data: this.equipementData(rest),
      include: EQUIPEMENT_INCLUDE,
    });
  }

  /**
   * CSV of a job site's equipment. Columns: categorie, marque, modele, numero serie, reference,
   * localisation, batiment + numero (the logement), date installation, fournisseur, garantie fin,
   * duree vie. Same serial number on the job site = update, not a duplicate.
   */
  async importerEquipements(user: AuthUser, chantierId: number, csv: string, simulation = false) {
    const ch = await this.prisma.chantier.findFirst({
      where: { id: chantierId, companyId: user.companyId },
      select: { id: true, clientId: true },
    });
    if (!ch) throw new NotFoundException(`Chantier #${chantierId} introuvable`);
    const rows = lireCsv(csv);
    if (!rows.length)
      throw new BusinessException('CSV_VIDE', 'Le fichier ne contient aucune ligne.');
    if (rows.length > MAX_LIGNES_EQUIPEMENTS)
      throw new BusinessException('CSV_TROP_LONG', `${MAX_LIGNES_EQUIPEMENTS} lignes au maximum.`);
    const [logements, existants] = await Promise.all([
      this.prisma.logement.findMany({
        where: { chantierId },
        select: { id: true, batiment: true, numero: true },
      }),
      this.prisma.equipement.findMany({
        where: { chantierId, numeroSerie: { not: null } },
        select: { id: true, numeroSerie: true },
      }),
    ]);
    const parSerie = new Map(existants.map((e) => [e.numeroSerie!.toLowerCase(), e.id]));
    const erreurs: { ligne: number; message: string }[] = [];
    const vus = new Set<string>();
    const ops: Prisma.PrismaPromise<unknown>[] = [];
    let crees = 0;
    let majs = 0;
    rows.forEach((r, i) => {
      const ligne = i + 2;
      const categorie = col(r, 'categorie', 'type', 'equipement');
      if (!categorie) return erreurs.push({ ligne, message: 'Catégorie manquante' });
      const serie = col(r, 'numeroserie', 'serie', 'ns', 'nserie');
      if (serie) {
        if (vus.has(serie.toLowerCase()))
          return erreurs.push({
            ligne,
            message: `N° de série en double dans le fichier : ${serie}`,
          });
        vus.add(serie.toLowerCase());
      }
      let logementId: number | null = null;
      const num = col(r, 'numero', 'lot', 'logement');
      if (num) {
        const bat = (col(r, 'batiment', 'bat') ?? '').toLowerCase();
        const n = num.toLowerCase().trim();
        // « A 101 » in a single column = bâtiment A, numéro 101; a numéro alone if it is unique
        const l =
          logements.find((x) => x.numero.toLowerCase() === n && x.batiment.toLowerCase() === bat) ??
          (bat
            ? undefined
            : logements.find((x) => `${x.batiment} ${x.numero}`.toLowerCase() === n)) ??
          (bat
            ? undefined
            : (() => {
                const m = logements.filter((x) => x.numero.toLowerCase() === n);
                return m.length === 1 ? m[0] : undefined;
              })());
        if (!l)
          return erreurs.push({
            ligne,
            message: `Logement inconnu : ${bat ? `${bat} ` : ''}${num}`,
          });
        logementId = l.id;
      }
      const txtDate = col(r, 'dateinstallation', 'installation', 'miseenservice');
      const dateInstallation = dateFr(txtDate);
      if (txtDate && !dateInstallation)
        return erreurs.push({ ligne, message: `Date illisible : « ${txtDate} »` });
      const txtGarantie = col(r, 'garantiefin', 'findegarantie');
      const garantieFin = dateFr(txtGarantie);
      if (txtGarantie && !garantieFin)
        return erreurs.push({ ligne, message: `Fin de garantie illisible : « ${txtGarantie} »` });
      const data = {
        categorie,
        marque: col(r, 'marque') ?? null,
        modele: col(r, 'modele') ?? null,
        numeroSerie: serie ?? null,
        reference: col(r, 'reference', 'ref') ?? null,
        localisation: col(r, 'localisation', 'emplacement') ?? null,
        fournisseur: col(r, 'fournisseur') ?? null,
        dateInstallation: dateInstallation ?? null,
        garantieFin: garantieFin ?? null,
        dureeVieAnnees: nombre(col(r, 'dureevie', 'dureevieannees')) ?? null,
        logementId,
      };
      const id = serie ? parSerie.get(serie.toLowerCase()) : undefined;
      if (id) {
        majs++;
        if (!simulation) ops.push(this.prisma.equipement.update({ where: { id }, data }));
      } else {
        crees++;
        if (!simulation)
          ops.push(
            this.prisma.equipement.create({
              data: { ...data, companyId: user.companyId, chantierId, clientId: ch.clientId },
            }),
          );
      }
    });
    if (!simulation && ops.length) await this.prisma.$transaction(ops);
    return { lignes: rows.length, crees, misAJour: majs, erreurs, simulation };
  }

  // ── plans ───────────────────────────────────────────────────────────────

  private async assertPrestataire(
    user: AuthUser,
    dto: { sousTraitantId?: number | null; technicienId?: number | null },
  ) {
    const [st, t] = await Promise.all([
      dto.sousTraitantId
        ? this.prisma.sousTraitant.count({
            where: { id: dto.sousTraitantId, companyId: user.companyId },
          })
        : 1,
      dto.technicienId
        ? this.prisma.user.count({
            where: { id: dto.technicienId, companyId: user.companyId, actif: true },
          })
        : 1,
    ]);
    if (!st || !t) throw new BusinessException('LIEN_INVALIDE', 'Prestataire introuvable.');
  }

  async createPlan(user: AuthUser, equipementId: number, dto: PlanInput) {
    const e = await this.prisma.equipement.count({
      where: { id: equipementId, companyId: user.companyId },
    });
    if (!e) throw new NotFoundException(`Équipement #${equipementId} introuvable`);
    await this.assertPrestataire(user, dto);
    const plan = await this.prisma.planMaintenance.create({
      data: {
        ...dto,
        checklist: clean(dto.checklist),
        prochaineEcheance: new Date(dto.prochaineEcheance),
        contratFin: dto.contratFin ? new Date(dto.contratFin) : null,
        equipementId,
        companyId: user.companyId,
      },
    });
    await this.genererPlan(plan.id, new Date());
    return plan;
  }

  async updatePlan(
    user: AuthUser,
    id: number,
    dto: Partial<PlanInput> & { statut?: 'ACTIF' | 'SUSPENDU' | 'RESILIE' | 'TERMINE' },
  ) {
    const p = await this.prisma.planMaintenance.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!p) throw new NotFoundException(`Plan #${id} introuvable`);
    await this.assertPrestataire(user, dto);
    const plan = await this.prisma.planMaintenance.update({
      where: { id },
      data: {
        ...dto,
        checklist: dto.checklist ? clean(dto.checklist) : undefined,
        prochaineEcheance: dto.prochaineEcheance ? new Date(dto.prochaineEcheance) : undefined,
        contratFin:
          dto.contratFin === undefined
            ? undefined
            : dto.contratFin
              ? new Date(dto.contratFin)
              : null,
      },
    });
    // A plan stopped: its orders not started yet are cancelled
    if (dto.statut && dto.statut !== 'ACTIF')
      await this.prisma.ordreMaintenance.updateMany({
        where: { planId: id, statut: { in: ['A_VALIDER', 'A_PLANIFIER', 'REPORTE'] } },
        data: { statut: 'ANNULE', motif: `Plan ${dto.statut.toLowerCase()}` },
      });
    else await this.genererPlan(id, new Date());
    return plan;
  }

  // ── orders: generation (cron) ───────────────────────────────────────────

  /** Daily, 6 am: orders of the due dates within the notice period; reminders; late orders. */
  @Cron('0 6 * * *', { timeZone: 'Europe/Paris' })
  async quotidien(now: Date = new Date()) {
    const plans = await this.prisma.planMaintenance.findMany({
      where: { statut: 'ACTIF' },
      select: { id: true, prochaineEcheance: true, delaiPrevenanceJours: true },
    });
    let generes = 0;
    for (const p of plans)
      if (
        aGenerer(p.prochaineEcheance, p.delaiPrevenanceJours, now) &&
        (await this.genererPlan(p.id, now))
      )
        generes++;
    const rappels = await this.rappels(now);
    const retards = await this.retards(now);
    if (generes || rappels || retards)
      this.logger.log(
        `Maintenance : ${generes} ordre(s) générés, ${rappels} rappel(s), ${retards} retard(s)`,
      );
    return { generes, rappels, retards };
  }

  /** Creates the order of the plan's next due date if it is within the notice period. Idempotent. */
  private async genererPlan(planId: number, now: Date) {
    const p = await this.prisma.planMaintenance.findUnique({
      where: { id: planId },
      include: { equipement: { include: { chantier: { select: { reference: true } } } } },
    });
    if (!p || p.statut !== 'ACTIF' || !aGenerer(p.prochaineEcheance, p.delaiPrevenanceJours, now))
      return null;
    if (p.contratFin && p.contratFin < p.prochaineEcheance) return null;
    const existe = await this.prisma.ordreMaintenance.count({
      where: { planId, echeance: p.prochaineEcheance },
    });
    if (existe) return null;
    const ordre = await this.prisma
      .$transaction(async (tx) =>
        tx.ordreMaintenance.create({
          data: {
            companyId: p.companyId,
            reference: await this.references.next(ReferencePrefix.MAINTENANCE, p.companyId, tx),
            planId,
            equipementId: p.equipementId,
            echeance: p.prochaineEcheance,
            statut: p.validationRequise ? 'A_VALIDER' : 'A_PLANIFIER',
            technicienId: p.technicienId,
            sousTraitantId: p.sousTraitantId,
            checklist: p.checklist.map((libelle) => ({ libelle, fait: false })),
          },
        }),
      )
      .catch((e: unknown) => {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null; // another instance
        throw e;
      });
    if (ordre && p.validationRequise)
      this.events.emit(MaintenanceEvents.ORDRE_A_VALIDER, {
        companyId: p.companyId,
        ordreId: ordre.id,
        reference: ordre.reference,
        equipement: [p.equipement.categorie, p.equipement.marque].filter(Boolean).join(' '),
        chantierReference: p.equipement.chantier.reference,
        echeance: ordre.echeance,
      } satisfies MaintenanceEvent);
    return ordre;
  }

  private async evt(id: number): Promise<MaintenanceEvent> {
    const o = await this.prisma.ordreMaintenance.findUniqueOrThrow({
      where: { id },
      include: {
        equipement: { include: { chantier: { select: { reference: true } } } },
        sousTraitant: { select: { userId: true } },
      },
    });
    return {
      companyId: o.companyId,
      ordreId: o.id,
      reference: o.reference,
      equipement: [o.equipement.categorie, o.equipement.marque].filter(Boolean).join(' '),
      chantierReference: o.equipement.chantier.reference,
      echeance: o.echeance,
      debut: o.debut,
      technicienId: o.technicienId,
      sousTraitantUserId: o.sousTraitant?.userId ?? null,
    };
  }

  /** Planned visits in the next 48 h: reminder to the technician / provider, once. */
  private async rappels(now: Date) {
    const rows = await this.prisma.ordreMaintenance.findMany({
      where: {
        statut: 'PLANIFIE',
        rappelEnvoyeAt: null,
        debut: { gte: now, lte: new Date(now.getTime() + 2 * 86_400_000) },
      },
      select: { id: true },
    });
    for (const r of rows) {
      const { count } = await this.prisma.ordreMaintenance.updateMany({
        where: { id: r.id, rappelEnvoyeAt: null },
        data: { rappelEnvoyeAt: now },
      });
      if (!count) continue;
      this.events.emit(MaintenanceEvents.RAPPEL, await this.evt(r.id));
      await this.rappelClient(r.id);
    }
    return rows.length;
  }

  /** CDC 15.4: the client (occupant / owner) is reminded of the visit on his preferred channel. */
  private async rappelClient(ordreId: number) {
    try {
      const o = await this.prisma.ordreMaintenance.findUniqueOrThrow({
        where: { id: ordreId },
        include: {
          company: { select: { nom: true } },
          equipement: {
            include: {
              chantier: { select: { adresse: true, clientId: true } },
              logement: { select: { clientId: true } },
            },
          },
        },
      });
      const clientId =
        o.equipement.logement?.clientId ?? o.equipement.clientId ?? o.equipement.chantier.clientId;
      const client = await this.prisma.client.findUnique({
        where: { id: clientId },
        select: { nom: true, prenom: true },
      });
      if (!client || !o.debut) return;
      const clientNom = [client.prenom, client.nom].filter(Boolean).join(' ');
      const equipement = [o.equipement.categorie, o.equipement.marque].filter(Boolean).join(' ');
      const date = o.debut.toLocaleString('fr-FR', {
        timeZone: 'Europe/Paris',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      });
      await this.notifier.notifier({
        clientId,
        companyId: o.companyId,
        evenement: 'MAINTENANCE_RAPPEL',
        whatsapp: [clientNom, equipement, date],
        mail: maintenanceRappelClientMail({
          clientNom,
          entreprise: o.company.nom,
          equipement,
          adresse: o.equipement.chantier.adresse,
          date,
        }),
      });
    } catch (e) {
      this.logger.error(
        `Rappel client de l’ordre #${ordreId} non envoyé`,
        e instanceof Error ? e.stack : String(e),
      );
    }
  }

  private async retards(now: Date) {
    const rows = await this.prisma.ordreMaintenance.findMany({
      where: { statut: { in: [...ORDRE_OUVERT] }, retardNotifieAt: null, echeance: { lt: now } },
      select: {
        id: true,
        statut: true,
        echeance: true,
        plan: { select: { toleranceJours: true } },
      },
    });
    let n = 0;
    for (const r of rows) {
      if (!enRetard(r, r.plan.toleranceJours, now)) continue;
      const { count } = await this.prisma.ordreMaintenance.updateMany({
        where: { id: r.id, retardNotifieAt: null },
        data: { retardNotifieAt: now },
      });
      if (count) {
        n++;
        this.events.emit(MaintenanceEvents.RETARD, await this.evt(r.id));
      }
    }
    return n;
  }

  // ── orders: workflow ────────────────────────────────────────────────────

  async ordres(
    user: AuthUser,
    q: { statut?: string; retard?: boolean; equipementId?: number; chantierId?: number },
  ) {
    const now = new Date();
    const rows = await this.prisma.ordreMaintenance.findMany({
      where: {
        companyId: user.companyId,
        statut: q.statut
          ? (q.statut as OrdreStatut)
          : q.retard
            ? { in: [...ORDRE_OUVERT] }
            : undefined,
        equipementId: q.equipementId,
        equipement: q.chantierId ? { chantierId: q.chantierId } : undefined,
        // A technician / subcontractor only sees his orders, once the responsable has validated them
        ...(this.restreint(user) && {
          OR: [{ technicienId: user.id }, { sousTraitant: { userId: user.id } }],
          NOT: { statut: 'A_VALIDER' },
        }),
      },
      include: ORDRE_INCLUDE,
      orderBy: { echeance: 'asc' },
      take: 300,
    });
    const out = rows.map((o) => ({ ...o, enRetard: enRetard(o, o.plan.toleranceJours, now) }));
    return q.retard ? out.filter((o) => o.enRetard) : out;
  }

  /** A field technician / subcontractor sees only his own orders. */
  private restreint(user: AuthUser) {
    return (
      user.role === Role.AGENT_SAV ||
      user.role === Role.SOUS_TRAITANT ||
      user.role === Role.CHEF_CHANTIER
    );
  }

  async ordre(user: AuthUser, id: number) {
    const o = await this.prisma.ordreMaintenance.findFirst({
      where: {
        id,
        companyId: user.companyId,
        ...(this.restreint(user) && {
          OR: [{ technicienId: user.id }, { sousTraitant: { userId: user.id } }],
        }),
      },
      include: ORDRE_INCLUDE,
    });
    if (!o) throw new NotFoundException(`Ordre de maintenance #${id} introuvable`);
    return { ...o, enRetard: enRetard(o, o.plan.toleranceJours, new Date()) };
  }

  private async passer(
    user: AuthUser,
    id: number,
    depuis: OrdreStatut[],
    data: Prisma.OrdreMaintenanceUncheckedUpdateInput,
  ) {
    const o = await this.ordre(user, id);
    if (!depuis.includes(o.statut))
      throw new BusinessException(
        'STATUT_INVALIDE',
        `Action impossible : l’ordre est « ${o.statut.toLowerCase().replace('_', ' ')} ».`,
      );
    await this.prisma.ordreMaintenance.update({ where: { id }, data });
    return o;
  }

  valider(user: AuthUser, id: number) {
    return this.passer(user, id, ['A_VALIDER'], { statut: 'A_PLANIFIER' }).then(() =>
      this.ordre(user, id),
    );
  }

  async planifier(
    user: AuthUser,
    id: number,
    dto: {
      debut: string;
      fin: string;
      technicienId?: number | null;
      sousTraitantId?: number | null;
    },
  ) {
    const debut = new Date(dto.debut);
    const fin = new Date(dto.fin);
    if (!(fin > debut))
      throw new BusinessException('CRENEAU_INVALIDE', 'La fin doit être après le début.');
    await this.assertPrestataire(user, dto);
    if (dto.technicienId) {
      const absent = await this.prisma.indisponibilite.count({
        where: { userId: dto.technicienId, debut: { lt: fin }, fin: { gt: debut } },
      });
      if (absent)
        throw new BusinessException(
          'TECHNICIEN_ABSENT',
          'Ce technicien est indisponible sur ce créneau.',
        );
    }
    const o = await this.passer(user, id, ['A_PLANIFIER', 'PLANIFIE', 'REPORTE'], {
      statut: 'PLANIFIE',
      debut,
      fin,
      technicienId: dto.technicienId === undefined ? undefined : dto.technicienId,
      sousTraitantId: dto.sousTraitantId === undefined ? undefined : dto.sousTraitantId,
      rappelEnvoyeAt: null,
    });
    if (o.statut === 'PLANIFIE' || o.statut === 'REPORTE')
      await this.prisma.ordreMaintenance.update({
        where: { id },
        data: { nbReports: { increment: 1 } },
      });
    return this.ordre(user, id);
  }

  demarrer(user: AuthUser, id: number) {
    return this.passer(user, id, ['PLANIFIE', 'A_PLANIFIER'], {
      statut: 'EN_COURS',
      debut: new Date(),
    }).then(() => this.ordre(user, id));
  }

  async reporter(user: AuthUser, id: number, motif: string) {
    if (!motif?.trim())
      throw new BusinessException('MOTIF_REQUIS', 'Le motif du report est obligatoire.');
    await this.passer(user, id, ['A_PLANIFIER', 'PLANIFIE'], {
      statut: 'REPORTE',
      motif: motif.trim(),
      debut: null,
      fin: null,
    });
    return this.ordre(user, id);
  }

  /** CDC 15.5: photos before / during / after a maintenance visit. */
  async photos(
    user: AuthUser,
    id: number,
    files: UploadedBinary[] | undefined,
    dto: { phase: string; legende?: string | null },
  ) {
    const o = await this.ordre(user, id);
    if (['ANNULE', 'A_VALIDER'].includes(o.statut))
      throw new BusinessException(
        'STATUT_INVALIDE',
        'Pas de photo sur un ordre annulé ou à valider.',
      );
    if (!files?.length) throw new BusinessException('FICHIER_MANQUANT', 'Aucune photo reçue.');
    const deja = await this.prisma.fichier.count({ where: { ordreMaintenanceId: id } });
    if (deja + files.length > MAX_PHOTOS_ORDRE)
      throw new BusinessException(
        'TROP_DE_PHOTOS',
        `${MAX_PHOTOS_ORDRE} photos au maximum par ordre (déjà ${deja}).`,
      );
    for (const file of files) {
      const f = await this.fichiers.create(
        user,
        file,
        { chantierId: o.equipement.chantier.id },
        undefined,
        { imagesOnly: true },
      );
      await this.prisma.fichier.update({
        where: { id: f.id },
        data: {
          ordreMaintenanceId: id,
          savPhase: dto.phase as never,
          legende: dto.legende ?? null,
        },
      });
    }
    return this.ordre(user, id);
  }

  /** CDC 15.5: checklist + report, then the next due date of the plan. */
  async cloturer(
    user: AuthUser,
    id: number,
    dto: { checklist: PointChecklist[]; rapport: string; releves?: string | null },
  ) {
    const o = await this.ordre(user, id);
    if (!['EN_COURS', 'PLANIFIE'].includes(o.statut))
      throw new BusinessException(
        'STATUT_INVALIDE',
        'Seul un ordre planifié ou en cours peut être clôturé.',
      );
    const attendu = (o.checklist as unknown as PointChecklist[]).map((p) => p.libelle);
    const recu = new Map(dto.checklist.map((p) => [p.libelle, p]));
    const checklist = attendu.map((libelle) => ({
      libelle,
      fait: !!recu.get(libelle)?.fait,
      commentaire: recu.get(libelle)?.commentaire?.trim() || null,
    }));
    const erreur = verifierCloture(checklist, dto.rapport);
    if (erreur) throw new BusinessException('CLOTURE_INCOMPLETE', erreur);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.ordreMaintenance.update({
        where: { id },
        data: {
          statut: 'REALISE',
          checklist,
          rapport: dto.rapport.trim(),
          releves: dto.releves?.trim() || null,
          realiseAt: now,
          fin: o.fin ?? now,
        },
      }),
      this.prisma.planMaintenance.update({
        where: { id: o.planId },
        data: { prochaineEcheance: suivante(o.echeance, o.plan.periodiciteMois, now) },
      }),
    ]);
    this.events.emit(MaintenanceEvents.REALISE, await this.evt(id));
    await this.genererPlan(o.planId, now);
    return this.ordre(user, id);
  }

  async annuler(user: AuthUser, id: number, motif: string) {
    if (!motif?.trim()) throw new BusinessException('MOTIF_REQUIS', 'Le motif est obligatoire.');
    const o = await this.passer(user, id, ['A_VALIDER', 'A_PLANIFIER', 'PLANIFIE', 'REPORTE'], {
      statut: 'ANNULE',
      motif: motif.trim(),
    });
    // The occurrence is skipped: the plan moves to its next due date
    await this.prisma.planMaintenance.update({
      where: { id: o.planId },
      data: { prochaineEcheance: suivante(o.echeance, o.plan.periodiciteMois, new Date()) },
    });
    return this.ordre(user, id);
  }

  /** CDC 15.6: an anomaly seen during the service opens a corrective SAV ticket. */
  async correctif(
    user: AuthUser,
    id: number,
    dto: {
      titre: string;
      description: string;
      priorite?: 'BASSE' | 'NORMALE' | 'HAUTE' | 'URGENTE';
    },
  ) {
    const o = await this.ordre(user, id);
    const e = await this.prisma.equipement.findUniqueOrThrow({
      where: { id: o.equipementId },
      include: { chantier: { select: { clientId: true } } },
    });
    const ticket = await this.prisma.$transaction(async (tx) => {
      const t = await tx.savTicket.create({
        data: {
          companyId: user.companyId,
          clientId: e.clientId ?? e.chantier.clientId,
          chantierId: e.chantierId,
          logementId: e.logementId,
          equipementId: e.id,
          ordreMaintenanceId: o.id,
          titre: dto.titre.trim(),
          description: `${dto.description.trim()}\n\n(Constaté lors de la maintenance ${o.reference}.)`,
          priorite: dto.priorite ?? 'NORMALE',
          createurId: user.id,
          reference: await this.references.next(ReferencePrefix.SAV, user.companyId, tx),
        },
      });
      await tx.savTicketHistorique.create({
        data: { ticketId: t.id, statut: 'OUVERT', userId: user.id },
      });
      return t;
    });
    return { id: ticket.id, reference: ticket.reference };
  }

  // ── dashboard (CDC 15.8) ────────────────────────────────────────────────

  async tableauDeBord(user: AuthUser) {
    const now = new Date();
    const debutAnnee = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const dans30 = new Date(now.getTime() + 30 * 86_400_000);
    const [
      equipements,
      plansActifs,
      parStatut,
      ouverts,
      realisesAnnee,
      aTemps,
      correctifs,
      contrats,
    ] = await Promise.all([
      this.prisma.equipement.count({ where: { companyId: user.companyId, actif: true } }),
      this.prisma.planMaintenance.count({ where: { companyId: user.companyId, statut: 'ACTIF' } }),
      this.prisma.ordreMaintenance.groupBy({
        by: ['statut'],
        where: { companyId: user.companyId },
        _count: { _all: true },
      }),
      this.prisma.ordreMaintenance.findMany({
        where: { companyId: user.companyId, statut: { in: [...ORDRE_OUVERT] } },
        select: { statut: true, echeance: true, plan: { select: { toleranceJours: true } } },
      }),
      this.prisma.ordreMaintenance.count({
        where: { companyId: user.companyId, statut: 'REALISE', realiseAt: { gte: debutAnnee } },
      }),
      this.prisma.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(*)::bigint AS n FROM "ordres_maintenance" o JOIN "plans_maintenance" p ON p.id = o."planId"
        WHERE o."companyId" = ${user.companyId} AND o.statut = 'REALISE' AND o."realiseAt" >= ${debutAnnee}
          AND o."realiseAt" <= o.echeance + (p."toleranceJours" || ' days')::interval`,
      this.prisma.savTicket.count({
        where: {
          companyId: user.companyId,
          ordreMaintenanceId: { not: null },
          createdAt: { gte: debutAnnee },
        },
      }),
      this.prisma.planMaintenance.findMany({
        where: { companyId: user.companyId, statut: 'ACTIF', contratFin: { lte: dans30 } },
        select: {
          id: true,
          libelle: true,
          contratFin: true,
          equipement: {
            select: { id: true, categorie: true, chantier: { select: { reference: true } } },
          },
        },
        orderBy: { contratFin: 'asc' },
      }),
    ]);
    const n = Number(aTemps[0]?.n ?? 0);
    return {
      equipements,
      plansActifs,
      parStatut: Object.fromEntries(parStatut.map((s) => [s.statut, s._count._all])),
      aVenir30j: ouverts.filter((o) => o.echeance <= dans30 && o.echeance >= now).length,
      enRetard: ouverts.filter((o) => enRetard(o, o.plan.toleranceJours, now)).length,
      realisesAnnee,
      tauxRespect: realisesAnnee ? Math.round((n / realisesAnnee) * 100) : null,
      correctifsAnnee: correctifs,
      contratsAEcheance: contrats,
    };
  }
}

export interface PlanInput {
  libelle: string;
  periodiciteMois: number;
  prochaineEcheance: string;
  dureeEstimeeMinutes?: number;
  checklist?: string[];
  sousTraitantId?: number | null;
  technicienId?: number | null;
  contratReference?: string | null;
  contratFin?: string | null;
  delaiPrevenanceJours?: number;
  toleranceJours?: number;
  validationRequise?: boolean;
}

const clean = (l?: string[]) => [...new Set((l ?? []).map((x) => x.trim()).filter(Boolean))];
