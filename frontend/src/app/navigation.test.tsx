import { isValidElement, type ReactElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { Role } from '@/shared';
import { HOME_BY_ROLE, NAVIGATION, navigationFor } from './navigation';
import { router } from './router';

const ROLES: Role[] = ['ADMIN', 'TECHNICO', 'ASSISTANTE', 'CHEF_CHANTIER', 'SOUS_TRAITANT', 'FOURNISSEUR', 'RESPONSABLE_SAV', 'AGENT_SAV'];

/** Every protected page of the router: its path and the roles allowed in. */
function pages(routes: RouteObject[], base = ''): Map<string, Role[]> {
  const out = new Map<string, Role[]>();
  for (const r of routes) {
    const path = r.path ? `${base}/${r.path}`.replace(/\/+/g, '/') : base;
    const el = r.element as ReactElement<{ roles?: Role[] }> | undefined;
    if (r.path && isValidElement(el)) {
      // A page without RequireRoles (e.g. « Mon profil ») is open to every signed-in account
      out.set(path, Array.isArray(el.props.roles) ? el.props.roles : ROLES);
    }
    if (r.children) for (const [p, roles] of pages(r.children, path)) out.set(p, roles);
  }
  return out;
}

const PAGES = pages(router.routes);

describe('menu et droits des pages', () => {
  it('trouve les pages protégées du routeur', () => {
    expect([...PAGES.values()].filter((r) => r !== ROLES).length).toBeGreaterThan(30);
  });

  it.each(ROLES)('%s : chaque lien du menu ouvre une page autorisée pour ce rôle', (role) => {
    const refuses = navigationFor(role)
      .flatMap((s) => s.items)
      .filter((i) => !(PAGES.get(i.to) ?? []).includes(role))
      .map((i) => i.to);
    expect(refuses).toEqual([]);
  });

  it.each(ROLES)('%s : la page d’accueil après connexion est autorisée', (role) => {
    expect(PAGES.get(HOME_BY_ROLE[role]) ?? []).toContain(role);
  });

  it('les comptes externes ne voient aucune page de prix ni d’administration', () => {
    const interdites = ['/devis', '/factures', '/prix-marche', '/catalogue', '/utilisateurs', '/audit', '/parametres', '/stock'];
    for (const role of ['SOUS_TRAITANT', 'FOURNISSEUR'] as Role[]) {
      const liens = navigationFor(role).flatMap((s) => s.items.map((i) => i.to));
      expect(liens.filter((l) => interdites.includes(l))).toEqual([]);
      for (const p of interdites) expect(PAGES.get(p) ?? []).not.toContain(role);
    }
  });

  it('seul l’admin gère les comptes, l’audit et les paramètres', () => {
    for (const p of ['/utilisateurs', '/audit', '/parametres']) expect(PAGES.get(p)).toEqual(['ADMIN']);
  });

  it('chaque lien du menu a un nom et une description', () => {
    for (const item of NAVIGATION.flatMap((s) => s.items)) {
      expect(item.label.trim()).not.toBe('');
      expect(item.description?.trim()).toBeTruthy();
    }
  });
});
