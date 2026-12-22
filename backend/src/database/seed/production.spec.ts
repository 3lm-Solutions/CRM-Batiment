import { lireConfigSeedProduction, motDePasseSolide } from './production';

const ok = {
  SEED_ENTREPRISE_NOM: 'Rénov Lyon SARL',
  SEED_ENTREPRISE_SIRET: '732 829 320 00074',
  SEED_ENTREPRISE_EMAIL: 'Contact@Renov-Lyon.fr',
  SEED_ADMIN_EMAIL: ' Admin@Renov-Lyon.fr ',
  SEED_ADMIN_PASSWORD: 'Chantier2026',
};

describe('seed de production : configuration', () => {
  it('lit une configuration complète et nettoie les valeurs', () => {
    const { config, erreurs } = lireConfigSeedProduction(ok);
    expect(erreurs).toEqual([]);
    expect(config).toMatchObject({
      entreprise: {
        nom: 'Rénov Lyon SARL',
        siret: '73282932000074',
        email: 'contact@renov-lyon.fr',
      },
      admin: { email: 'admin@renov-lyon.fr', prenom: 'Administrateur', nom: 'Rénov Lyon SARL' },
    });
  });

  it('liste tout ce qui manque au lieu de s’arrêter au premier', () => {
    const { config, erreurs } = lireConfigSeedProduction({});
    expect(config).toBeNull();
    expect(erreurs).toHaveLength(5);
  });

  it('refuse un SIRET qui n’a pas 14 chiffres et un email invalide', () => {
    const { erreurs } = lireConfigSeedProduction({
      ...ok,
      SEED_ENTREPRISE_SIRET: '123',
      SEED_ADMIN_EMAIL: 'admin@',
    });
    expect(erreurs.join(' ')).toMatch(/SIRET/);
    expect(erreurs.join(' ')).toMatch(/SEED_ADMIN_EMAIL/);
  });

  it('applique la règle de mot de passe de l’application', () => {
    expect(motDePasseSolide('Chantier2026')).toBe(true);
    expect(motDePasseSolide('chantier2026')).toBe(false); // pas de majuscule
    expect(motDePasseSolide('Chantier')).toBe(false); // trop court, pas de chiffre
    expect(motDePasseSolide('***')).toBe(false); // la valeur de .env.example ne passe pas
    expect(motDePasseSolide(`A1${'a'.repeat(80)}`)).toBe(false); // > 72 : bcrypt l'ignorerait
  });
});
