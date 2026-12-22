import { Injectable, NotFoundException } from '@nestjs/common';
import { type AuthUser, BusinessException } from '../../../common';
import { col, lireCsv, nombre, oui } from '../../../common/csv';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface LogementInput {
  batiment?: string;
  etage?: string | null;
  numero: string;
  type?: string | null;
  surface?: number | null;
  partieCommune?: boolean;
  clientId?: number | null;
  notes?: string | null;
}

const INCLUDE = {
  client: { select: { id: true, nom: true, prenom: true } },
  _count: { select: { savTickets: true, reserves: true, equipements: true } },
} satisfies Prisma.LogementInclude;

/** Lines read from a CSV, at most. */
export const MAX_LIGNES_IMPORT = 2000;

/**
 * CDC SAV 4.3: the housing units / lots / common areas of a job site (collective housing),
 * entered one by one or imported from a CSV.
 */
@Injectable()
export class LogementsService {
  constructor(private readonly prisma: PrismaService) {}

  private async chantier(user: AuthUser, chantierId: number) {
    const c = await this.prisma.chantier.findFirst({
      where: { id: chantierId, companyId: user.companyId },
      select: { id: true, clientId: true },
    });
    if (!c) throw new NotFoundException(`Chantier #${chantierId} introuvable`);
    return c;
  }

  async list(user: AuthUser, chantierId: number) {
    await this.chantier(user, chantierId);
    return this.prisma.logement.findMany({
      where: { chantierId },
      include: INCLUDE,
      orderBy: [{ partieCommune: 'asc' }, { batiment: 'asc' }, { numero: 'asc' }],
    });
  }

  /** Light list for the selects (ticket form, reservations, équipements). */
  async options(user: AuthUser, chantierId: number) {
    await this.chantier(user, chantierId);
    return this.prisma.logement.findMany({
      where: { chantierId },
      select: { id: true, batiment: true, etage: true, numero: true, partieCommune: true },
      orderBy: [{ batiment: 'asc' }, { numero: 'asc' }],
    });
  }

  private async assertClient(user: AuthUser, clientId?: number | null) {
    if (!clientId) return;
    const n = await this.prisma.client.count({
      where: { id: clientId, companyId: user.companyId },
    });
    if (!n) throw new BusinessException('LIEN_INVALIDE', 'Client introuvable.');
  }

  private data(dto: Partial<LogementInput>) {
    return {
      batiment: dto.batiment?.trim(),
      etage: dto.etage === undefined ? undefined : dto.etage?.trim() || null,
      numero: dto.numero?.trim(),
      type: dto.type === undefined ? undefined : dto.type?.trim() || null,
      surface: dto.surface === undefined ? undefined : dto.surface,
      partieCommune: dto.partieCommune,
      clientId: dto.clientId,
      notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
    };
  }

  private doublon(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
      throw new BusinessException(
        'LOGEMENT_EXISTE',
        'Ce bâtiment / numéro existe déjà sur ce chantier.',
      );
    throw e;
  }

  async create(user: AuthUser, chantierId: number, dto: LogementInput) {
    await this.chantier(user, chantierId);
    await this.assertClient(user, dto.clientId);
    return this.prisma.logement
      .create({
        data: {
          ...this.data(dto),
          numero: dto.numero.trim(),
          companyId: user.companyId,
          chantierId,
        },
        include: INCLUDE,
      })
      .catch((e) => this.doublon(e));
  }

  private async get(user: AuthUser, id: number) {
    const l = await this.prisma.logement.findFirst({ where: { id, companyId: user.companyId } });
    if (!l) throw new NotFoundException(`Logement #${id} introuvable`);
    return l;
  }

  async update(user: AuthUser, id: number, dto: Partial<LogementInput>) {
    await this.get(user, id);
    await this.assertClient(user, dto.clientId);
    return this.prisma.logement
      .update({ where: { id }, data: this.data(dto), include: INCLUDE })
      .catch((e) => this.doublon(e));
  }

  async remove(user: AuthUser, id: number) {
    await this.get(user, id);
    const lies = await this.prisma.savTicket.count({ where: { logementId: id } });
    if (lies)
      throw new BusinessException(
        'LOGEMENT_UTILISE',
        `${lies} ticket(s) SAV sont rattachés à ce logement : il ne peut pas être supprimé.`,
      );
    await this.prisma.logement.delete({ where: { id } });
  }

  /**
   * CSV import. Columns (any order, accents / case ignored): batiment, etage, numero (or lot),
   * type, surface, partie commune (oui/non), notes. A line whose bâtiment + numéro already exists
   * is updated (no duplicate); a line without numéro is rejected with its line number.
   * `simulation`: nothing is written, the report says what would happen.
   */
  async importer(user: AuthUser, chantierId: number, csv: string, simulation = false) {
    await this.chantier(user, chantierId);
    const rows = lireCsv(csv);
    if (!rows.length)
      throw new BusinessException(
        'CSV_VIDE',
        'Le fichier ne contient aucune ligne (en-tête + données attendus).',
      );
    if (rows.length > MAX_LIGNES_IMPORT)
      throw new BusinessException('CSV_TROP_LONG', `${MAX_LIGNES_IMPORT} lignes au maximum.`);
    const existants = await this.prisma.logement.findMany({
      where: { chantierId },
      select: { id: true, batiment: true, numero: true },
    });
    const cle = (b: string, n: string) => `${b.toLowerCase()}|${n.toLowerCase()}`;
    const index = new Map(existants.map((e) => [cle(e.batiment, e.numero), e.id]));
    const vus = new Set<string>();
    const erreurs: { ligne: number; message: string }[] = [];
    let crees = 0;
    let majs = 0;
    const ops: Prisma.PrismaPromise<unknown>[] = [];
    rows.forEach((r, i) => {
      const ligne = i + 2; // header = line 1
      const numero = col(r, 'numero', 'lot', 'numerolot', 'nlot', 'appartement', 'logement');
      if (!numero) return erreurs.push({ ligne, message: 'Numéro / lot manquant' });
      const batiment = col(r, 'batiment', 'bat', 'bloc', 'immeuble') ?? '';
      const k = cle(batiment, numero);
      if (vus.has(k))
        return erreurs.push({
          ligne,
          message: `Doublon dans le fichier (${batiment ? `${batiment} ` : ''}${numero})`,
        });
      vus.add(k);
      const surfaceTxt = col(r, 'surface', 'm2', 'surfacem2');
      const surface = nombre(surfaceTxt);
      if (surfaceTxt && surface === undefined)
        return erreurs.push({ ligne, message: `Surface illisible : « ${surfaceTxt} »` });
      const data = {
        batiment,
        numero,
        etage: col(r, 'etage', 'niveau') ?? null,
        type: col(r, 'type', 'typologie') ?? null,
        surface: surface ?? null,
        partieCommune: oui(col(r, 'partiecommune', 'commun', 'partiescommunes')),
        notes: col(r, 'notes', 'commentaire', 'remarques') ?? null,
      };
      const id = index.get(k);
      if (id) {
        majs++;
        if (!simulation) ops.push(this.prisma.logement.update({ where: { id }, data }));
      } else {
        crees++;
        if (!simulation)
          ops.push(
            this.prisma.logement.create({
              data: { ...data, companyId: user.companyId, chantierId },
            }),
          );
      }
    });
    if (!simulation && ops.length) await this.prisma.$transaction(ops);
    return { lignes: rows.length, crees, misAJour: majs, erreurs, simulation };
  }
}
