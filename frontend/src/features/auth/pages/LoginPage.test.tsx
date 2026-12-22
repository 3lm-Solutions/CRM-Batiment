import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { AuthProvider } from '../auth-context';
import { LoginPage } from './LoginPage';

const erreur = (status: number, data?: unknown) =>
  new AxiosError('x', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });

function afficher() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  // Demo block of the page: no demo on this API
  vi.spyOn(api, 'get').mockResolvedValue({ data: { actif: false } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<p>Accueil connecté</p>} />
            <Route path="/changer-mot-de-passe" element={<p>Changer le mot de passe</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const remplir = async (email: string, motDePasse: string) => {
  const u = userEvent.setup();
  if (email) await u.type(screen.getByPlaceholderText('votre@email.fr'), email);
  if (motDePasse) await u.type(screen.getByPlaceholderText('••••••••'), motDePasse);
  await u.click(screen.getByRole('button', { name: /Se connecter/ }));
};

afterEach(() => vi.restoreAllMocks());

describe('page de connexion', () => {
  it('formulaire vide : messages sous les champs, rien n’est envoyé', async () => {
    const post = vi.spyOn(api, 'post');
    afficher();
    await remplir('', '');
    expect(await screen.findByText('Email invalide')).toBeInTheDocument();
    expect(screen.getByText('Mot de passe obligatoire')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('mauvais mot de passe : le message du serveur s’affiche', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(erreur(401, { message: 'Email ou mot de passe incorrect' }));
    afficher();
    await remplir('admin@batiment-pro.fr', 'Faux2026!');
    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect');
  });

  it('trop d’essais : on demande de patienter', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(erreur(429, { message: 'Trop de demandes en peu de temps. Patientez une minute puis réessayez.' }));
    afficher();
    await remplir('admin@batiment-pro.fr', 'Faux2026!');
    expect(await screen.findByRole('alert')).toHaveTextContent(/Patientez/);
  });

  it('serveur injoignable : message clair, pas d’écran blanc', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'));
    afficher();
    await remplir('admin@batiment-pro.fr', 'Admin@2026!');
    expect(await screen.findByRole('alert')).toHaveTextContent(/injoignable/);
  });

  it('premier login : envoie vers le changement de mot de passe', async () => {
    vi.spyOn(api, 'post').mockResolvedValue({ data: { mustChangePassword: true, passwordChangeToken: 'tk' } });
    afficher();
    await remplir('nouveau@client.fr', 'Temporaire2026');
    await waitFor(() => expect(screen.getByText('Changer le mot de passe')).toBeInTheDocument());
  });
});
