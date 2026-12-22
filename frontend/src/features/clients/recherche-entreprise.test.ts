import { describe, expect, it } from 'vitest';
import { differe, numeroCherchable, remplissage, type EtablissementTrouve } from './recherche-entreprise';

const bouygues: EtablissementTrouve = {
  raisonSociale: 'BOUYGUES BATIMENT SUD-EST',
  siret: '73162031600422',
  adresse: '18 RUE GENERAL MOUTON-DUVERNET 69003 LYON',
  tvaIntracom: 'FR56731620316',
  actif: true,
  siege: true,
};

describe('recherche d’entreprise par SIRET ou TVA', () => {
  it('cherche dès un SIREN, un SIRET ou une TVA française complète', () => {
    expect(numeroCherchable('731 620 316')).toBe(true);
    expect(numeroCherchable('731.620.316.00422')).toBe(true);
    expect(numeroCherchable('fr56731620316')).toBe(true);
    expect(numeroCherchable('7316')).toBe(false);
    expect(numeroCherchable('FR5673162031')).toBe(false);
  });

  it('un clic remplit les champs vides et toujours SIRET et TVA', () => {
    expect(remplissage({ nom: '', adresseClient: '' }, bouygues, false)).toEqual({
      siret: '73162031600422',
      tvaIntracom: 'FR56731620316',
      nom: 'BOUYGUES BATIMENT SUD-EST',
      adresseClient: '18 RUE GENERAL MOUTON-DUVERNET 69003 LYON',
    });
  });

  it('garde ce que l’utilisateur a tapé, sauf avec « Remplacer »', () => {
    const tape = { nom: 'Bouygues Lyon', adresseClient: 'Lyon 3e' };
    expect(remplissage(tape, bouygues, false)).toEqual({ siret: bouygues.siret, tvaIntracom: bouygues.tvaIntracom });
    expect(remplissage(tape, bouygues, true)).toMatchObject({ nom: bouygues.raisonSociale, adresseClient: bouygues.adresse });
    expect(differe(tape, bouygues)).toBe(true);
    expect(differe({ nom: '', adresseClient: '' }, bouygues)).toBe(false);
  });

  it('ne vide pas l’adresse quand l’annuaire n’en a pas', () => {
    const r = remplissage({ nom: '', adresseClient: 'Adresse tapée' }, { ...bouygues, adresse: null }, true);
    expect(r).not.toHaveProperty('adresseClient');
  });
});
