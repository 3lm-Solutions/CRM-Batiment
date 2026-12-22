import { Injectable, NotFoundException } from '@nestjs/common';
import { type AuthUser, BusinessException } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { debutSemaine, departement, suggerer } from './sav-affectation';
import { savScope } from './sav-scope';

/** Who can be sent on site (CDC 4.5 « techniciens »): the SAV team and the chefs de chantier. */
export const ROLES_TECHNICIENS: Role[] = [Role.AGENT_SAV, Role.RESPONSABLE_SAV, Role.CHEF_CHANTIER];
/** More visits than this in one day for one technician = overloaded day (CDC 4.5). */
export const SURCHARGE_JOUR = 5;

const PERSONNE = { id: true, nom: true, prenom: true } as const;

/**
 * CDC SAV 4.5 / 4.6: the technicians' calendar (day / week / month), their absences, skills and
 * areas, conflict and overload detection, and the assignment suggestion.
 */
@Injectable()
export class SavPlanningService {
  constructor(private readonly prisma: PrismaService) {}

  /** Visits and absences between two dates, with the overloaded days. */
  async planning(user: AuthUser, q: { debut: Date; fin: Date; technicienId?: number }) {
    if (q.fin <= q.debut) throw new BusinessException('PERIODE_INVALIDE', 'Période invalide.');
    if (q.fin.getTime() - q.debut.getTime() > 62 * 86_400_000)
      throw new BusinessException('PERIODE_TROP_LONGUE', 'Deux mois au maximum.');
    const chef = user.role === Role.CHEF_CHANTIER;
    const [interventions, absences, techniciens] = await Promise.all([
      this.prisma.savIntervention.findMany({
        where: {
          ticket: savScope(user),
          debut: { lt: q.fin },
          fin: { gt: q.debut },
          technicienId: q.technicienId,
          ...(chef &&
            !q.technicienId && {
              OR: [
                { technicienId: user.id },
                { ticket: { chantier: { chefChantierId: user.id } } },
              ],
            }),
        },
        orderBy: { debut: 'asc' },
        select: {
          id: true,
          debut: true,
          fin: true,
          statut: true,
          nbReports: true,
          consignes: true,
          technicien: { select: PERSONNE },
          ticket: {
            select: {
              id: true,
              reference: true,
              titre: true,
              priorite: true,
              statut: true,
              client: { select: { nom: true, prenom: true } },
              chantier: { select: { reference: true, adresse: true } },
              sousTraitant: { select: { nom: true } },
            },
          },
        },
      }),
      this.prisma.indisponibilite.findMany({
        where: {
          companyId: user.companyId,
          debut: { lt: q.fin },
          fin: { gt: q.debut },
          userId: q.technicienId,
        },
        orderBy: { debut: 'asc' },
        include: { user: { select: PERSONNE } },
      }),
      this.techniciens(user.companyId),
    ]);
    // Overloaded days: technician × day with too many visits
    const parJour = new Map<string, number>();
    for (const i of interventions) {
      if (!i.technicien || i.statut === 'ANNULEE') continue;
      const k = `${i.technicien.id}|${i.debut.toISOString().slice(0, 10)}`;
      parJour.set(k, (parJour.get(k) ?? 0) + 1);
    }
    const surcharges = [...parJour.entries()]
      .filter(([, n]) => n > SURCHARGE_JOUR)
      .map(([k, n]) => ({
        technicienId: Number(k.split('|')[0]),
        jour: k.split('|')[1],
        interventions: n,
      }));
    return { interventions, absences, techniciens, surcharges };
  }

  // ── team: skills, areas, clearances ─────────────────────────────────────

