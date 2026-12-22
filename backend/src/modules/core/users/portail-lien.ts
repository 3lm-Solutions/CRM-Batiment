import { Role } from '../../../generated/prisma/client';

/**
 * A FOURNISSEUR or SOUS_TRAITANT account is only useful linked to its supplier / subcontractor
 * record: without it, its portal is empty (« compte non rattaché »). The link is therefore chosen
 * when the account is created, or when an account is given one of these roles.
 */
export type LienPortail =
  { type: 'fournisseur'; id: number } | { type: 'sousTraitant'; id: number } | null;

export interface ErreurLien {
  code: string;
  message: string;
}

/** Checks which link the role needs. Pure: tested without database. */
export function lienPortailDemande(
  role: Role,
  ids: { fournisseurId?: number | null; sousTraitantId?: number | null },
): { lien: LienPortail; erreur?: undefined } | { lien?: undefined; erreur: ErreurLien } {
  const { fournisseurId, sousTraitantId } = ids;
  if (role === Role.FOURNISSEUR) {
    if (sousTraitantId)
      return {
        erreur: {
          code: 'LIEN_PORTAIL_INVALIDE',
          message: 'Un compte fournisseur se lie à un fournisseur, pas à un sous-traitant.',
        },
      };
    if (!fournisseurId)
      return {
        erreur: {
          code: 'FOURNISSEUR_REQUIS',
          message:
            'Choisissez le fournisseur de ce compte : sans lui, le compte n’ouvre aucun portail.',
        },
      };
    return { lien: { type: 'fournisseur', id: fournisseurId } };
  }
  if (role === Role.SOUS_TRAITANT) {
    if (fournisseurId)
      return {
        erreur: {
          code: 'LIEN_PORTAIL_INVALIDE',
          message: 'Un compte sous-traitant se lie à un sous-traitant, pas à un fournisseur.',
        },
      };
    if (!sousTraitantId)
      return {
        erreur: {
          code: 'SOUS_TRAITANT_REQUIS',
          message:
            'Choisissez le sous-traitant de ce compte : sans lui, le compte n’ouvre aucun portail.',
        },
      };
    return { lien: { type: 'sousTraitant', id: sousTraitantId } };
  }
  if (fournisseurId || sousTraitantId)
    return {
      erreur: {
        code: 'LIEN_PORTAIL_INVALIDE',
        message: 'Seuls les comptes fournisseur et sous-traitant se lient à une fiche.',
      },
    };
  return { lien: null };
}
