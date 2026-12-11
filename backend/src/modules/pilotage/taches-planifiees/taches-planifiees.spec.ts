import { executerTaches, secretValide } from './taches-planifiees';

describe('Tâches planifiées (Vercel Cron)', () => {
  it('accepte seulement le bon secret, et rien sans secret configuré', () => {
    expect(secretValide('Bearer abc123', 'abc123')).toBe(true);
    expect(secretValide('Bearer abc124', 'abc123')).toBe(false);
    expect(secretValide('abc123', 'abc123')).toBe(false);
    expect(secretValide(undefined, 'abc123')).toBe(false);
    expect(secretValide('Bearer ', undefined)).toBe(false);
    expect(secretValide('Bearer ', '')).toBe(false);
  });

  it('lance toutes les tâches, même si l’une échoue', async () => {
    const ordre: string[] = [];
    const r = await executerTaches([
      {
        nom: 'a',
        lancer: () => {
          ordre.push('a');
          return Promise.resolve(3);
        },
      },
      {
        nom: 'b',
        lancer: () => {
          ordre.push('b');
          return Promise.reject(new Error('panne'));
        },
      },
      {
        nom: 'c',
        lancer: () => {
          ordre.push('c');
          return Promise.resolve(undefined);
        },
      },
    ]);
    expect(ordre).toEqual(['a', 'b', 'c']);
    expect(r.map((x) => [x.tache, x.ok])).toEqual([
      ['a', true],
      ['b', false],
      ['c', true],
    ]);
    expect(r[0].detail).toBe(3);
    expect(r[1].erreur).toBe('panne');
    expect('detail' in r[2]).toBe(false);
  });
});
