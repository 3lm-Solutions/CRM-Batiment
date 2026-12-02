import { echeanceParDefaut, joursDeRetard } from './sav-delais';

describe('SAV — échéances et retards', () => {
  const d = (s: string) => new Date(s);

  it('échéance par défaut selon la priorité', () => {
    expect(echeanceParDefaut('URGENTE', d('2026-12-01T10:00:00Z'))).toEqual(
      d('2026-12-02T10:00:00Z'),
    );
    expect(echeanceParDefaut('NORMALE', d('2026-12-01T10:00:00Z'))).toEqual(
      d('2026-12-08T10:00:00Z'),
    );
    expect(echeanceParDefaut('BASSE', d('2026-12-01T10:00:00Z'))).toEqual(
      d('2026-12-16T10:00:00Z'),
    );
  });

  it('ticket ouvert : retard en jours entamés', () => {
    const now = d('2026-12-05T10:00:00Z');
    expect(
      joursDeRetard({ statut: 'EN_COURS', dateEcheance: d('2026-12-06T00:00:00Z') }, now),
    ).toBe(0);
    expect(
      joursDeRetard({ statut: 'EN_COURS', dateEcheance: d('2026-12-05T09:00:00Z') }, now),
    ).toBe(1);
    expect(joursDeRetard({ statut: 'OUVERT', dateEcheance: d('2026-12-02T10:00:00Z') }, now)).toBe(
      3,
    );
  });

  it('sans échéance : jamais en retard', () => {
    expect(joursDeRetard({ statut: 'OUVERT', dateEcheance: null })).toBe(0);
  });

  it('ticket terminé : retard mesuré à la résolution, pas aujourd’hui', () => {
    const now = d('2026-12-30T00:00:00Z');
    const t = { statut: 'RESOLU' as const, dateEcheance: d('2026-12-05T00:00:00Z') };
    expect(joursDeRetard({ ...t, dateResolution: d('2026-12-04T00:00:00Z') }, now)).toBe(0);
    expect(joursDeRetard({ ...t, dateResolution: d('2026-12-07T00:00:00Z') }, now)).toBe(2);
    expect(joursDeRetard({ ...t, statut: 'CLOTURE', dateResolution: null }, now)).toBe(0);
  });
});
