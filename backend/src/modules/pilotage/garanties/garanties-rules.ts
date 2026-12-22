import type { GarantieType } from '../../../generated/prisma/client';
import { ajouterMois } from '../sav/sav-rules';

/**
 * CDC SAV 4.4: warranties and their state. Pure rules, unit-tested.
 * Legal French building warranties run from the handover (end of the works):
 * parfait achèvement 1 year, biennale (bon fonctionnement) 2 years, décennale 10 years.
 */
export const DUREES_LEGALES: { type: GarantieType; mois: number; libelle: string }[] = [
  { type: 'PARFAIT_ACHEVEMENT', mois: 12, libelle: 'Garantie de parfait achèvement' },
  { type: 'BIENNALE', mois: 24, libelle: 'Garantie biennale (bon fonctionnement des équipements)' },
  { type: 'DECENNALE', mois: 120, libelle: 'Garantie décennale (solidité de l’ouvrage)' },
];

/** Days before the end at which a warranty is "expiring soon" (and the alert is sent). */
export const ALERTE_GARANTIE_JOURS = 30;

export type EtatGarantie = 'A_VENIR' | 'ACTIVE' | 'BIENTOT' | 'EXPIREE';

export function etatGarantie(
  g: { dateDebut: Date; dateFin: Date },
  now = new Date(),
  seuilJours = ALERTE_GARANTIE_JOURS,
): EtatGarantie {
  if (now < g.dateDebut) return 'A_VENIR';
  if (now > g.dateFin) return 'EXPIREE';
  const seuil = new Date(now.getTime() + seuilJours * 86_400_000);
  return g.dateFin <= seuil ? 'BIENTOT' : 'ACTIVE';
}

/** Does the warranty cover a claim made on `date`? */
export const couvre = (g: { dateDebut: Date; dateFin: Date }, date: Date) =>
  date >= g.dateDebut && date <= g.dateFin;

/** Legal warranties of a job site finished on `fin`, skipping the types it already has. */
export function garantiesLegales(fin: Date, existantes: GarantieType[] = []) {
  return DUREES_LEGALES.filter((d) => !existantes.includes(d.type)).map((d) => ({
    type: d.type,
    dateDebut: fin,
    dateFin: ajouterMois(fin, d.mois),
  }));
}

/** Prisma date filter of each state, for lists. */
export function filtreEtat(
  etat: EtatGarantie,
  now = new Date(),
  seuilJours = ALERTE_GARANTIE_JOURS,
) {
  const seuil = new Date(now.getTime() + seuilJours * 86_400_000);
  switch (etat) {
    case 'A_VENIR':
      return { dateDebut: { gt: now } };
    case 'EXPIREE':
      return { dateFin: { lt: now } };
    case 'BIENTOT':
      return { dateDebut: { lte: now }, dateFin: { gte: now, lte: seuil } };
    case 'ACTIVE':
      return { dateDebut: { lte: now }, dateFin: { gt: seuil } };
  }
}
