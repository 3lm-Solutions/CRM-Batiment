/**
 * Small CSV reader for the imports (logements, équipements): `;` or `,` separator (Excel FR
 * writes `;`), quoted fields, a header line. Header names are normalised (no accents, lower case,
 * no spaces) so "N° lot", "numero" and "Numéro" all read the same.
 */
export function normaliserEntete(s: string) {
  return s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function lireCsv(texte: string): Record<string, string>[] {
  const t = texte.replace(/^\uFEFF/, '');
  const premiere = t.split(/\r?\n/, 1)[0] ?? '';
  const sep =
    (premiere.match(/;/g)?.length ?? 0) >= (premiere.match(/,/g)?.length ?? 0) ? ';' : ',';
  const lignes: string[][] = [];
  let champ = '';
  let ligne: string[] = [];
  let guillemets = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guillemets) {
      if (c === '"' && t[i + 1] === '"') {
        champ += '"';
        i++;
      } else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"') guillemets = true;
    else if (c === sep) {
      ligne.push(champ);
      champ = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(champ);
      champ = '';
      if (ligne.some((x) => x.trim())) lignes.push(ligne);
      ligne = [];
    } else champ += c;
  }
  ligne.push(champ);
  if (ligne.some((x) => x.trim())) lignes.push(ligne);
  const [entete, ...corps] = lignes;
  if (!entete) return [];
  const cles = entete.map(normaliserEntete);
  return corps.map((l) => Object.fromEntries(cles.map((k, i) => [k, (l[i] ?? '').trim()])));
}

/** First non-empty value among several possible column names. */
export function col(row: Record<string, string>, ...noms: string[]): string | undefined {
  for (const n of noms) {
    const v = row[normaliserEntete(n)];
    if (v) return v;
  }
  return undefined;
}

/** "12,5" or "12.5" → 12.5; "" → undefined. */
export function nombre(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

/** "31/12/2026" or "2026-12-31" → Date; else undefined. */
export function dateFr(v: string | undefined): Date | undefined {
  if (!v) return undefined;
  const fr = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fr) {
    const d = new Date(Date.UTC(+fr[3], +fr[2] - 1, +fr[1]));
    // 32/13/2026 would roll over to another date: refuse it
    return d.getUTCDate() === +fr[1] && d.getUTCMonth() === +fr[2] - 1 ? d : undefined;
  }
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
    return d.getUTCDate() === +iso[3] && d.getUTCMonth() === +iso[2] - 1 ? d : undefined;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export const oui = (v: string | undefined) =>
  !!v && /^(1|o|oui|y|yes|x|vrai|true)$/i.test(v.trim());
