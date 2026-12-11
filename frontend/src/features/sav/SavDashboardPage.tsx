import { ArrowLeft, Download } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { Button, Card, CardHeader, ErrorState, Loading, PageHeader, Select, StatusBadge } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '../auth/auth-context';
import { SavIndicateursCard } from './SavIndicateursCard';
import { exporterSavCsv, SAV_CATEGORIES, useSavDashboard, type SavDashboard } from './api';
import { SavRetardsCard } from './SavRetardsCard';
import { SavSatisfactionCard } from './SavSatisfaction';

const PERIODES = [
  { value: '30', label: '30 derniers jours' },
  { value: '90', label: '3 derniers mois' },
  { value: '365', label: '12 derniers mois' },
];

const SHORT = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' });

function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'red' }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tone === 'red' ? 'text-red-600' : ''}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

/** Tickets opened vs resolved per week: the backlog grows when the blue bar outruns the green one. */
function SerieChart({ data }: { data: SavDashboard['serie'] }) {
  const rows = data.map((d) => ({ ...d, label: SHORT.format(new Date(d.semaine)) }));
  if (rows.every((r) => r.crees === 0 && r.resolus === 0))
    return <p className="py-16 text-center text-sm text-slate-500">Aucun ticket sur les 12 dernières semaines.</p>;
  return (
    <div className="h-64 w-full" role="img" aria-label="Tickets ouverts et résolus par semaine sur 12 semaines">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2} barCategoryGap="20%">
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-slate-200 dark:text-slate-800" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} width={40} />
          <Tooltip cursor={{ fill: 'rgba(148,163,184,0.12)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }} labelFormatter={(l) => `Semaine du ${String(l)}`} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 13, paddingTop: 8 }} />
          <Bar dataKey="crees" name="Ouverts" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          <Bar dataKey="resolus" name="Résolus" fill="#22c55e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars with the value at the end (few categories: a list reads better than a chart). */
function Barres({ rows, empty }: { rows: { key: string; label: ReactNode; nombre: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.nombre));
  if (!rows.some((r) => r.nombre)) return <p className="p-5 text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-2.5 p-5 text-sm">
      {rows.map((r) => (
        <li key={r.key} className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="tabular-nums">{r.nombre}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-blue-500" style={{ width: `${(r.nombre / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SavDashboardPage() {
  const { hasRole } = useAuth();
  const voitSatisfaction = hasRole('ADMIN', 'TECHNICO', 'ASSISTANTE', 'RESPONSABLE_SAV');
  const [jours, setJours] = useState(90);
  const [exporting, setExporting] = useState(false);
  const dash = useSavDashboard(jours);
  const d = dash.data;
  const periode = PERIODES.find((p) => p.value === String(jours))?.label.toLowerCase();

  const exporter = async () => {
    setExporting(true);
    try {
      await exporterSavCsv({});
      toast.success('Export téléchargé');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Tableau de bord SAV"
        description="Volumes, délais, satisfaction et charge de l’équipe"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Période" containerClassName="w-44" options={PERIODES} value={String(jours)} onChange={(e) => setJours(Number(e.target.value))} />
            <Button variant="outline" icon={<Download className="size-4" />} loading={exporting} onClick={() => void exporter()}>Exporter tous les tickets</Button>
            <Link to="/sav" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-blue-300"><ArrowLeft className="size-4" />Tickets</Link>
          </div>
        }
      />
      {dash.isError ? (
        <ErrorState error={dash.error} onRetry={() => void dash.refetch()} />
      ) : !d ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <Kpi label="Tickets ouverts" value={d.kpis.ouverts} sub={d.kpis.aQualifier ? `dont ${d.kpis.aQualifier} à qualifier` : undefined} />
            <Kpi label="En retard" value={d.kpis.enRetard} tone={d.kpis.enRetard ? 'red' : undefined} sub="échéance dépassée" />
            <Kpi label="Ouverts sur la période" value={d.kpis.crees} sub={`${d.kpis.resolus} résolu${d.kpis.resolus > 1 ? 's' : ''}`} />
            <Kpi label="Délai moyen de résolution" value={d.kpis.delaiMoyenResolutionJours === null ? '—' : `${String(d.kpis.delaiMoyenResolutionJours).replace('.', ',')} j`} sub={d.kpis.tauxDansLesDelais === null ? undefined : `${d.kpis.tauxDansLesDelais} % dans les délais`} />
            <Kpi label="Interventions réalisées" value={d.kpis.interventionsRealisees} sub={periode} />
            <Kpi label="Satisfaction" value={d.kpis.satisfactionMoyenne === null ? '—' : `${String(d.kpis.satisfactionMoyenne).replace('.', ',')}/5`} sub={`${d.kpis.reponsesEnquete} avis`} />
          </div>
          {voitSatisfaction && <SavIndicateursCard jours={jours} />}

          <Card>
            <CardHeader title="Ouverts et résolus par semaine" description="12 dernières semaines, quelle que soit la période choisie" />
            <div className="p-4"><SerieChart data={d.serie} /></div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader title="Par catégorie" description={`Tickets ouverts sur les ${periode}`} />
              <Barres empty="Aucun ticket sur la période." rows={d.parCategorie.map((c) => ({ key: c.categorie, label: SAV_CATEGORIES[c.categorie], nombre: c.nombre }))} />
            </Card>
            <Card>
              <CardHeader title="Tickets ouverts par statut" description="Aujourd’hui" />
              <Barres empty="Aucun ticket ouvert." rows={d.parStatut.map((s) => ({ key: s.statut, label: <StatusBadge kind="sav" value={s.statut} />, nombre: s.nombre }))} />
            </Card>
            <Card>
              <CardHeader title="Tickets ouverts par priorité" description="Aujourd’hui" />
              <Barres empty="Aucun ticket ouvert." rows={d.parPriorite.map((p) => ({ key: p.priorite, label: <StatusBadge kind="priorite" value={p.priorite} />, nombre: p.nombre }))} />
            </Card>
          </div>

          <Card>
            <CardHeader title="Charge de l’équipe" description="Tickets ouverts par personne assignée, aujourd’hui" />
            {d.charge.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Aucun ticket ouvert.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500 dark:border-slate-800">
                      <th className="px-6 py-2 font-medium">Personne</th>
                      <th className="px-6 py-2 text-right font-medium">Ouverts</th>
                      <th className="px-6 py-2 text-right font-medium">En retard</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.charge.map((c) => (
                      <tr key={c.id ?? 'none'} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                        <td className={`px-6 py-2 ${c.id === null ? 'italic text-slate-500' : 'font-medium'}`}>{c.nom}</td>
                        <td className="px-6 py-2 text-right tabular-nums">{c.ouverts}</td>
                        <td className={`px-6 py-2 text-right tabular-nums ${c.enRetard ? 'font-semibold text-red-600' : 'text-slate-400'}`}>{c.enRetard}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {d.parSousTraitant.length > 0 && (
            <Card>
              <CardHeader title="Tickets confiés aux sous-traitants" description={`Produits réalisés par un sous-traitant : ouverts aujourd’hui, résolus sur les ${periode}`} />
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-500 dark:border-slate-800">
                      <th className="px-6 py-2 font-medium">Sous-traitant</th>
                      <th className="px-6 py-2 text-right font-medium">Ouverts</th>
                      <th className="px-6 py-2 text-right font-medium">En retard</th>
                      <th className="px-6 py-2 text-right font-medium">Résolus</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.parSousTraitant.map((s) => (
                      <tr key={s.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800/60">
                        <td className="px-6 py-2 font-medium">{s.nom}</td>
                        <td className="px-6 py-2 text-right tabular-nums">{s.ouverts}</td>
                        <td className={`px-6 py-2 text-right tabular-nums ${s.enRetard ? 'font-semibold text-red-600' : 'text-slate-400'}`}>{s.enRetard}</td>
                        <td className="px-6 py-2 text-right tabular-nums">{s.resolus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <SavRetardsCard />
          {voitSatisfaction && <SavSatisfactionCard />}
        </div>
      )}
    </>
  );
}
