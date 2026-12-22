/**
 * CDC SAV 4.6: assignment suggestion. Pure rules, unit-tested.
 *  - hard rules (never broken): the required skill and clearances, no absence, no overlapping visit;
 *  - then a score: same area (département of the job site), lighter load that week.
 * It is a recommendation: the planner validates it, and can pick someone else (with a reason).
 */

/** Skills offered in the forms (free values stay possible). */
export const COMPETENCES = [
  'Plomberie',
  'Électricité',
  'Chauffage',
  'Climatisation',
  'Étanchéité',
  'Menuiserie',
  'Carrelage',
  'Peinture / finitions',
  'Maçonnerie',
  'Serrurerie',
  'Ascenseurs',
] as const;

/** Département of a French address: the 2 first digits of its postcode (97x/98x overseas: 3). */
export function departement(adresse: string | null | undefined): string | null {
  const cp = adresse?.match(/\b(\d{5})\b/)?.[1];
  if (!cp) return null;
  return cp.startsWith('97') || cp.startsWith('98') ? cp.slice(0, 3) : cp.slice(0, 2);
}

export interface Candidat {
  id: number;
  nom: string;
  competences: string[];
  habilitations: string[];
  zones: string[];
  /** Overlapping absences / visits for the requested slot */
  absent: boolean;
  occupe: boolean;
  /** Visits already planned that week */
  charge: number;
}

export interface Suggestion {
  id: number;
  nom: string;
  eligible: boolean;
  score: number;
  raisons: string[];
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();
const possede = (liste: string[], v: string) => liste.some((x) => norm(x) === norm(v));

export function suggerer(
  candidats: Candidat[],
  besoin: { competence?: string | null; habilitations?: string[]; departement?: string | null },
  chargeMaxSemaine = 15,
): Suggestion[] {
  return candidats
    .map((c) => {
      const raisons: string[] = [];
      let eligible = true;
      if (besoin.competence && !possede(c.competences, besoin.competence)) {
        eligible = false;
        raisons.push(`n’a pas la compétence « ${besoin.competence} »`);
      }
      const manquantes = (besoin.habilitations ?? []).filter((h) => !possede(c.habilitations, h));
      if (manquantes.length) {
        eligible = false;
        raisons.push(`habilitation manquante : ${manquantes.join(', ')}`);
      }
      if (c.absent) {
        eligible = false;
        raisons.push('absent sur ce créneau');
      }
      if (c.occupe) {
        eligible = false;
        raisons.push('déjà une intervention sur ce créneau');
      }
      let score = 0;
      if (besoin.competence && eligible) raisons.push(`compétence ${besoin.competence}`);
      if (besoin.departement && c.zones.includes(besoin.departement)) {
        score += 50;
        raisons.push(`intervient dans le ${besoin.departement}`);
      } else if (besoin.departement && c.zones.length) {
        raisons.push('hors de sa zone');
      }
      // Lighter week first (0 visit = +40, saturated = 0)
      score += Math.max(0, Math.round(40 * (1 - c.charge / chargeMaxSemaine)));
      raisons.push(`${c.charge} intervention(s) cette semaine`);
      if (c.charge >= chargeMaxSemaine) raisons.push('planning surchargé');
      return { id: c.id, nom: c.nom, eligible, score: eligible ? score : -1, raisons };
    })
    .sort(
      (a, b) =>
        Number(b.eligible) - Number(a.eligible) || b.score - a.score || a.nom.localeCompare(b.nom),
    );
}

/** Monday 00:00 of the week of `d` (local time). */
export function debutSemaine(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
