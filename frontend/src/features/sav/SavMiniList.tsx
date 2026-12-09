import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, ErrorState, Pagination, StatusBadge, Tabs } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { joursDeRetard, SAV_CATEGORIES, useSavTickets, type SavQuery, type SavStatut } from './api';

const ONGLETS: { value: string; label: string; statuts?: SavStatut[] }[] = [
  { value: 'open', label: 'À traiter', statuts: ['A_QUALIFIER', 'OUVERT', 'PLANIFIE', 'EN_COURS', 'EN_ATTENTE_CLIENT'] },
  { value: 'resolved', label: 'Résolus / clôturés', statuts: ['RESOLU', 'CLOTURE'] },
  { value: 'all', label: 'Tous' },
];

/** Compact list of tickets: the subcontractor's portal, and the SAV tab of a subcontractor's record. */
export function SavMiniList({ filtre, base }: { filtre?: Pick<SavQuery, 'sousTraitantId'>; base: string }) {
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState('open');
  const [page, setPage] = useState(1);
  const tickets = useSavTickets({ page, ...filtre, statuts: ONGLETS.find((o) => o.value === onglet)?.statuts });

  return (
    <>
      <div className="px-4 pt-4">
        <Tabs value={onglet} onChange={(v) => { setOnglet(v); setPage(1); }} tabs={ONGLETS} />
      </div>
      {tickets.isError ? (
        <div className="p-4"><ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} /></div>
      ) : (
        <DataTable
          loading={tickets.isPending}
          rows={tickets.data?.data}
          rowKey={(t) => t.id}
          onRowClick={(t) => navigate(`${base}/${t.id}`)}
          empty={{ title: 'Aucun ticket', description: 'Les réclamations sur les produits du sous-traitant apparaissent ici.' }}
          columns={[
            { key: 'ref', header: 'Référence', cell: (t) => <span className="font-medium">{t.reference}</span> },
            {
              key: 'titre',
              header: 'Ticket',
              cell: (t) => (
                <div>
                  <p className="font-medium">{t.titre}</p>
                  <p className="text-xs text-slate-500">{t.client.nom} · {SAV_CATEGORIES[t.categorie]}{t.clientProduit ? ` · ${t.clientProduit.prestation.nom}` : ''}</p>
                </div>
              ),
            },
            { key: 'priorite', header: 'Priorité', cell: (t) => <StatusBadge kind="priorite" value={t.priorite} /> },
            { key: 'statut', header: 'Statut', cell: (t) => <StatusBadge kind="sav" value={t.statut} /> },
            {
              key: 'echeance',
              header: 'Échéance',
              cell: (t) => {
                const r = joursDeRetard(t);
                return <span className={r > 0 ? 'font-semibold text-red-600' : ''}>{formatDate(t.dateEcheance)}{r > 0 ? ` (+${r} j)` : ''}</span>;
              },
            },
          ]}
        />
      )}
      <Pagination meta={tickets.data?.meta} onPage={setPage} />
    </>
  );
}
