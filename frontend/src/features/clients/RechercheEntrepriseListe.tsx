import { Building2, LoaderCircle, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatSiret, LEAD_SOURCES } from './api';
import type { ClientTrouve, EtablissementTrouve, RechercheEntreprise } from './recherche-entreprise';

/**
 * Under the SIRET / VAT fields of the professional form: our clients first (« Déjà client »),
 * then the establishments of the State directory, clickable to fill the form.
 */
export function RechercheEntrepriseListe({
  chargement,
  erreur,
  resultat,
  choisi,
  peutRemplacer,
  onOuvrirFiche,
  onChoisir,
  onRemplacer,
}: {
  chargement: boolean;
  erreur: unknown;
  resultat: RechercheEntreprise | undefined;
  choisi: string | null;
  peutRemplacer: boolean;
  onOuvrirFiche: (c: ClientTrouve) => void;
  onChoisir: (e: EtablissementTrouve) => void;
  onRemplacer: () => void;
}) {
  if (chargement) {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500 sm:col-span-2">
        <LoaderCircle className="size-4 animate-spin" aria-hidden /> Recherche de l’entreprise…
      </p>
    );
  }
  if (erreur) return <p className="text-sm text-red-600 sm:col-span-2">{errorMessage(erreur)}</p>;
  if (!resultat) return null;
  const { clients, etablissements, annuaire } = resultat;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3 sm:col-span-2 dark:border-slate-700" aria-live="polite">
      {clients.map((c) => (
        <div
          key={c.id}
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-lg p-2.5 text-sm',
            c.correspondance === 'ETABLISSEMENT' ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' : 'bg-slate-50 dark:bg-slate-800/60',
          )}
        >
          <span>
            <span className="font-semibold">Déjà client : {[c.prenom, c.nom].filter(Boolean).join(' ')}</span>
            <span className="block text-xs">
              {c.correspondance === 'ETABLISSEMENT' ? 'Même établissement (même SIRET).' : 'Même entreprise, autre établissement.'}
              {c.siret ? ` SIRET ${formatSiret(c.siret.replace(/\D/g, ''))}` : ''} · Origine : {LEAD_SOURCES[c.source]}
            </span>
          </span>
          <Button size="sm" variant="outline" onClick={() => onOuvrirFiche(c)}>Ouvrir la fiche</Button>
        </div>
      ))}

      {etablissements.length ? (
        <ul className="space-y-1.5">
          {etablissements.map((e) => {
            const actif = choisi === e.siret;
            return (
              <li key={e.siret}>
                <button
                  type="button"
                  onClick={() => onChoisir(e)}
                  aria-pressed={actif}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg border p-2.5 text-left text-sm transition',
                    actif ? 'border-brand-700 bg-brand-100/60 dark:border-blue-400 dark:bg-slate-800' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60',
                    !e.actif && 'text-slate-400',
                  )}
                >
                  <Building2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    <span className="block font-semibold">
                      {e.raisonSociale}
                      {e.siege ? ' · siège' : ''}
                      {e.actif ? '' : ' · fermé'}
                    </span>
                    <span className="block text-xs">SIRET {formatSiret(e.siret)} · {e.adresse ?? 'adresse inconnue'}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : annuaire === 'OK' && !clients.length ? (
        <p className="text-sm text-slate-500">Aucune entreprise trouvée, remplissez à la main.</p>
      ) : null}

      {annuaire === 'INDISPONIBLE' ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <TriangleAlert className="size-4" aria-hidden /> Annuaire officiel indisponible : remplissez à la main.
        </p>
      ) : null}

      {choisi && peutRemplacer ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>Le nom ou l’adresse tapés diffèrent de l’annuaire.</span>
          <Button size="sm" variant="secondary" onClick={onRemplacer}>Remplacer</Button>
        </div>
      ) : null}
    </div>
  );
}
