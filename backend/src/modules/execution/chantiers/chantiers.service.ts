import { col, dateFr, lireCsv } from '../../../common/csv';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AuthUser,
  BusinessException,
  paginate,
  ReferencePrefix,
  ReferenceService,
  seesCosts,
  toSkipTake,
} from '../../../common';
import { ChantierStatut, Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { FichiersService } from '../../core/storage/fichiers.service';
import type { DbClient } from '../../../prisma/prisma.types';
import { ChantierMachine } from './chantier-status';
import {
  AccesSousTraitantsDto,
  CreateChantierDto,
  CreateDocumentDto,
  QueryChantiersDto,
  UpdateChantierDto,
} from './dto/chantiers.dto';
import { CHECKLIST_SELECT } from './checklist/checklist-rules';
import { assertDateRange, chantierProgress } from './tache-rules';
import { toDates } from '../../../common/dates/to-dates';

/** Frozen job sites: no more changes to tasks, documents, notes or access. */
export const CHANTIER_FERME: ChantierStatut[] = ['CLOTURE', 'ANNULE'];

const DATES = ['dateDebut', 'dateFin'] as const;

const LIST_SELECT = {
  id: true,
  reference: true,
  statut: true,
  adresse: true,
  dateDebut: true,
  dateFin: true,
  client: { select: { id: true, nom: true, prenom: true } },
  chefChantier: { select: { id: true, nom: true, prenom: true } },
  taches: { select: { avancement: true } },
} satisfies Prisma.ChantierSelect;

/** What a quote can contribute to a job site (used by the workflow). */
export interface DevisForChantier {
  id: number;
  companyId: number;
  clientId: number;
  reference: string;
  chantierId: number | null;
  client: { adresseChantier: string | null; adresseClient: string | null };
}

export const MAX_LIGNES_IMPORT_CHANTIERS = 1000;

@Injectable()
export class ChantiersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly references: ReferenceService,
    private readonly fichiers: FichiersService,
  ) {}

  // ── read ────────────────────────────────────────────────────────────────

  async findAll(user: AuthUser, query: QueryChantiersDto) {
    // The role scope (e.g. a chef's own job sites) is ANDed with the filters: a filter or a
    // search can narrow it but never replace it (a spread let `chefChantierId: undefined`
    // or a search `OR` silently override the scope).
    const where: Prisma.ChantierWhereInput = {
      AND: [
        this.scope(user),
        {
          statut: query.statuts?.length ? { in: query.statuts } : undefined,
          clientId: query.clientId,
          chefChantierId: query.chefChantierId,
        },
        // 16/11 (mobile): period and team filters, each its own AND (they combine with the search)
        ...(query.au
          ? [{ OR: [{ dateDebut: null }, { dateDebut: { lte: new Date(query.au) } }] }]
          : []),
        ...(query.du
          ? [{ OR: [{ dateFin: null }, { dateFin: { gte: new Date(query.du) } }] }]
          : []),
        ...(query.intervenantId
          ? [
              {
                OR: [
                  { chefChantierId: query.intervenantId },
                  { taches: { some: { affectations: { some: { userId: query.intervenantId } } } } },
                  { sousTraitantsVisibles: { some: { userId: query.intervenantId } } },
                ],
              },
            ]
          : []),
        {
          ...(query.search && {
            OR: [
              { reference: { contains: query.search, mode: 'insensitive' } },
              { adresse: { contains: query.search, mode: 'insensitive' } },
              { client: { nom: { contains: query.search, mode: 'insensitive' } } },
            ],
          }),
        },
      ],
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.chantier.findMany({
        where,
        select: LIST_SELECT,
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.chantier.count({ where }),
    ]);
    const data = rows.map(({ taches, ...c }) => ({
      ...c,
      avancement: chantierProgress(taches),
      nombreTaches: taches.length,
    }));
    return paginate(data, total, query);
  }

  async findOne(user: AuthUser, id: number) {
    const internal = user.role !== Role.SOUS_TRAITANT;
    const chantier = await this.prisma.chantier.findFirst({
      where: { id, ...this.scope(user) },
      include: {
        client: {
          select: {
            id: true,
            nom: true,
            prenom: true,
            telephone: true,
            ...(internal && { email: true }),
          },
        },
        chefChantier: { select: { id: true, nom: true, prenom: true, telephone: true } },
        // Amounts only for the office (never for chef de chantier or sous-traitant)
        devis: {
          select: {
            id: true,
            reference: true,
            statut: true,
            ...(seesCosts(user) && internal && { totalHT: true, totalTTC: true }),
          },
        },
        taches: {
          orderBy: { ordre: 'asc' },
          include: {
            affectations: {
              include: { user: { select: { id: true, nom: true, prenom: true, role: true } } },
            },
            checklist: CHECKLIST_SELECT,
          },
        },
        documents: { orderBy: { createdAt: 'desc' } },
        ...(internal && {
          sousTraitantsVisibles: {
            select: { user: { select: { id: true, nom: true, prenom: true } } },
          },
        }),
      },
    });
    if (!chantier) await this.notVisible(user, id);
    // 16/11: the mode really applied (the job site's own, or the company's)
    const { modeInstallation: modeEntreprise } = await this.prisma.company.findUniqueOrThrow({
      where: { id: chantier!.companyId },
      select: { modeInstallation: true },
    });
    return {
      ...chantier!,
      avancement: chantierProgress(chantier!.taches),
      modeInstallationEffectif: chantier!.modeInstallation ?? modeEntreprise,
    };
  }

  /** Throws 404 if the user may not see this job site. */
  async assertAccess(user: AuthUser, id: number, db: DbClient = this.prisma) {
    const chantier = await db.chantier.findFirst({ where: { id, ...this.scope(user) } });
    if (!chantier) await this.notVisible(user, id, db);
    return chantier!;
  }

  /**
   * Same as assertAccess, and the job site must still be open. A CLOTURE / ANNULE job site is frozen:
   * the screens already hid the buttons, but the API accepted task, document, note and access changes.
   */
  async assertWritable(user: AuthUser, id: number, db: DbClient = this.prisma) {
    const chantier = await this.assertAccess(user, id, db);
    if (CHANTIER_FERME.includes(chantier.statut)) {
      throw new BusinessException(
        'CHANTIER_FERME',
        chantier.statut === 'ANNULE'
          ? 'Ce chantier est annulé : il ne peut plus être modifié.'
          : 'Ce chantier est clôturé : il ne peut plus être modifié.',
      );
    }
    return chantier;
  }

  // ── write ───────────────────────────────────────────────────────────────

  /**
   * CDC SAV 4.3: CSV import of job sites. Columns (any order, accents / case ignored):
   * client (email, or exact name), adresse, description, chef (email), debut, fin, notes.
   * A job site with the same client and address already exists → the line is skipped (no duplicate).
   * `simulation`: nothing is written, the report says what would happen.
   */
  async importer(user: AuthUser, csv: string, simulation = false) {
    const rows = lireCsv(csv);
    if (!rows.length)
      throw new BusinessException(
        'CSV_VIDE',
        'Le fichier ne contient aucune ligne (en-tête + données attendus).',
      );
    if (rows.length > MAX_LIGNES_IMPORT_CHANTIERS)
      throw new BusinessException(
        'CSV_TROP_LONG',
        `${MAX_LIGNES_IMPORT_CHANTIERS} lignes au maximum.`,
      );
    const [clients, chefs, existants] = await Promise.all([
      this.prisma.client.findMany({
        where: { companyId: user.companyId },
        select: { id: true, nom: true, prenom: true, email: true },
      }),
      this.prisma.user.findMany({
        where: { companyId: user.companyId, role: Role.CHEF_CHANTIER, actif: true },
        select: { id: true, email: true },
      }),
      this.prisma.chantier.findMany({
        where: { companyId: user.companyId },
        select: { clientId: true, adresse: true },
      }),
    ]);
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
    const parEmail = new Map(clients.filter((c) => c.email).map((c) => [norm(c.email!), c.id]));
    const parNom = new Map<string, number[]>();
    for (const c of clients)
      for (const n of [
        c.nom,
        [c.prenom, c.nom].filter(Boolean).join(' '),
        [c.nom, c.prenom].filter(Boolean).join(' '),
      ])
        parNom.set(norm(n), [...new Set([...(parNom.get(norm(n)) ?? []), c.id])]);
    const chefParEmail = new Map(chefs.map((c) => [norm(c.email), c.id]));
    const deja = new Set(existants.map((e) => `${e.clientId}|${norm(e.adresse)}`));
    const erreurs: { ligne: number; message: string }[] = [];
    const aCreer: Prisma.ChantierUncheckedCreateInput[] = [];
    let ignores = 0;
    rows.forEach((r, i) => {
      const ligne = i + 2;
      const clientTxt = col(r, 'client', 'clientemail', 'emailclient', 'nomclient');
      const adresse = col(r, 'adresse', 'adressechantier', 'lieu');
      if (!clientTxt) return erreurs.push({ ligne, message: 'Client manquant' });
      if (!adresse) return erreurs.push({ ligne, message: 'Adresse manquante' });
      if (adresse.length > 300)
        return erreurs.push({ ligne, message: 'Adresse trop longue (300 caractères au plus)' });
      let clientId = parEmail.get(norm(clientTxt));
      if (!clientId) {
        const ids = parNom.get(norm(clientTxt)) ?? [];
        if (ids.length > 1)
          return erreurs.push({
            ligne,
            message: `Plusieurs clients s’appellent « ${clientTxt} » : utilisez son email`,
          });
        clientId = ids[0];
      }
      if (!clientId)
        return erreurs.push({ ligne, message: `Client introuvable : « ${clientTxt} »` });
      const chefTxt = col(r, 'chef', 'chefchantier', 'chefdechantier', 'emailchef');
      const chefChantierId = chefTxt ? chefParEmail.get(norm(chefTxt)) : undefined;
      if (chefTxt && !chefChantierId)
        return erreurs.push({ ligne, message: `Chef de chantier introuvable : « ${chefTxt} »` });
      const debutTxt = col(r, 'debut', 'datedebut');
      const finTxt = col(r, 'fin', 'datefin');
      const dateDebut = dateFr(debutTxt);
      const dateFin = dateFr(finTxt);
      if (debutTxt && !dateDebut)
        return erreurs.push({ ligne, message: `Date de début illisible : « ${debutTxt} »` });
      if (finTxt && !dateFin)
        return erreurs.push({ ligne, message: `Date de fin illisible : « ${finTxt} »` });
      if (dateDebut && dateFin && dateFin < dateDebut)
        return erreurs.push({ ligne, message: 'La fin est avant le début' });
      const k = `${clientId}|${norm(adresse)}`;
      if (deja.has(k)) {
        ignores++;
        return;
      }
      deja.add(k);
      aCreer.push({
        companyId: user.companyId,
        clientId,
        adresse,
        reference: '',
        chefChantierId: chefChantierId ?? null,
        description: col(r, 'description', 'objet', 'travaux') ?? null,
        notes: col(r, 'notes', 'commentaire', 'remarques') ?? null,
        dateDebut: dateDebut ?? null,
        dateFin: dateFin ?? null,
      });
    });
    if (!simulation && aCreer.length)
      await this.prisma.$transaction(
        async (tx) => {
          for (const data of aCreer)
            await tx.chantier.create({
              data: {
                ...data,
                reference: await this.references.next(ReferencePrefix.CHANTIER, user.companyId, tx),
              },
            });
        },
        { timeout: 60_000 },
      );
    return { lignes: rows.length, crees: aCreer.length, ignores, erreurs, simulation };
  }

  async create(user: AuthUser, dto: CreateChantierDto) {
    assertDateRange(dto.dateDebut, dto.dateFin);
    const client = await this.prisma.client.count({
      where: { id: dto.clientId, companyId: user.companyId },
    });
    if (!client)
      throw new BusinessException('CLIENT_INTROUVABLE', `Client #${dto.clientId} introuvable.`);
    await this.assertChef(user.companyId, dto.chefChantierId);

    const created = await this.prisma.$transaction(async (tx) =>
      tx.chantier.create({
        data: {
          ...toDates(dto, DATES),
          companyId: user.companyId,
          reference: await this.references.next(ReferencePrefix.CHANTIER, user.companyId, tx),
        },
      }),
    );
    return this.findOne(user, created.id);
  }

  /**
   * P0.2 — job site from a signed quote, inside the signing transaction. Idempotent:
   * a quote already linked to a job site creates nothing.
   */
  async createFromDevis(tx: DbClient, devis: DevisForChantier): Promise<number> {
    if (devis.chantierId) return devis.chantierId;

    const lignes = await tx.ligneDevis.findMany({
      where: { devisId: devis.id },
      orderBy: { ordre: 'asc' },
      select: { description: true, quantite: true, unite: true },
    });
    const chantier = await tx.chantier.create({
      data: {
        companyId: devis.companyId,
        clientId: devis.clientId,
        reference: await this.references.next(ReferencePrefix.CHANTIER, devis.companyId, tx),
        adresse: devis.client.adresseChantier ?? devis.client.adresseClient ?? 'Adresse à préciser',
        statut: 'PLANIFIE',
        description: [
          `Travaux du devis ${devis.reference} :`,
          ...lignes.map(
            (l) => `- ${l.description ?? 'Prestation'} (${l.quantite.toString()} ${l.unite})`,
          ),
        ].join('\n'),
      },
    });
    await tx.devis.update({ where: { id: devis.id }, data: { chantierId: chantier.id } });
    return chantier.id;
  }

  async update(user: AuthUser, id: number, dto: UpdateChantierDto) {
    const chantier = await this.assertWritable(user, id);
    if (dto.chefChantierId !== undefined && user.role === Role.CHEF_CHANTIER) {
      throw new BusinessException(
        'CHEF_NON_MODIFIABLE',
        'Seul le bureau peut changer le chef de chantier.',
      );
    }
    if (dto.modeInstallation !== undefined && user.role === Role.CHEF_CHANTIER) {
      throw new BusinessException(
        'MODE_NON_MODIFIABLE',
        'Seul le bureau peut changer le mode d’installation du chantier.',
      );
    }
    assertDateRange(dto.dateDebut ?? chantier.dateDebut, dto.dateFin ?? chantier.dateFin);
    await this.assertChef(user.companyId, dto.chefChantierId);
    await this.prisma.chantier.update({ where: { id }, data: toDates(dto, DATES) });
    return this.findOne(user, id);
  }

  /** demarrer / suspendre / reprendre / terminer / cloturer / annuler */
  async transition(user: AuthUser, id: number, to: ChantierStatut) {
    const chantier = await this.assertAccess(user, id);
    ChantierMachine.assert(chantier.statut, to);

    const dates: Prisma.ChantierUpdateManyMutationInput = {};
    if (to === 'EN_COURS' && !chantier.dateDebut) dates.dateDebut = new Date();
    if (to === 'TERMINE') dates.dateFin = new Date();

    const { count } = await this.prisma.chantier.updateMany({
      where: { id, statut: chantier.statut },
      data: { ...dates, statut: to },
    });
    if (!count)
      throw new BusinessException(
        'CHANTIER_MODIFIE',
        'Le chantier vient de changer de statut. Rechargez.',
      );
    return this.findOne(user, id);
  }

  /** Which sous-traitant ACCOUNTS see this job site in their portal (full list replace). */
  async setAccesSousTraitants(user: AuthUser, id: number, dto: AccesSousTraitantsDto) {
    await this.assertWritable(user, id);
    const valid = await this.prisma.user.count({
      where: {
        id: { in: dto.userIds },
        companyId: user.companyId,
        role: Role.SOUS_TRAITANT,
        actif: true,
      },
    });
    if (valid !== dto.userIds.length) {
      throw new BusinessException(
        'COMPTE_INVALIDE',
        'Seuls des comptes sous-traitants actifs peuvent être autorisés.',
      );
    }
    await this.prisma.$transaction([
      this.prisma.chantierSousTraitant.deleteMany({ where: { chantierId: id } }),
      this.prisma.chantierSousTraitant.createMany({
        data: dto.userIds.map((userId) => ({ chantierId: id, userId })),
      }),
    ]);
    return this.findOne(user, id);
  }

  async savePlan2d(user: AuthUser, id: number, plan: Record<string, unknown>) {
    await this.assertWritable(user, id);
    await this.prisma.chantier.update({
      where: { id },
      data: { plan2d: plan as Prisma.InputJsonValue },
    });
    return { saved: true };
  }

  async removePlan2d(user: AuthUser, id: number) {
    await this.assertWritable(user, id);
    await this.prisma.chantier.update({ where: { id }, data: { plan2d: Prisma.JsonNull } });
  }

  /** A document is either an external link or an uploaded file (Step 11). */
  async addDocument(user: AuthUser, id: number, dto: CreateDocumentDto) {
    await this.assertWritable(user, id);
    if (!dto.url === !dto.fichierId) {
      throw new BusinessException(
        'DOCUMENT_SOURCE',
        'Indiquez soit un lien, soit un fichier déposé.',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      if (dto.fichierId) {
        const fichier = await this.fichiers.assertAttachable(user, dto.fichierId, tx);
        if (fichier.chantierId && fichier.chantierId !== id) {
          throw new BusinessException(
            'FICHIER_AUTRE_CHANTIER',
            'Ce fichier appartient à un autre chantier.',
          );
        }
        // The file becomes readable by the people of this job site
        await tx.fichier.update({ where: { id: fichier.id }, data: { chantierId: id } });
      }
      return tx.documentChantier.create({
        data: {
          chantierId: id,
          nom: dto.nom,
          type: dto.type,
          url: dto.url ?? null,
          fichierId: dto.fichierId ?? null,
        },
      });
    });
  }

  /** Removing an uploaded document also deletes its file. */
  async removeDocument(user: AuthUser, id: number, documentId: number) {
    await this.assertWritable(user, id);
    const document = await this.prisma.documentChantier.findFirst({
      where: { id: documentId, chantierId: id },
    });
    if (!document) throw new NotFoundException(`Document #${documentId} introuvable`);
    await this.prisma.documentChantier.delete({ where: { id: documentId } });
    if (document.fichierId) await this.fichiers.remove(document.fichierId);
  }

  /**
   * Hard delete only for a job site created by mistake (no quote, no task done).
   * v2: the old delete silently detached the signed quotes from their job site.
   */
  async remove(user: AuthUser, id: number): Promise<void> {
    await this.assertAccess(user, id);
    const linked = await this.prisma.devis.count({ where: { chantierId: id } });
    if (linked) {
      throw new BusinessException(
        'CHANTIER_LIE_A_UN_DEVIS',
        'Ce chantier provient d’un devis : annulez-le au lieu de le supprimer.',
      );
    }
    // Checked first: the files below are removed before the job site itself
    if (await this.prisma.contratSousTraitant.count({ where: { chantierId: id } })) {
      throw new BusinessException(
        'CHANTIER_AVEC_CONTRATS',
        'Ce chantier a des contrats de sous-traitance : supprimez-les ou annulez le chantier.',
      );
    }
    // Before / after photos and report photos go with the job site (the database would drop their
    // rows but leave the bytes in storage); after-sales photos stay with their ticket
    await this.supprimerFichiers({
      OR: [{ photoAvancement: { chantierId: id } }, { rapport: { chantierId: id } }],
    });
    await this.prisma.chantier.delete({ where: { id } });
  }

  /** Removes files (row + bytes) — used when a task or a job site is deleted (26/10). */
  async supprimerFichiers(where: Prisma.FichierWhereInput): Promise<void> {
    const fichiers = await this.prisma.fichier.findMany({ where, select: { id: true } });
    for (const f of fichiers) await this.fichiers.remove(f.id);
  }

  // ── helpers ─────────────────────────────────────────────────────────────

  /** Chef de chantier: his job sites. Sous-traitant: job sites opened to his account. */
  /**
   * Always throws. A chef de chantier opening a job site of his company that is not assigned to
   * him gets a clear 403 instead of "introuvable"; everyone else gets the usual 404.
   */
  private async notVisible(user: AuthUser, id: number, db: DbClient = this.prisma): Promise<never> {
    if (
      user.role === Role.CHEF_CHANTIER &&
      (await db.chantier.count({ where: { id, companyId: user.companyId } }))
    ) {
      throw new ForbiddenException(
        'Ce chantier ne vous est pas affecté — demandez à l’administrateur de vous l’attribuer.',
      );
    }
    throw new NotFoundException(`Chantier #${id} introuvable`);
  }

  private scope(user: AuthUser): Prisma.ChantierWhereInput {
    switch (user.role) {
      case Role.CHEF_CHANTIER:
        return { companyId: user.companyId, chefChantierId: user.id };
      case Role.SOUS_TRAITANT:
        return { companyId: user.companyId, sousTraitantsVisibles: { some: { userId: user.id } } };
      default:
        return { companyId: user.companyId };
    }
  }

  private async assertChef(companyId: number, chefId: number | null | undefined): Promise<void> {
    if (!chefId) return;
    const ok = await this.prisma.user.count({
      where: { id: chefId, companyId, role: Role.CHEF_CHANTIER, actif: true },
    });
    if (!ok)
      throw new BusinessException(
        'CHEF_INVALIDE',
        'Le chef de chantier doit être un compte CHEF_CHANTIER actif.',
      );
  }
}