  private techniciens(companyId: number) {
    return this.prisma.user.findMany({
      where: { companyId, actif: true, role: { in: ROLES_TECHNICIENS } },
      select: {
        ...PERSONNE,
        role: true,
        telephone: true,
        competences: true,
        zones: true,
        habilitations: true,
      },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
  }

  async equipe(user: AuthUser) {
    const lundi = debutSemaine(new Date());
    const dimanche = new Date(lundi.getTime() + 7 * 86_400_000);
    const [techs, charges, absences] = await Promise.all([
      this.techniciens(user.companyId),
      this.prisma.savIntervention.groupBy({
        by: ['technicienId'],
        where: {
          ticket: { companyId: user.companyId },
          statut: { in: ['PLANIFIEE', 'EN_COURS'] },
          debut: { gte: lundi, lt: dimanche },
        },
        _count: { _all: true },
      }),
      this.prisma.indisponibilite.findMany({
        where: { companyId: user.companyId, fin: { gte: new Date() } },
        orderBy: { debut: 'asc' },
      }),
    ]);
    return techs.map((t) => ({
      ...t,
      chargeSemaine: charges.find((c) => c.technicienId === t.id)?._count._all ?? 0,
      absences: absences.filter((a) => a.userId === t.id),
    }));
  }

  async profil(
    user: AuthUser,
    userId: number,
    dto: { competences?: string[]; zones?: string[]; habilitations?: string[] },
  ) {
    const t = await this.prisma.user.findFirst({
      where: { id: userId, companyId: user.companyId, role: { in: ROLES_TECHNICIENS } },
    });
    if (!t) throw new NotFoundException(`Technicien #${userId} introuvable`);
    const clean = (l?: string[]) =>
      l ? [...new Set(l.map((x) => x.trim()).filter(Boolean))] : undefined;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        competences: clean(dto.competences),
        zones: clean(dto.zones),
        habilitations: clean(dto.habilitations),
      },
    });
    return (await this.equipe(user)).find((x) => x.id === userId);
  }

  async ajouterAbsence(
    user: AuthUser,
    dto: { userId: number; debut: Date; fin: Date; type?: string; motif?: string },
  ) {
    if (dto.fin <= dto.debut)
      throw new BusinessException('PERIODE_INVALIDE', 'La fin doit être après le début.');
    const t = await this.prisma.user.count({
      where: { id: dto.userId, companyId: user.companyId },
    });
    if (!t) throw new NotFoundException(`Technicien #${dto.userId} introuvable`);
    const a = await this.prisma.indisponibilite.create({
      data: {
        companyId: user.companyId,
        userId: dto.userId,
        debut: dto.debut,
        fin: dto.fin,
        type: dto.type ?? 'CONGE',
        motif: dto.motif ?? null,
      },
    });
    // Visits already planned during the absence: to move (the planner sees them in the answer)
    const aDeplacer = await this.prisma.savIntervention.findMany({
      where: {
        technicienId: dto.userId,
        statut: 'PLANIFIEE',
        debut: { lt: dto.fin },
        fin: { gt: dto.debut },
      },
      select: { id: true, debut: true, ticket: { select: { id: true, reference: true } } },
    });
    return { absence: a, aDeplacer };
  }

  async supprimerAbsence(user: AuthUser, id: number) {
    const { count } = await this.prisma.indisponibilite.deleteMany({
      where: { id, companyId: user.companyId },
    });
    if (!count) throw new NotFoundException(`Absence #${id} introuvable`);
  }

  // ── suggestion (CDC 4.6) ────────────────────────────────────────────────

  async suggestions(user: AuthUser, ticketId: number, debut: Date, fin: Date) {
    const t = await this.prisma.savTicket.findFirst({
      where: { AND: [savScope(user), { id: ticketId }] },
      select: {
        competenceRequise: true,
        chantier: { select: { adresse: true } },
        client: { select: { adresseChantier: true, adresseClient: true } },
      },
    });
    if (!t) throw new NotFoundException(`Ticket SAV #${ticketId} introuvable`);
    const lundi = debutSemaine(debut);
    const dimanche = new Date(lundi.getTime() + 7 * 86_400_000);
    const techs = await this.techniciens(user.companyId);
    const ids = techs.map((x) => x.id);
    const [absences, occupes, charges] = await Promise.all([
      this.prisma.indisponibilite.findMany({
        where: { userId: { in: ids }, debut: { lt: fin }, fin: { gt: debut } },
        select: { userId: true },
      }),
      this.prisma.savIntervention.findMany({
        where: {
          technicienId: { in: ids },
          statut: { in: ['PLANIFIEE', 'EN_COURS'] },
          debut: { lt: fin },
          fin: { gt: debut },
        },
        select: { technicienId: true },
      }),
      this.prisma.savIntervention.groupBy({
        by: ['technicienId'],
        where: {
          technicienId: { in: ids },
          statut: { in: ['PLANIFIEE', 'EN_COURS', 'REALISEE'] },
          debut: { gte: lundi, lt: dimanche },
        },
        _count: { _all: true },
      }),
    ]);
    const dep = departement(
      t.chantier?.adresse ?? t.client.adresseChantier ?? t.client.adresseClient,
    );
    return {
      competenceRequise: t.competenceRequise,
      departement: dep,
      suggestions: suggerer(
        techs.map((x) => ({
          id: x.id,
          nom: [x.prenom, x.nom].filter(Boolean).join(' '),
          competences: x.competences,
          habilitations: x.habilitations,
          zones: x.zones,
          absent: absences.some((a) => a.userId === x.id),
          occupe: occupes.some((o) => o.technicienId === x.id),
          charge: charges.find((c) => c.technicienId === x.id)?._count._all ?? 0,
        })),
        { competence: t.competenceRequise, departement: dep },
      ),
    };
  }

  /**
   * Hard rules when a visit is planned (CDC 11: « une intervention ne peut être confirmée que si
   * le technicien est disponible et possède les compétences requises »).
   */
  async assertDisponibleEtCompetent(
    technicienId: number,
    debut: Date,
    fin: Date,
    ticketId?: number,
  ) {
    const absence = await this.prisma.indisponibilite.findFirst({
      where: { userId: technicienId, debut: { lt: fin }, fin: { gt: debut } },
      select: { type: true, debut: true, fin: true },
    });
    if (absence)
      throw new BusinessException(
        'TECHNICIEN_ABSENT',
        `Ce technicien est indisponible du ${absence.debut.toLocaleDateString('fr-FR')} au ${absence.fin.toLocaleDateString('fr-FR')}.`,
      );
    if (!ticketId) return;
    const t = await this.prisma.savTicket.findUnique({
      where: { id: ticketId },
      select: { competenceRequise: true },
    });
    if (!t?.competenceRequise) return;
    const tech = await this.prisma.user.findUnique({
      where: { id: technicienId },
      select: { competences: true, role: true },
    });
    // A subcontractor's account is checked through his mission, not his skills list
    if (tech?.role === Role.SOUS_TRAITANT) return;
    const ok = tech?.competences.some(
      (c) => c.toLowerCase() === t.competenceRequise!.toLowerCase(),
    );
    if (!ok)
      throw new BusinessException(
        'COMPETENCE_MANQUANTE',
        `Ce technicien n’a pas la compétence requise (« ${t.competenceRequise} »). Choisissez-en un autre ou modifiez son profil.`,
      );
  }
}

export type PlanningResult = Awaited<ReturnType<SavPlanningService['planning']>>;
