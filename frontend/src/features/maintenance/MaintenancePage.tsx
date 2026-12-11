import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, ErrorState, Input, Loading, PageHeader, Select, Tabs } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { formatDate, formatDateTime, fullName } from '@/lib/format';
import { useAuth } from '../auth/auth-context';
import { equipementLabel, type Ordre, ORDRE_STATUTS, useEquipements, useOrdreAction, useOrdres, useTableauMaintenance } from './api';
import { type OrdreDialog, OrdreDialogs } from './OrdreModals';
import { OrdrePhotosModal } from './OrdrePhotosModal';

function Kpi({ label, value, tone }: { label: string; value: ReactNode; tone?: 'red' | 'green' }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === 'red' ? 'text-red-600' : tone === 'green' ? 'text-green-600' : ''}`}>{value}</p>
    </Card>
  );
}

/** CDC SAV 15: preventive maintenance — dashboard, orders to handle, equipment. */
export function MaintenancePage() {
  const [onglet, setOnglet] = useState<'ordres' | 'equipements'>('ordres');
  const t = useTableauMaintenance();
  return (
    <div>
      <PageHeader title="Maintenance préventive" description="Équipements installés, plans d’entretien, ordres à réaliser" />
      {t.data && (
        <div className="mb-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Kpi label="Équipements suivis" value={t.data.equipements} />
          <Kpi label="Plans actifs" value={t.data.plansActifs} />
          <Kpi label="Échéances à 30 jours" value={t.data.aVenir30j} />
          <Kpi label="Ordres en retard" value={t.data.enRetard} tone={t.data.enRetard ? 'red' : undefined} />
          <Kpi label="Respect des échéances (année)" value={t.data.tauxRespect === null ? '—' : `${t.data.tauxRespect} %`} tone="green" />
          <Kpi label="Correctifs issus de maintenance" value={t.data.correctifsAnnee} />
        </div>
      )}
      {!!t.data?.contratsAEcheance.length && (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Contrats bientôt échus : {t.data.contratsAEcheance.map((c) => `${c.libelle} (${c.equipement.chantier.reference}, ${formatDate(c.contratFin)})`).join(' · ')}
        </p>
      )}
      <Tabs tabs={[{ value: 'ordres', label: 'Ordres de maintenance' }, { value: 'equipements', label: 'Équipements' }]} value={onglet} onChange={setOnglet} />
      {onglet === 'ordres' ? <Ordres /> : <Equipements />}
    </div>
  );
}

function Ordres() {
  const [statut, setStatut] = useState('');
  const [retard, setRetard] = useState(false);
  const q = useOrdres({ statut, retard });
  return (
    <Card className="p-4">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56"><Select placeholder="Ouverts et récents" options={Object.entries(ORDRE_STATUTS).map(([value, [label]]) => ({ value, label }))} value={statut} onChange={(e) => setStatut(e.target.value)} /></div>
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={retard} onChange={(e) => setRetard(e.target.checked)} /> En retard seulement</label>
      </div>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Loading />}
      {q.data && <OrdresTable ordres={q.data} />}
    </Card>
  );
}

export function OrdresTable({ ordres, sansEquipement, portail }: { ordres: Ordre[]; sansEquipement?: boolean; /** Subcontractor portal: no staff links */ portail?: boolean }) {
  const { hasRole } = useAuth();
  const gestion = hasRole('ADMIN', 'TECHNICO', 'ASSISTANTE', 'RESPONSABLE_SAV');
  const act = useOrdreAction();
  const [dialog, setDialog] = useState<OrdreDialog | null>(null);
  const [photosId, setPhotosId] = useState<number | null>(null);
  const enPhotos = ordres.find((x) => x.id === photosId);
  const simple = (o: Ordre, action: 'valider' | 'demarrer', ok: string) =>
    act.mutate({ id: o.id, action }, { onSuccess: () => toast.success(ok), onError: (e) => toast.error(errorMessage(e)) });
  if (!ordres.length) return <p className="text-sm text-slate-500">Aucun ordre de maintenance.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr><th className="py-2">Ordre</th>{!sansEquipement && <th>Équipement</th>}<th>Échéance</th><th>Créneau</th><th>Intervenant</th><th>Statut</th><th /></tr>
        </thead>
        <tbody>
          {ordres.map((o) => (
            <tr key={o.id} className="border-t border-slate-100 align-top dark:border-slate-800">
              <td className="py-2">
                <div className="font-medium">{o.reference}</div>
                <div className="text-xs text-slate-500">{o.plan.libelle}</div>
                {o.ticketsCorrectifs.map((t) => <Link key={t.id} to={portail ? `/portail/sav/${t.id}` : `/sav/${t.id}`} className="block text-xs text-blue-600 hover:underline">Correctif {t.reference}</Link>)}
              </td>
              {!sansEquipement && (
                <td>
                  {portail ? <span className="font-medium">{equipementLabel(o.equipement)}</span> : <Link to={`/maintenance/equipements/${o.equipement.id}`} className="text-blue-600 hover:underline">{equipementLabel(o.equipement)}</Link>}
                  <div className="text-xs text-slate-500">{o.equipement.chantier.reference}{o.equipement.logement && ` · ${o.equipement.logement.batiment ? `${o.equipement.logement.batiment} ` : ''}${o.equipement.logement.numero}`}</div>
                </td>
              )}
              <td className={o.enRetard ? 'font-semibold text-red-600' : ''}>{formatDate(o.echeance)}{o.enRetard && <div className="text-xs">en retard</div>}</td>
              <td>{o.debut ? formatDateTime(o.debut) : '—'}{o.nbReports > 0 && <div className="text-xs text-slate-500">reporté ×{o.nbReports}</div>}</td>
              <td>{o.technicien ? fullName(o.technicien) : o.sousTraitant?.nom ?? '—'}</td>
              <td><Badge tone={ORDRE_STATUTS[o.statut][1]}>{ORDRE_STATUTS[o.statut][0]}</Badge>{o.motif && <div className="text-xs text-slate-500">{o.motif}</div>}</td>
              <td>
                <div className="flex flex-wrap justify-end gap-1">
                  {gestion && o.statut === 'A_VALIDER' && <Button size="sm" onClick={() => simple(o, 'valider', 'Ordre validé')}>Valider</Button>}
                  {gestion && ['A_PLANIFIER', 'PLANIFIE', 'REPORTE'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'planifier', o })}>{o.statut === 'A_PLANIFIER' ? 'Planifier' : 'Replanifier'}</Button>}
                  {['PLANIFIE', 'A_PLANIFIER'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => simple(o, 'demarrer', 'Intervention démarrée')}>Démarrer</Button>}
                  {['PLANIFIE', 'EN_COURS'].includes(o.statut) && <Button size="sm" onClick={() => setDialog({ kind: 'cloturer', o })}>Clôturer</Button>}
                  {!['A_VALIDER', 'ANNULE'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => setPhotosId(o.id)}>Photos{o.photos?.length ? ` (${o.photos.length})` : ''}</Button>}
                  {['PLANIFIE', 'EN_COURS', 'REALISE'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'correctif', o })}>Anomalie</Button>}
                  {gestion && ['A_PLANIFIER', 'PLANIFIE'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'reporter', o })}>Reporter</Button>}
                  {gestion && ['A_VALIDER', 'A_PLANIFIER', 'PLANIFIE', 'REPORTE'].includes(o.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'annuler', o })}>Annuler</Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <OrdreDialogs dialog={dialog} onClose={() => setDialog(null)} />
      {enPhotos && <OrdrePhotosModal o={enPhotos} onClose={() => setPhotosId(null)} />}
    </div>
  );
}

function Equipements() {
  const [search, setSearch] = useState('');
  const q = useEquipements({ search: search || undefined });
  return (
    <Card>
      <CardHeader title="Équipements" description="Ils s’ajoutent (ou s’importent en CSV) depuis l’onglet « Équipements » du chantier" />
      <div className="p-4 pt-0">
        <div className="mb-3 max-w-xs"><Input placeholder="Marque, modèle, n° de série, chantier…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Loading />}
        {q.data && <EquipementsTable equipements={q.data} />}
      </div>
    </Card>
  );
}

export function EquipementsTable({ equipements, sansChantier }: { equipements: import('./api').Equipement[]; sansChantier?: boolean }) {
  if (!equipements.length) return <p className="text-sm text-slate-500">Aucun équipement.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr><th className="py-2">Équipement</th><th>N° de série</th>{!sansChantier && <th>Chantier</th>}<th>Logement</th><th>Installation</th><th>Fin de garantie</th><th>Prochain entretien</th></tr>
        </thead>
        <tbody>
          {equipements.map((e) => (
            <tr key={e.id} className="border-t border-slate-100 dark:border-slate-800">
              <td className="py-2"><Link to={`/maintenance/equipements/${e.id}`} className="font-medium text-blue-600 hover:underline">{equipementLabel(e)}</Link>{!e.actif && <Badge tone="slate">hors service</Badge>}</td>
              <td>{e.numeroSerie ?? '—'}</td>
              {!sansChantier && <td>{e.chantier.reference}</td>}
              <td>{e.logement ? `${e.logement.batiment ? `${e.logement.batiment} ` : ''}${e.logement.numero}` : e.localisation ?? '—'}</td>
              <td>{e.dateInstallation ? formatDate(e.dateInstallation) : '—'}</td>
              <td>{e.garantieFin ? formatDate(e.garantieFin) : '—'}</td>
              <td>{e.plans.length ? formatDate(e.plans.map((p) => p.prochaineEcheance).sort()[0]) : <span className="text-slate-400">aucun plan</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
