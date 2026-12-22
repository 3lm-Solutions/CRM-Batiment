import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { UsersPage } from './UsersPage';

vi.mock('../auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 1, role: 'ADMIN', prenom: 'Super', nom: 'Admin' } }),
}));

const page = <T,>(data: T[]) => ({ data, meta: { total: data.length, page: 1, limit: 100, totalPages: 1 } });
const orphelin = { id: 9, email: 'x@f.fr', nom: 'Sans fiche', prenom: 'Paul', role: 'FOURNISSEUR', telephone: null, actif: true, mustChangePassword: false, lastLoginAt: null, createdAt: '2026-12-01' };

function afficher(sansPortail: unknown[] = []) {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/users/sans-portail') return { data: sansPortail };
    if (url === '/users') return { data: page([]) };
    if (url === '/fournisseurs')
      return { data: page([{ id: 4, nom: 'Parexlanko', userId: null }, { id: 5, nom: 'Point P', userId: 12 }]) };
    if (url === '/sous-traitants') return { data: page([{ id: 7, nom: 'Bernard Carrelage', userId: null }]) };
    return { data: [] };
  });
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { user: { email: 'f@p.fr' }, emailSent: true } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { post };
}

afterEach(() => vi.restoreAllMocks());

describe('comptes fournisseur et sous-traitant', () => {
  it('le formulaire demande la fiche et ne propose que celles sans compte', async () => {
    const { post } = afficher();
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Nouvel utilisateur' }));
    const form = within(await screen.findByRole('dialog'));
    await u.type(form.getByLabelText(/^Email/), 'f@p.fr');
    await u.type(form.getByLabelText(/^Prénom/), 'Paul');
    await u.type(form.getByLabelText(/^Nom/), 'Martin');
    await u.selectOptions(form.getByLabelText(/^Rôle/), 'FOURNISSEUR');

    const fiche = await form.findByLabelText(/Fournisseur du compte/);
    expect(await within(fiche).findByRole('option', { name: 'Parexlanko' })).toBeInTheDocument();
    expect(within(fiche).queryByRole('option', { name: 'Point P' })).toBeNull(); // already has an account

    // Without the record: refused in the browser, nothing sent
    await u.click(form.getByRole('button', { name: 'Créer le compte', hidden: true }));
    expect(await form.findByText(/Choisissez le fournisseur de ce compte/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await u.selectOptions(fiche, '4');
    await u.click(form.getByRole('button', { name: 'Créer le compte', hidden: true }));
    expect(post).toHaveBeenCalledWith('/users', expect.objectContaining({ role: 'FOURNISSEUR', fournisseurId: 4 }));
  });

  it('un compte interne n’a pas de fiche à choisir', async () => {
    afficher();
    const u = userEvent.setup();
    await u.click(screen.getByRole('button', { name: 'Nouvel utilisateur' }));
    expect(screen.queryByLabelText(/Fournisseur du compte|Sous-traitant du compte/)).toBeNull();
  });

  it('alerte l’admin des comptes qui n’ouvrent aucun portail', async () => {
    afficher([orphelin]);
    const alerte = await screen.findByText('1 compte n’ouvre aucun portail');
    expect(alerte.closest('[role="alert"]')).toHaveTextContent('Paul Sans fiche');
  });
});
