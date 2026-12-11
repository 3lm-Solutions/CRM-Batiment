/**
 * Company lookup by SIRET or VAT number (professional client form, web and mobile).
 * Pure functions: reading what was typed and the answer of the State directory
 * (recherche-entreprises.api.gouv.fr).
 */

export type NumeroEntreprise = { siren: string; siret: string | null; tva: string };

export type EtablissementTrouve = {
  raisonSociale: string;
  siret: string;
  adresse: string | null;
  tvaIntracom: string;
  actif: boolean;
  siege: boolean;
};

/** French intra-EU VAT number: FR + key (12 + 3 × (SIREN mod 97)) mod 97 + SIREN. */
export function tvaDepuisSiren(siren: string): string {
  const cle = (12 + 3 * (Number(siren) % 97)) % 97;
  return `FR${String(cle).padStart(2, '0')}${siren}`;
}

/** SIREN (9 digits), SIRET (14) or French VAT number with its exact key; spaces, dots, dashes ignored. */
export function lireNumero(texte: string): NumeroEntreprise | null {
  const propre = (texte ?? '').replace(/[\s.-]+/g, '').toUpperCase();
  if (/^\d{9}$/.test(propre)) return { siren: propre, siret: null, tva: tvaDepuisSiren(propre) };
  if (/^\d{14}$/.test(propre)) {
    const siren = propre.slice(0, 9);
    return { siren, siret: propre, tva: tvaDepuisSiren(siren) };
  }
  const m = /^FR(\d{2})(\d{9})$/.exec(propre);
  if (m && tvaDepuisSiren(m[2]) === propre) return { siren: m[2], siret: null, tva: propre };
  return null;
}

type Etab = { siret?: unknown; adresse?: unknown; etat_administratif?: unknown };
type Resultat = {
  siren?: unknown;
  nom_complet?: unknown;
  nom_raison_sociale?: unknown;
  etat_administratif?: unknown;
  siege?: Etab;
  matching_etablissements?: Etab[];
};

const texte = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/**
 * Establishments of the company in the directory's answer: the typed SIRET first, then the head
 * office, then the open ones, then the closed ones. Anything unexpected gives an empty list.
 */
export function lireAnnuaire(json: unknown, n: NumeroEntreprise): EtablissementTrouve[] {
  const results = (json as { results?: unknown } | null)?.results;
  if (!Array.isArray(results)) return [];
  const r = (results as Resultat[]).find((x) => x && x.siren === n.siren);
  if (!r) return [];
  const raisonSociale = texte(r.nom_complet) ?? texte(r.nom_raison_sociale) ?? n.siren;
  const entrepriseFermee = r.etat_administratif === 'C';
  const siretSiege = texte(r.siege?.siret);
  const vus = new Map<string, EtablissementTrouve>();
  for (const e of [
    r.siege,
    ...(Array.isArray(r.matching_etablissements) ? r.matching_etablissements : []),
  ]) {
    const siret = texte(e?.siret);
    if (!siret || vus.has(siret)) continue;
    vus.set(siret, {
      raisonSociale,
      siret,
      adresse: texte(e?.adresse),
      tvaIntracom: n.tva,
      actif: !entrepriseFermee && e?.etat_administratif !== 'F',
      siege: siret === siretSiege,
    });
  }
  const rang = (e: EtablissementTrouve) =>
    e.siret === n.siret ? 0 : e.siege ? 1 : e.actif ? 2 : 3;
  return [...vus.values()].sort((a, b) => rang(a) - rang(b));
}
