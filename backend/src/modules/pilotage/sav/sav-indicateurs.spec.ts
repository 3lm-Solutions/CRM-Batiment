import {
  aEteRouvert,
  classeurXml,
  delaiPriseEnChargeHeures,
  statsSousTraitants,
} from './sav-indicateurs';

const t = (h: number) => new Date(Date.UTC(2026, 11, 1, h));

describe('SAV indicators', () => {
  it('measures the time to the first handling', () => {
    expect(
      delaiPriseEnChargeHeures(t(0), [
        { statut: 'OUVERT', createdAt: t(0) },
        { statut: 'EN_COURS', createdAt: t(5) },
        { statut: 'RESOLU', createdAt: t(9) },
      ]),
    ).toBe(5);
    expect(delaiPriseEnChargeHeures(t(0), [{ statut: 'OUVERT', createdAt: t(0) }])).toBeNull();
  });

  it('detects a reopening', () => {
    expect(
      aEteRouvert([
        { statut: 'RESOLU', createdAt: t(2) },
        { statut: 'EN_COURS', createdAt: t(3) },
      ]),
    ).toBe(true);
    expect(
      aEteRouvert([
        { statut: 'EN_COURS', createdAt: t(1) },
        { statut: 'RESOLU', createdAt: t(2) },
        { statut: 'CLOTURE', createdAt: t(3) },
      ]),
    ).toBe(false);
  });

  it('computes subcontractor rates', () => {
    const st = { id: 1, nom: 'ST' };
    const [s] = statsSousTraitants([
      {
        sousTraitant: st,
        statut: 'VALIDEE',
        transmiseAt: t(0),
        accepteeAt: t(4),
        nbReprises: 0,
        valideeAt: t(20),
      },
      {
        sousTraitant: st,
        statut: 'VALIDEE',
        transmiseAt: t(0),
        accepteeAt: t(2),
        nbReprises: 1,
        valideeAt: t(30),
      },
      {
        sousTraitant: st,
        statut: 'REFUSEE',
        transmiseAt: t(0),
        accepteeAt: null,
        nbReprises: 0,
        valideeAt: null,
      },
    ]);
    expect(s.delaiAcceptationHeures).toBe(3);
    expect(s.tauxPremierPassage).toBe(50);
    expect(s.tauxRefus).toBe(33.3);
  });

  it('writes an escaped SpreadsheetML workbook', () => {
    const x = classeurXml([
      {
        nom: 'Indicateurs',
        lignes: [
          ['A', 'B'],
          ['x<y', 2],
        ],
      },
    ]);
    expect(x).toContain('x&lt;y');
    expect(x).toContain('ss:Type="Number">2<');
  });
});
