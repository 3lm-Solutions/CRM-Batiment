/**
 * CDC SAV 7: indicators not covered by the main dashboard. Pure functions, unit-tested.
 */

const HEURE = 3_600_000;
export const round1 = (n: number) => Math.round(n * 10) / 10;
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
export const moyenne = (l: number[]) =>
  l.length ? round1(l.reduce((a, b) => a + b, 0) / l.length) : null;

/** Statuses that mean someone took the ticket in hand. */
const PRIS_EN_CHARGE = new Set(['EN_COURS', 'PLANIFIE', 'EN_ATTENTE_CLIENT', 'RESOLU']);

/** Hours between the creation and the first status that means « handled ». */
export function delaiPriseEnChargeHeures(
  creeLe: Date,
  historique: { statut: string; createdAt: Date }[],
): number | null {
  const h = [...historique]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .find((x) => PRIS_EN_CHARGE.has(x.statut));
  return h ? round1((h.createdAt.getTime() - creeLe.getTime()) / HEURE) : null;
}

/** A ticket is reopened when it goes back to work after having been resolved / closed. */
export function aEteRouvert(historique: { statut: string; createdAt: Date }[]): boolean {
  const h = [...historique].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let resolu = false;
  for (const x of h) {
    if (x.statut === 'RESOLU' || x.statut === 'CLOTURE') resolu = true;
    else if (resolu && x.statut !== 'REJETE') return true;
  }
  return false;
}

export interface MissionStat {
  sousTraitant: { id: number; nom: string };
  statut: string;
  transmiseAt: Date | null;
  accepteeAt: Date | null;
  nbReprises: number;
  valideeAt: Date | null;
}

/** Per subcontractor (CDC 14.8): acceptance delay, refusals, rework, validated the first time. */
export function statsSousTraitants(missions: MissionStat[]) {
  const par = new Map<number, MissionStat[]>();
  for (const m of missions) par.set(m.sousTraitant.id, [...(par.get(m.sousTraitant.id) ?? []), m]);
  return [...par.values()]
    .map((l) => {
      const transmises = l.filter((m) => m.transmiseAt);
      const delais = transmises
        .filter((m) => m.accepteeAt)
        .map((m) => (m.accepteeAt!.getTime() - m.transmiseAt!.getTime()) / HEURE);
      const validees = l.filter((m) => m.valideeAt);
      return {
        id: l[0].sousTraitant.id,
        nom: l[0].sousTraitant.nom,
        missions: l.length,
        delaiAcceptationHeures: moyenne(delais),
        tauxRefus: pct(l.filter((m) => m.statut === 'REFUSEE').length, transmises.length),
        tauxReprise: pct(
          l.filter((m) => m.nbReprises > 0).length,
          validees.length + l.filter((m) => m.nbReprises > 0 && !m.valideeAt).length,
        ),
        tauxPremierPassage: pct(validees.filter((m) => m.nbReprises === 0).length, validees.length),
      };
    })
    .sort((a, b) => b.missions - a.missions);
}

/** SpreadsheetML 2003: opens in Excel / LibreOffice without any library. One sheet per table. */
export function classeurXml(
  feuilles: { nom: string; lignes: (string | number | null)[][] }[],
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cell = (v: string | number | null) =>
    v === null || v === undefined
      ? '<Cell/>'
      : typeof v === 'number'
        ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>`
        : `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    '<Styles><Style ss:ID="h"><Font ss:Bold="1"/></Style></Styles>',
    ...feuilles.map(
      (f) =>
        `<Worksheet ss:Name="${esc(f.nom.slice(0, 31))}"><Table>${f.lignes
          .map((l, i) =>
            i === 0
              ? `<Row ss:StyleID="h">${l.map(cell).join('')}</Row>`
              : `<Row>${l.map(cell).join('')}</Row>`,
          )
          .join('')}</Table></Worksheet>`,
    ),
    '</Workbook>',
  ].join('\n');
}
