import type { LeadSource } from './api';

/** One establishment of the State directory (GET /clients/recherche-entreprise). */
export interface EtablissementTrouve {
  raisonSociale: string;
  siret: string;
  adresse: string | null;
  tvaIntracom: string;
  actif: boolean;
  siege: boolean;
}

/** One of our clients with this SIRET (same establishment) or this SIREN / VAT number (same company). */
export interface ClientTrouve {
  id: number;
  nom: string;
  prenom: string | null;
  siret: string | null;
  tvaIntracom: string | null;
  adresseClient: string | null;
  source: LeadSource;
  correspondance: 'ETABLISSEMENT' | 'ENTREPRISE';
}

export interface RechercheEntreprise {
  numero: { siren: string; siret: string | null; tva: string };
  annuaire: 'OK' | 'INDISPONIBLE';
  clients: ClientTrouve[];
  etablissements: EtablissementTrouve[];
}

const propre = (texte: string) => texte.replace(/[\s.-]+/g, '').toUpperCase();

/** Worth asking the API: 9 or 14 digits (SIREN / SIRET) or a complete French VAT number. */
export function numeroCherchable(texte: string): boolean {
  const p = propre(texte);
  return /^\d{9}$/.test(p) || /^\d{14}$/.test(p) || /^FR\d{11}$/.test(p);
}

/**
 * Fields set by a click on an establishment: SIRET and VAT number always (they name the choice);
 * company name and address only when empty, unless « Remplacer ». The origin is never touched.
 */
export function remplissage(
  actuels: { nom: string; adresseClient: string },
  e: EtablissementTrouve,
  remplacer: boolean,
): { nom?: string; adresseClient?: string; siret: string; tvaIntracom: string } {
  return {
    siret: e.siret,
    tvaIntracom: e.tvaIntracom,
    ...((remplacer || !actuels.nom.trim()) && { nom: e.raisonSociale }),
    ...(e.adresse && (remplacer || !actuels.adresseClient.trim()) && { adresseClient: e.adresse }),
  };
}

/** Typed values that differ from the directory: « Remplacer » is offered. */
export const differe = (actuels: { nom: string; adresseClient: string }, e: EtablissementTrouve) =>
  (!!actuels.nom.trim() && actuels.nom.trim() !== e.raisonSociale) ||
  (!!actuels.adresseClient.trim() && !!e.adresse && actuels.adresseClient.trim() !== e.adresse);
