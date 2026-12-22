import { departement, suggerer, type Candidat } from './sav-affectation';

const c = (o: Partial<Candidat> & { id: number }): Candidat => ({
  nom: `T${o.id}`,
  competences: [],
  habilitations: [],
  zones: [],
  absent: false,
  occupe: false,
  charge: 0,
  ...o,
});

describe('affectation SAV', () => {
  it('lit le département dans l’adresse', () => {
    expect(departement('12 rue de la Paix, 75002 Paris')).toBe('75');
    expect(departement('Lotissement A, 97400 Saint-Denis')).toBe('974');
    expect(departement('sans code postal')).toBeNull();
  });

  it('écarte un technicien sans la compétence, absent ou occupé', () => {
    const r = suggerer(
      [
        c({ id: 1, competences: ['Électricité'] }),
        c({ id: 2, competences: ['plomberie'], absent: true }),
        c({ id: 3, competences: ['Plomberie'], occupe: true }),
        c({ id: 4, competences: ['Plomberie'] }),
      ],
      { competence: 'Plomberie' },
    );
    expect(r[0]).toMatchObject({ id: 4, eligible: true });
    expect(r.filter((x) => x.eligible)).toHaveLength(1);
    expect(r.find((x) => x.id === 1)!.raisons[0]).toContain('compétence');
  });

  it('préfère la zone du chantier, puis la semaine la plus légère', () => {
    const r = suggerer(
      [
        c({ id: 1, zones: ['92'], charge: 0 }),
        c({ id: 2, zones: ['75'], charge: 5 }),
        c({ id: 3, zones: ['75'], charge: 1 }),
      ],
      { departement: '75' },
    );
    expect(r.map((x) => x.id)).toEqual([3, 2, 1]);
  });

  it('exige les habilitations demandées', () => {
    const r = suggerer([c({ id: 1, habilitations: ['B1V'] }), c({ id: 2 })], {
      habilitations: ['B1V'],
    });
    expect(r.filter((x) => x.eligible).map((x) => x.id)).toEqual([1]);
  });
});
