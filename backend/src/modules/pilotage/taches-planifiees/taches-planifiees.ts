import { timingSafeEqual } from 'node:crypto';

/**
 * Vercel (Hobby) does not keep the API running: the @Cron jobs never fire there. Vercel Cron
 * calls GET /api/v1/taches-planifiees/quotidiennes once a day instead, with the header
 * « Authorization: Bearer <CRON_SECRET> ». Pure helpers (tested without Nest).
 */

/** True only for the exact secret (constant-time compare); no secret set = always refused. */
export function secretValide(entete: string | undefined, secret: string | undefined): boolean {
  if (!secret || !entete) return false;
  const attendu = Buffer.from(`Bearer ${secret}`);
  const recu = Buffer.from(entete);
  return recu.length === attendu.length && timingSafeEqual(recu, attendu);
}

export type ResultatTache = {
  tache: string;
  ok: boolean;
  ms: number;
  detail?: unknown;
  erreur?: string;
};

/**
 * Runs the jobs one after the other: one that fails is noted and the others still run
 * (an expired insurance check must not stop the SAV reminders).
 */
export async function executerTaches(
  taches: { nom: string; lancer: () => Promise<unknown> }[],
  horloge: () => number = Date.now,
): Promise<ResultatTache[]> {
  const resultats: ResultatTache[] = [];
  for (const t of taches) {
    const debut = horloge();
    try {
      const detail = await t.lancer();
      resultats.push({
        tache: t.nom,
        ok: true,
        ms: horloge() - debut,
        ...(detail !== undefined && { detail }),
      });
    } catch (e) {
      resultats.push({
        tache: t.nom,
        ok: false,
        ms: horloge() - debut,
        erreur: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return resultats;
}
