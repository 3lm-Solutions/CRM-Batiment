import { col, dateFr, lireCsv, nombre, oui } from './csv';

describe('lireCsv', () => {
  it('reads an Excel FR export (;, BOM, quotes, accents in headers)', () => {
    const rows = lireCsv(
      '﻿Bâtiment;N° lot;Surface;Notes\r\nA;12;"45,5";"dit ""studio"""\r\n\r\nB;3;;\r\n',
    );
    expect(rows).toHaveLength(2);
    expect(col(rows[0], 'Bâtiment')).toBe('A');
    expect(col(rows[0], 'numero', 'N° lot')).toBe('12');
    expect(nombre(col(rows[0], 'surface'))).toBe(45.5);
    expect(col(rows[0], 'notes')).toBe('dit "studio"');
    expect(col(rows[1], 'surface')).toBeUndefined();
  });

  it('accepts commas and parses dates and booleans', () => {
    const [r] = lireCsv('numero,date,commun\n1,31/12/2026,oui');
    expect(dateFr(r.date)?.toISOString().slice(0, 10)).toBe('2026-12-31');
    expect(oui(r.commun)).toBe(true);
    expect(oui('non')).toBe(false);
  });
});

describe('dateFr — impossible dates', () => {
  it('refuses dates that would roll over', () => {
    expect(dateFr('32/13/2026')).toBeUndefined();
    expect(dateFr('29/02/2027')).toBeUndefined();
    expect(dateFr('2026-02-30')).toBeUndefined();
    expect(dateFr('29/02/2028')?.toISOString().slice(0, 10)).toBe('2028-02-29');
  });
});
