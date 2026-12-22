import { Role } from '../../../generated/prisma/client';
import { lienPortailDemande } from './portail-lien';

describe('lien d’un compte de portail', () => {
  it('un compte fournisseur exige son fournisseur', () => {
    expect(lienPortailDemande(Role.FOURNISSEUR, {}).erreur?.code).toBe('FOURNISSEUR_REQUIS');
    expect(lienPortailDemande(Role.FOURNISSEUR, { fournisseurId: 4 }).lien).toEqual({
      type: 'fournisseur',
      id: 4,
    });
  });

  it('un compte sous-traitant exige son sous-traitant', () => {
    expect(lienPortailDemande(Role.SOUS_TRAITANT, {}).erreur?.code).toBe('SOUS_TRAITANT_REQUIS');
    expect(lienPortailDemande(Role.SOUS_TRAITANT, { sousTraitantId: 2 }).lien).toEqual({
      type: 'sousTraitant',
      id: 2,
    });
  });

  it('refuse un lien qui ne correspond pas au rôle', () => {
    expect(
      lienPortailDemande(Role.FOURNISSEUR, { fournisseurId: 1, sousTraitantId: 2 }).erreur?.code,
    ).toBe('LIEN_PORTAIL_INVALIDE');
    expect(
      lienPortailDemande(Role.SOUS_TRAITANT, { sousTraitantId: 1, fournisseurId: 2 }).erreur?.code,
    ).toBe('LIEN_PORTAIL_INVALIDE');
    expect(lienPortailDemande(Role.TECHNICO, { fournisseurId: 1 }).erreur?.code).toBe(
      'LIEN_PORTAIL_INVALIDE',
    );
  });

  it('les comptes internes n’ont pas de lien', () => {
    for (const role of [Role.ADMIN, Role.TECHNICO, Role.CHEF_CHANTIER, Role.AGENT_SAV]) {
      expect(lienPortailDemande(role, {})).toEqual({ lien: null });
    }
  });
});
