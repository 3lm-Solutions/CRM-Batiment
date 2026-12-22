import { aGenerer, ajouterMois, enRetard, suivante, verifierCloture } from './maintenance-rules';

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe('maintenance rules', () => {
  it('adds months, clamping to the end of month', () => {
    expect(ajouterMois(d('2026-01-31'), 1).toISOString().slice(0, 10)).toBe('2026-02-28');
    expect(ajouterMois(d('2026-11-15'), 3).toISOString().slice(0, 10)).toBe('2027-02-15');
  });

  it('generates the order within the notice period', () => {
    expect(aGenerer(d('2026-12-20'), 15, d('2026-12-05'))).toBe(true);
    expect(aGenerer(d('2026-12-20'), 15, d('2026-12-04'))).toBe(false);
  });

  it('flags open orders past due date + tolerance', () => {
    expect(enRetard({ statut: 'PLANIFIE', echeance: d('2026-12-01') }, 7, d('2026-12-09'))).toBe(
      true,
    );
    expect(enRetard({ statut: 'PLANIFIE', echeance: d('2026-12-01') }, 7, d('2026-12-07'))).toBe(
      false,
    );
    expect(enRetard({ statut: 'REALISE', echeance: d('2026-01-01') }, 7, d('2026-12-09'))).toBe(
      false,
    );
  });

  it('requires a report and a reason for each point not done', () => {
    expect(verifierCloture([{ libelle: 'Filtre', fait: true }], '')).toMatch(/rapport/);
    expect(verifierCloture([{ libelle: 'Filtre', fait: false }], 'ok')).toMatch(/Filtre/);
    expect(
      verifierCloture([{ libelle: 'Filtre', fait: false, commentaire: 'pièce absente' }], 'ok'),
    ).toBeNull();
  });

  it('skips past due dates of a dormant plan', () => {
    expect(suivante(d('2026-12-01'), 6, d('2026-12-02')).toISOString().slice(0, 10)).toBe(
      '2027-06-01',
    );
    expect(suivante(d('2024-01-01'), 6, d('2026-12-08')).toISOString().slice(0, 10)).toBe(
      '2027-01-01',
    );
  });
});
