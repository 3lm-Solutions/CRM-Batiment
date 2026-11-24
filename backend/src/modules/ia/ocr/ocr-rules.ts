import type { LlmJsonSchema, LlmMessage } from '../assistant/llm/llm.client';

/**
 * 24/11 (mobile partie 3) — reading a supplier invoice or a delivery note on a photo.
 * The AI only READS: nothing is saved here. The phone shows the values, the user corrects them,
 * then sends them to the existing routes (POST /depenses, POST /commandes-fournisseur/:id/receptions).
 */

/** Under this confidence a value is shown highlighted (« à vérifier »). */
export const SEUIL_CONFIANCE = 0.7;
/** HT + TVA may differ from TTC by rounding only (same tolerance as POST /depenses). */
export const TOLERANCE_MONTANTS = 0.05;
export const MAX_LIGNES_BL = 60;

export const CHAMPS_FACTURE = [
  'fournisseur',
  'numeroFacture',
  'dateFacture',
  'montantHT',
  'montantTVA',
  'montantTTC',
] as const;
export type ChampFacture = (typeof CHAMPS_FACTURE)[number];

export interface FactureLue {
  valeurs: {
    fournisseur: string | null;
    numeroFacture: string | null;
    dateFacture: string | null;
    montantHT: number | null;
    montantTVA: number | null;
    montantTTC: number | null;
  };
  /** Fields to check by hand (missing, low confidence, or amounts that do not add up) */
  champsDouteux: ChampFacture[];
  avertissement: string | null;
}

export interface LigneCommandeOcr {
  id: number;
  nom: string;
  unite: string;
  quantite: number;
}

export interface LigneBlLue {
  libelle: string;
  quantite: number | null;
  unite: string | null;
  /** Line of the order this article matches, null = not ordered (unknown article) */
  ligneId: number | null;
  confiance: number;
  douteux: boolean;
}

export interface BonLivraisonLu {
  numeroBL: string | null;
  fournisseur: string | null;
  lignes: LigneBlLue[];
  avertissement: string | null;
}

// ── JSON schemas (OpenAI strict mode: every field required, null allowed) ──

const nullable = (type: 'string' | 'number') => ({ type: [type, 'null'] });

export const FACTURE_SCHEMA: LlmJsonSchema = {
  name: 'facture_fournisseur',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['lisible', ...CHAMPS_FACTURE, 'confiance'],
    properties: {
      lisible: { type: 'boolean' },
      fournisseur: nullable('string'),
      numeroFacture: nullable('string'),
      dateFacture: { ...nullable('string'), description: 'AAAA-MM-JJ' },
      montantHT: nullable('number'),
      montantTVA: nullable('number'),
      montantTTC: nullable('number'),
      confiance: {
        type: 'object',
        additionalProperties: false,
        required: [...CHAMPS_FACTURE],
        properties: Object.fromEntries(CHAMPS_FACTURE.map((c) => [c, { type: 'number' }])),
      },
    },
  },
};

export const BL_SCHEMA: LlmJsonSchema = {
  name: 'bon_livraison',
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['lisible', 'numeroBL', 'fournisseur', 'lignes'],
    properties: {
      lisible: { type: 'boolean' },
      numeroBL: nullable('string'),
      fournisseur: nullable('string'),
      lignes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['libelle', 'quantite', 'unite', 'ligneId', 'confiance'],
          properties: {
            libelle: { type: 'string' },
            quantite: nullable('number'),
            unite: nullable('string'),
            ligneId: { type: ['integer', 'null'] },
            confiance: { type: 'number' },
          },
        },
      },
    },
  },
};

// ── prompts ───────────────────────────────────────────────────────────────

export function buildFactureMessages(image: string): LlmMessage[] {
  return [
    {
      role: 'system',
      content: [
        'Tu lis la photo d’une facture fournisseur d’une entreprise du bâtiment (France).',
        'Recopie exactement ce qui est imprimé : nom du fournisseur, numéro de facture, date, total HT, total TVA, total TTC.',
        'Dates au format AAAA-MM-JJ. Montants en nombre, point décimal, sans symbole ni espace (ex. 1234.5).',
        'N’invente rien : une valeur absente ou illisible vaut null avec une confiance 0.',
        'confiance : de 0 (illisible) à 1 (sûr) pour chaque champ. lisible = false si la photo n’est pas une facture ou est inexploitable.',
      ].join('\n'),
    },
    { role: 'user', content: 'Lis cette facture.', images: [image] },
  ];
}

