import { csvCell, dateFr, nombreFr, toCsv } from './sav-export';

describe('SAV — export CSV', () => {
  it('échappe guillemets, points-virgules et retours à la ligne', () => {
    expect(csvCell('simple')).toBe('simple');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('dit "oui"')).toBe('"dit ""oui"""');
    expect(csvCell('ligne1\nligne2')).toBe('"ligne1\nligne2"');
    expect(csvCell(null)).toBe('');
  });

  it('écrit un objet en JSON (pas « [object Object] ») et accepte les grands entiers', () => {
    // JSON has quotes: the cell is quoted and its quotes doubled, as Excel wants
    expect(csvCell({ a: 1 })).toBe('"{""a"":1}"');
    expect(csvCell(12n)).toBe('12');
    expect(csvCell(true)).toBe('true');
  });

  it('neutralise les formules', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+33 6')).toBe("'+33 6");
    expect(csvCell('-5')).toBe("'-5");
  });

  it('BOM, séparateur ; et fins de ligne CRLF', () => {
    expect(toCsv(['A', 'B'], [[1, 'x']])).toBe('﻿A;B\r\n1;x\r\n');
  });

  it('dates et nombres au format français', () => {
    expect(dateFr(new Date('2026-12-01T23:30:00Z'))).toBe('02/12/2026');
    expect(dateFr(null)).toBe('');
    expect(nombreFr(2.5)).toBe('2,5');
  });
});

import { debutSemaine, serieHebdo } from './sav-dashboard.service';

describe('SAV — série hebdomadaire', () => {
  it('lundi de la semaine', () => {
    expect(debutSemaine(new Date('2026-12-02T15:00:00Z')).toISOString()).toBe(
      '2026-11-30T00:00:00.000Z',
    );
    expect(debutSemaine(new Date('2026-12-06T23:00:00Z')).toISOString()).toBe(
      '2026-11-30T00:00:00.000Z',
    );
  });

  it('compte par semaine, ignore ce qui sort de la fenêtre', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    const s = serieHebdo(
      [
        new Date('2026-12-01T10:00:00Z'),
        new Date('2026-11-24T10:00:00Z'),
        new Date('2025-01-01T00:00:00Z'),
      ],
      [new Date('2026-12-02T09:00:00Z')],
      now,
      3,
    );
    expect(s.map((w) => [w.semaine.slice(0, 10), w.crees, w.resolus])).toEqual([
      ['2026-11-16', 0, 0],
      ['2026-11-23', 1, 0],
      ['2026-11-30', 1, 1],
    ]);
  });
});
