import type { SavTicketPriorite, SavTicketStatut } from '../../../generated/prisma/client';

/**
 * Due dates and delays of after-sales tickets. Pure rules, unit-tested.
 * Default time to resolve, by priority (from the ticket's creation).
 */
export const DELAI_SAV_JOURS: Record<SavTicketPriorite, number> = {
  URGENTE: 1,
  HAUTE: 3,
  NORMALE: 7,
  BASSE: 15,
};

/** Statuses where the clock has stopped: the ticket can no longer be late. */
export const SAV_TERMINE: SavTicketStatut[] = ['RESOLU', 'CLOTURE', 'REJETE'];

const JOUR = 86_400_000;

export function echeanceParDefaut(priorite: SavTicketPriorite, depuis: Date): Date {
  return new Date(depuis.getTime() + DELAI_SAV_JOURS[priorite] * JOUR);
}

/** Whole days late (0 = not late, or not applicable). A ticket 1 hour late counts as 1 day. */
export function joursDeRetard(
  t: { statut: SavTicketStatut; dateEcheance: Date | null; dateResolution?: Date | null },
  now: Date = new Date(),
): number {
  if (!t.dateEcheance) return 0;
  // Finished: late if it was resolved after the due date
  const fin = SAV_TERMINE.includes(t.statut) ? t.dateResolution : now;
  if (!fin) return 0;
  const ms = fin.getTime() - t.dateEcheance.getTime();
  return ms > 0 ? Math.ceil(ms / JOUR) : 0;
}