export function buildBlMessages(image: string, lignes: LigneCommandeOcr[]): LlmMessage[] {
  const commande = lignes
    .map((l) => `#${l.id} | ${l.nom} | commandé : ${l.quantite} ${l.unite}`)
    .join('\n');
  return [
    {
      role: 'system',
      content: [
        'Tu lis la photo d’un bon de livraison reçu sur un chantier (France).',
        'Recopie chaque article livré : libellé tel qu’imprimé, quantité livrée, unité.',
        'Associe chaque article à la ligne de la commande qui correspond (ligneId), ou null si l’article n’est pas dans la commande.',
        'N’invente aucun article ni aucune quantité : une quantité illisible vaut null.',
        'confiance : de 0 à 1 pour chaque article (lecture et association). lisible = false si ce n’est pas un bon de livraison ou si la photo est inexploitable.',
        '',
        'Lignes de la commande (#ligneId | article | quantité commandée) :',
        commande || '(aucune ligne)',
      ].join('\n'),
    },
    { role: 'user', content: 'Lis ce bon de livraison.', images: [image] },
  ];
}

// ── reading the answer (never trust the model) ───────────────────────────

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export function texte(v: unknown, max = 200): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

/** 1234.5 / "1 234,50" / "1.234,50 €" → 1234.5 ; null when not a finite number. */
export function nombre(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d,.-]/g, '');
  if (s.includes(',') && s.includes('.')) {
    // the last separator is the decimal one
    s =
      s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return s && Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;
}

/** AAAA-MM-JJ (or JJ/MM/AAAA) → AAAA-MM-JJ of a real day; null otherwise. */
export function dateIso(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  let [a, mo, j] = m ? [m[1], m[2], m[3]] : [];
  if (!m) {
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
    if (!m) return null;
    [j, mo, a] = [m[1].padStart(2, '0'), m[2].padStart(2, '0'), m[3]];
  }
  const d = new Date(`${a}-${mo}-${j}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === `${a}-${mo}-${j}`
    ? `${a}-${mo}-${j}`
    : null;
}

const confiance = (v: unknown): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return Math.min(1, Math.max(0, n));
};

export function parseFacture(raw: unknown): FactureLue {
  const r = obj(raw);
  const conf = obj(r.confiance);
  const valeurs = {
    fournisseur: texte(r.fournisseur, 200),
    numeroFacture: texte(r.numeroFacture, 50),
    dateFacture: dateIso(r.dateFacture),
    montantHT: nombre(r.montantHT),
    montantTVA: nombre(r.montantTVA),
    montantTTC: nombre(r.montantTTC),
  };
  const douteux = new Set<ChampFacture>(
    CHAMPS_FACTURE.filter((c) => valeurs[c] === null || confiance(conf[c]) < SEUIL_CONFIANCE),
  );
  const { montantHT: ht, montantTVA: tva, montantTTC: ttc } = valeurs;
  if (
    ht !== null &&
    tva !== null &&
    ttc !== null &&
    Math.abs(ht + tva - ttc) > TOLERANCE_MONTANTS
  ) {
    douteux.add('montantHT').add('montantTVA').add('montantTTC');
  }
  const rien = CHAMPS_FACTURE.every((c) => valeurs[c] === null);
  return {
    valeurs,
    champsDouteux: CHAMPS_FACTURE.filter((c) => douteux.has(c)),
    avertissement:
      r.lisible === false || rien
        ? 'Facture peu lisible : reprenez la photo (bien à plat, sans reflet) ou saisissez les valeurs à la main.'
        : null,
  };
}

export function parseBonLivraison(raw: unknown, commande: LigneCommandeOcr[]): BonLivraisonLu {
  const r = obj(raw);
  const ids = new Set(commande.map((l) => l.id));
  const lignes: LigneBlLue[] = (Array.isArray(r.lignes) ? r.lignes : [])
    .slice(0, MAX_LIGNES_BL)
    .map((x) => {
      const l = obj(x);
      const q = nombre(l.quantite);
      const id = typeof l.ligneId === 'number' && ids.has(l.ligneId) ? l.ligneId : null;
      const c = confiance(l.confiance);
      return {
        libelle: texte(l.libelle, 200) ?? '',
        quantite: q !== null && q > 0 ? q : null,
        unite: texte(l.unite, 20),
        ligneId: id,
        confiance: c,
        douteux: q === null || q <= 0 || c < SEUIL_CONFIANCE,
      };
    })
    .filter((l) => l.libelle);
  return {
    numeroBL: texte(r.numeroBL, 50),
    fournisseur: texte(r.fournisseur, 200),
    lignes,
    avertissement:
      r.lisible === false || !lignes.length
        ? 'Bon de livraison peu lisible : reprenez la photo ou saisissez les quantités à la main.'
        : null,
  };
}
