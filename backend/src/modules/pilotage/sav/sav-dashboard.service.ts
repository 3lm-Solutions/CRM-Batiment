import { Injectable } from '@nestjs/common';
import { type AuthUser } from '../../../common';
import { SavTicketStatut } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { joursDeRetard, SAV_TERMINE } from './sav-delais';
import { savScope } from './sav-scope';

const JOUR = 86_400_000;
const SEMAINES = 12;

/** Monday 00:00 UTC of the week of `d`. */
export function debutSemaine(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
}

/** Tickets opened / resolved per week over the last `semaines` weeks (oldest first). */
export function serieHebdo(
  crees: Date[],
  resolus: Date[],
  now: Date,
  semaines = SEMAINES,
): { semaine: string; crees: number; resolus: number }[] {
  const lundi = debutSemaine(now);
  const weeks = Array.from({ length: semaines }, (_, i) => {
    const d = new Date(lundi.getTime() - (semaines - 1 - i) * 7 * JOUR);
    return { semaine: d.toISOString(), debut: d.getTime(), crees: 0, resolus: 0 };
  });
  const index = (d: Date) => {
    const k = Math.floor((debutSemaine(d).getTime() - weeks[0].debut) / (7 * JOUR));
    return k >= 0 && k < semaines ? k : -1;
  };
  for (const d of crees) if (index(d) >= 0) weeks[index(d)].crees++;
  for (const d of resolus) if (index(d) >= 0) weeks[index(d)].resolus++;
  return weeks.map(({ semaine, crees: c, resolus: r }) => ({ semaine, crees: c, resolus: r }));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** After-sales dashboard: volumes, delays, satisfaction and workload, over a period. */
@Injectable()
export class SavDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(user: AuthUser, jours = 90, now: Date = new Date()) {
    const scope = savScope(user);
    const depuis = new Date(now.getTime() - jours * JOUR);
    const debutSerie = new Date(debutSemaine(now).getTime() - (SEMAINES - 1) * 7 * JOUR);
    const ouverts = { ...scope, statut: { notIn: SAV_TERMINE } };

    const [
      openRows,
      creesPeriode,
      resolusPeriode,
      serieCrees,
      serieResolus,
      interventions,
      enquetes,
    ] = await Promise.all([
      this.prisma.savTicket.findMany({
        where: ouverts,
        select: {
          statut: true,
          priorite: true,
          dateEcheance: true,
          assignedTo: { select: { id: true, nom: true, prenom: true } },
          sousTraitant: { select: { id: true, nom: true } },
        },
      }),
      this.prisma.savTicket.groupBy({
        by: ['categorie'],
        where: { ...scope, createdAt: { gte: depuis } },
        _count: { _all: true },
      }),
      this.prisma.savTicket.findMany({
        where: {
          ...scope,
          statut: { in: ['RESOLU', 'CLOTURE'] },
          dateResolution: { gte: depuis },
        },
        select: {
          statut: true,
          createdAt: true,
          dateResolution: true,
          dateEcheance: true,
          sousTraitant: { select: { id: true, nom: true } },
        },
      }),
      this.prisma.savTicket.findMany({
        where: { ...scope, createdAt: { gte: debutSerie } },
        select: { createdAt: true },
      }),
      this.prisma.savTicket.findMany({
        where: {
          ...scope,
          statut: { in: ['RESOLU', 'CLOTURE'] },
          dateResolution: { gte: debutSerie },
        },
        select: { dateResolution: true },
      }),
      this.prisma.savIntervention.count({
        where: { ticket: scope, statut: 'REALISEE', fin: { gte: depuis } },
      }),
      this.prisma.savEnquete.aggregate({
        where: { ticket: scope, reponduAt: { gte: depuis } },
        _avg: { note: true },
        _count: { _all: true },
      }),
    ]);

    // Open tickets: by status, by priority, workload per assignee
    const parStatut = new Map<SavTicketStatut, number>();
    const parPriorite = new Map<string, number>();
    const charge = new Map<
      string,
      { id: number | null; nom: string; ouverts: number; enRetard: number }
    >();
    // Tickets handled by subcontractors (producers of the products)
    const parSousTraitant = new Map<
      number,
      { id: number; nom: string; ouverts: number; enRetard: number; resolus: number }
    >();
    const st = (s: { id: number; nom: string }) => {
      const c = parSousTraitant.get(s.id) ?? { ...s, ouverts: 0, enRetard: 0, resolus: 0 };
      parSousTraitant.set(s.id, c);
      return c;
    };
    let enRetard = 0;
    for (const t of openRows) {
      if (t.sousTraitant) {
        const c = st(t.sousTraitant);
        c.ouverts++;
        if (joursDeRetard(t, now) > 0) c.enRetard++;
      }
      parStatut.set(t.statut, (parStatut.get(t.statut) ?? 0) + 1);
      parPriorite.set(t.priorite, (parPriorite.get(t.priorite) ?? 0) + 1);
      const late = joursDeRetard(t, now) > 0;
      if (late) enRetard++;
      const key = t.assignedTo ? String(t.assignedTo.id) : 'none';
      const c = charge.get(key) ?? {
        id: t.assignedTo?.id ?? null,
        nom: t.assignedTo
          ? [t.assignedTo.prenom, t.assignedTo.nom].filter(Boolean).join(' ')
          : 'Non assigné',
        ouverts: 0,
        enRetard: 0,
      };
      c.ouverts++;
      if (late) c.enRetard++;
      charge.set(key, c);
    }

    for (const t of resolusPeriode) if (t.sousTraitant) st(t.sousTraitant).resolus++;

    const durees = resolusPeriode.map(
      (t) => (t.dateResolution!.getTime() - t.createdAt.getTime()) / JOUR,
    );
    const avecEcheance = resolusPeriode.filter((t) => t.dateEcheance);
    const dansLesDelais = avecEcheance.filter((t) => joursDeRetard(t, now) === 0).length;

    return {
      jours,
      kpis: {
        ouverts: openRows.length,
        aQualifier: parStatut.get('A_QUALIFIER') ?? 0,
        enRetard,
        crees: creesPeriode.reduce((a, c) => a + c._count._all, 0),
        resolus: resolusPeriode.length,
        delaiMoyenResolutionJours: durees.length
          ? round1(durees.reduce((a, b) => a + b, 0) / durees.length)
          : null,
        tauxDansLesDelais: avecEcheance.length
          ? Math.round((dansLesDelais / avecEcheance.length) * 100)
          : null,
        interventionsRealisees: interventions,
        satisfactionMoyenne: enquetes._avg.note === null ? null : round1(enquetes._avg.note),
        reponsesEnquete: enquetes._count._all,
      },
      parStatut: [...parStatut].map(([statut, nombre]) => ({ statut, nombre })),
      parPriorite: ['URGENTE', 'HAUTE', 'NORMALE', 'BASSE'].map((priorite) => ({
        priorite,
        nombre: parPriorite.get(priorite) ?? 0,
      })),
      parCategorie: creesPeriode
        .map((c) => ({ categorie: c.categorie, nombre: c._count._all }))
        .sort((a, b) => b.nombre - a.nombre),
      charge: [...charge.values()].sort((a, b) => b.ouverts - a.ouverts),
      parSousTraitant: [...parSousTraitant.values()].sort(
        (a, b) => b.ouverts - a.ouverts || b.resolus - a.resolus,
      ),
      serie: serieHebdo(
        serieCrees.map((t) => t.createdAt),
        serieResolus.map((t) => t.dateResolution!),
        now,
      ),
    };
  }
}
