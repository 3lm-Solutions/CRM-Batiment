import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Card, DataTable, ErrorState, PageHeader, Pagination, Select, Tabs } from '@/components/ui';
import { formatDate, fullName } from '@/lib/format';
import {
  ETATS,
  GARANTIE_TYPES,
  RESERVE_STATUTS,
  reserveEnRetard,
  useGaranties,
  useGarantiesResume,
  useReserves,
  type EtatGarantie,
  type ReservesQuery,
} from './api';

function Kpi({ label, value, tone, onClick }: { label: string; value: ReactNode; tone?: 'red' | 'amber'; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-left">
      <Card className="p-4 transition hover:shadow-md">
        <p className="text-xs text-slate-500">{label}</p>
        <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === 'red' ? 'text-red-600' : tone === 'amber' ? 'text-orange-600' : ''}`}>{value}</p>
      </Card>
    </button>
  );
}

/** CDC SAV 4.4: every warranty and reservation of the company, with what needs attention first. */
export function GarantiesPage() {
  const navigate = useNavigate();
  const resume = useGarantiesResume();
  const [onglet, setOnglet] = useState<'garanties' | 'reserves'>('garanties');
  const [etat, setEtat] = useState<EtatGarantie | ''>('');
  const [filtreReserve, setFiltreReserve] = useState<'' | 'OUVERTE' | 'EN_COURS' | 'LEVEE' | 'RETARD'>('');
  const [page, setPage] = useState(1);
  const r = resume.data;

  const reservesQuery: ReservesQuery = filtreReserve === 'RETARD' ? { enRetard: true, page } : { statut: filtreReserve || undefined, page };
  const garanties = useGaranties({ etat: etat || undefined, page });
  const reserves = useReserves(reservesQuery);
  const go = (o: typeof onglet) => { setOnglet(o); setPage(1); };

  return (
    <>
      <PageHeader title="Garanties et réserves" description="Garanties des chantiers livrés et réserves à lever ; alertes avant expiration et après échéance" />
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Kpi label="Garanties actives" value={r?.garantiesActives ?? '—'} onClick={() => { go('garanties'); setEtat('ACTIVE'); }} />
        <Kpi label="Expirent dans 30 jours" value={r?.garantiesBientot ?? '—'} tone={r?.garantiesBientot ? 'amber' : undefined} onClick={() => { go('garanties'); setEtat('BIENTOT'); }} />
        <Kpi label="Réserves à lever" value={r?.reservesOuvertes ?? '—'} onClick={() => { go('reserves'); setFiltreReserve(''); }} />
        <Kpi label="Réserves en retard" value={r?.reservesEnRetard ?? '—'} tone={r?.reservesEnRetard ? 'red' : undefined} onClick={() => { go('reserves'); setFiltreReserve('RETARD'); }} />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
          <Tabs value={onglet} onChange={(v) => go(v as typeof onglet)} tabs={[{ value: 'garanties', label: 'Garanties' }, { value: 'reserves', label: 'Réserves' }]} />
          {onglet === 'garanties' ? (
            <Select aria-label="État" containerClassName="w-48" placeholder="Tous les états" options={Object.entries(ETATS).map(([value, [label]]) => ({ value, label }))} value={etat} onChange={(e) => { setEtat(e.target.value as EtatGarantie | ''); setPage(1); }} />
          ) : (
            <Select
              aria-label="Statut"
              containerClassName="w-48"
              placeholder="Toutes"
              options={[...Object.entries(RESERVE_STATUTS).map(([value, [label]]) => ({ value, label })), { value: 'RETARD', label: 'En retard' }]}
              value={filtreReserve}
              onChange={(e) => { setFiltreReserve(e.target.value as typeof filtreReserve); setPage(1); }}
            />
          )}
        </div>

        {onglet === 'garanties' ? (
          garanties.isError ? (
            <div className="p-4"><ErrorState error={garanties.error} onRetry={() => void garanties.refetch()} /></div>
          ) : (
            <>
              <DataTable
                loading={garanties.isPending}
                rows={garanties.data?.data}
                rowKey={(g) => g.id}
                onRowClick={(g) => navigate(`/chantiers/${g.chantierId}?onglet=garanties`)}
                empty={{ title: 'Aucune garantie', description: 'Enregistrez-les depuis l’onglet « Garanties et réserves » d’un chantier.' }}
                columns={[
                  { key: 'chantier', header: 'Chantier', cell: (g) => <div><p className="font-medium">{g.chantier.reference}</p><p className="text-xs text-slate-500">{g.chantier.client.nom}</p></div> },
                  { key: 'type', header: 'Garantie', cell: (g) => <div><p>{GARANTIE_TYPES[g.type]}</p>{g.libelle && <p className="text-xs text-slate-500">{g.libelle}</p>}</div> },
                  { key: 'periode', header: 'Période', cell: (g) => `${formatDate(g.dateDebut)} → ${formatDate(g.dateFin)}` },
                  { key: 'etat', header: 'État', cell: (g) => <Badge tone={ETATS[g.etat][1]}>{ETATS[g.etat][0]}</Badge> },
                ]}
              />
              <Pagination meta={garanties.data?.meta} onPage={setPage} />
            </>
          )
        ) : reserves.isError ? (
          <div className="p-4"><ErrorState error={reserves.error} onRetry={() => void reserves.refetch()} /></div>
        ) : (
          <>
            <DataTable
              loading={reserves.isPending}
              rows={reserves.data?.data}
              rowKey={(x) => x.id}
              onRowClick={(x) => navigate(`/chantiers/${x.chantierId}?onglet=garanties`)}
              empty={{ title: 'Aucune réserve', description: 'Les réserves se saisissent depuis le chantier.' }}
              columns={[
                { key: 'chantier', header: 'Chantier', cell: (x) => <div><p className="font-medium">{x.chantier.reference}</p><p className="text-xs text-slate-500">{x.chantier.client.nom}</p></div> },
                { key: 'desc', header: 'Réserve', cell: (x) => <div><p>{x.description}</p>{x.localisation && <p className="text-xs text-slate-500">{x.localisation}</p>}</div> },
                { key: 'resp', header: 'Responsable', cell: (x) => (x.responsable ? fullName(x.responsable) : x.sousTraitant?.nom ?? '—') },
                {
                  key: 'echeance',
                  header: 'Échéance',
                  cell: (x) => <span className={reserveEnRetard(x) ? 'font-semibold text-red-600' : ''}>{formatDate(x.dateEcheance)}</span>,
                },
                { key: 'statut', header: 'Statut', cell: (x) => <Badge tone={RESERVE_STATUTS[x.statut][1]}>{RESERVE_STATUTS[x.statut][0]}</Badge> },
              ]}
            />
            <Pagination meta={reserves.data?.meta} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
