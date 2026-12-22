/**
 * CDC SAV 15: preventive maintenance rules. Pure functions, unit-tested.
 */

export const ORDRE_OUVERT = [
  'A_VALIDER',
  'A_PLANIFIER',
  'PLANIFIE',
  'EN_COURS',
  'REPORTE',
] as const;

/** Same day, `mois` months later; the 31st falls back to the month's last day (31/01 + 1 → 28/02). */
export function ajouterMois(d: Date, mois: number): Date {
  const r = new Date(d.getTime());
  const jour = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + mois);
  const dernier = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(jour, dernier));
  return r;
}

/** The order of a plan is generated this many days before its due date. */
export function aGenerer(
  prochaineEcheance: Date,
  delaiPrevenanceJours: number,
  now: Date,
): boolean {
  return prochaineEcheance.getTime() - delaiPrevenanceJours * 86_400_000 <= now.getTime();
}

/** An open order is late once its due date + tolerance is past. */
export function enRetard(
  o: { statut: string; echeance: Date },
  toleranceJours: number,
  now: Date,
): boolean {
  return (
    (ORDRE_OUVERT as readonly string[]).includes(o.statut) &&
    o.echeance.getTime() + toleranceJours * 86_400_000 < now.getTime()
  );
}

export interface PointChecklist {
  libelle: string;
  fait: boolean;
  commentaire?: string | null;
}

/**
 * Closing an order (CDC 15.5): every point of the checklist ticked or commented (a point not done
 * must say why), and a report.
 */
export function verifierCloture(
  checklist: PointChecklist[],
  rapport: string | null | undefined,
): string | null {
  if (!rapport?.trim()) return 'Le rapport d’intervention est obligatoire.';
  const manquants = checklist.filter((p) => !p.fait && !p.commentaire?.trim());
  if (manquants.length)
    return `Points non faits sans commentaire : ${manquants.map((p) => p.libelle).join(', ')}.`;
  return null;
}

/** Next due date after an order is done / cancelled: from its own due date, never in the past twice. */
export function suivante(echeance: Date, periodiciteMois: number, now: Date): Date {
  let d = ajouterMois(echeance, periodiciteMois);
  // A plan left dormant for years: jump to the first due date after today (no catch-up orders)
  while (d.getTime() < now.getTime() - 86_400_000) d = ajouterMois(d, periodiciteMois);
  return d;
}
