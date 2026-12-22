import { couvre, etatGarantie, garantiesLegales } from './garanties-rules';

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe('garanties', () => {
  const g = { dateDebut: d('2025-06-01'), dateFin: d('2026-06-01') };

  it('état selon la date du jour', () => {
    expect(etatGarantie(g, d('2025-05-01'))).toBe('A_VENIR');
    expect(etatGarantie(g, d('2025-12-01'))).toBe('ACTIVE');
    expect(etatGarantie(g, d('2026-05-15'))).toBe('BIENTOT');
    expect(etatGarantie(g, d('2026-06-02'))).toBe('EXPIREE');
  });

  it('couvre une réclamation faite pendant la période', () => {
    expect(couvre(g, d('2026-01-10'))).toBe(true);
    expect(couvre(g, d('2026-07-10'))).toBe(false);
  });

  it('génère les garanties légales depuis la fin des travaux, sans doublon', () => {
    const fin = d('2026-01-31');
    const all = garantiesLegales(fin);
    expect(all.map((x) => x.type)).toEqual(['PARFAIT_ACHEVEMENT', 'BIENNALE', 'DECENNALE']);
    expect(all[0].dateFin.toISOString().slice(0, 10)).toBe('2027-01-31');
    expect(all[2].dateFin.toISOString().slice(0, 10)).toBe('2036-01-31');
    expect(garantiesLegales(fin, ['DECENNALE']).map((x) => x.type)).toEqual([
      'PARFAIT_ACHEVEMENT',
      'BIENNALE',
    ]);
  });
});
