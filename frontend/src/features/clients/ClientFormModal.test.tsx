import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { ClientFormModal } from './ClientFormModal';
import type { RechercheEntreprise } from './recherche-entreprise';

const recherche = (r: Partial<RechercheEntreprise>): RechercheEntreprise => ({
  numero: { siren: '812345676', siret: '81234567600009', tva: 'FR19812345676' },
  annuaire: 'OK',
  clients: [],
  etablissements: [],
  ...r,
});

function afficher(reponse: RechercheEntreprise) {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/clients/recherche-entreprise') return { data: reponse };
    return { data: [] }; // project types…
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ClientFormModal open onClose={() => undefined} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('formulaire client professionnel : SIRET', () => {
  it('un SIRET déjà connu affiche « Déjà client » avec « Ouvrir la fiche »', async () => {
    afficher(
      recherche({
        clients: [
          {
            id: 7,
            nom: 'Atelier Delorme SARL',
            prenom: null,
            siret: '81234567600009',
            tvaIntracom: 'FR19812345676',
            adresseClient: '12 rue de l’Industrie, 69009 Lyon',
            source: 'SITE_WEB',
            correspondance: 'ETABLISSEMENT',
          },
        ],
      }),
    );
    const u = userEvent.setup();
    await u.click(screen.getByRole('radio', { name: /Professionnel/ }));
    await u.type(screen.getByLabelText(/^SIRET/), '81234567600009');
    expect(await screen.findByText(/Déjà client : Atelier Delorme SARL/, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ouvrir la fiche' })).toBeInTheDocument();
  });

  it('une entreprise de l’annuaire : un clic remplit la raison sociale', async () => {
    afficher(
      recherche({
        numero: { siren: '731620316', siret: '73162031600422', tva: 'FR56731620316' },
        etablissements: [
          {
            raisonSociale: 'BOUYGUES BATIMENT SUD-EST',
            siret: '73162031600422',
            adresse: '18 RUE GENERAL MOUTON-DUVERNET 69003 LYON',
            tvaIntracom: 'FR56731620316',
            actif: true,
            siege: true,
          },
        ],
      }),
    );
    const u = userEvent.setup();
    await u.click(screen.getByRole('radio', { name: /Professionnel/ }));
    await u.type(screen.getByLabelText(/^SIRET/), '73162031600422');
    await u.click(await screen.findByText(/BOUYGUES BATIMENT SUD-EST/, {}, { timeout: 3000 }));
    expect(screen.getByLabelText(/Raison sociale/)).toHaveValue('BOUYGUES BATIMENT SUD-EST');
    expect(screen.getByLabelText(/N° TVA intracommunautaire/)).toHaveValue('FR56731620316');
  });
});
