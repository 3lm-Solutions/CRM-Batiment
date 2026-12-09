import { AlarmClock } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, ErrorState, Select, StatusBadge } from '@/components/ui';
import { formatDate, fullName } from '@/lib/format';
import { useSavRetards } from './api';

const PERIODES = [
  { value: '30', label: '30 derniers jours' },
  { value: '90', label: '3 derniers mois' },
  { value: '365', label: '12 derniers mois' },
];

/** Due dates and delays, at the top of the SAV list. */
export function SavRetardsCard() {
  const [jours, setJours] = useState(90);
  const stats = useSavRetards(jours);
  const s = stats.data;

  return (
    <Card>
      <CardHeader
        title="Échéances et retards"
        description="Délai par défaut : 1 j si urgente, 3 j haute, 7 j normale, 15 j basse"
        actions={<Select aria-label="Période" containerClassName="w-44" options={PERIODES} value={String(jours)} onChange={(e) => setJours(Number(e.target.value))} />}
      />
      {stats.isError ? (
        <div className="p-4"><ErrorState error={stats.error} onRetry={() => void stats.refetch()} /></div>
      ) : !s ? (
        <p className="p-5 text-sm text-slate-500">Chargement…</p>
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-500">En retard aujourd’hui</p>
              <p className={`flex items-center gap-2 text-2xl font-bold ${s.enRetard ? 'text-red-600' : ''}`}>
                {s.enRetard > 0 && <AlarmClock className="size-5" aria-hidden />}
                {s.enRetard}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Résolus dans les délais</p>
              <p className="text-2xl font-bold">{s.tauxDansLesDelais === null ? '—' : `${s.tauxDansLesDelais} %`}</p>
              <p className="text-xs text-slate-500">
                {s.resolus} ticket{s.resolus > 1 ? 's' : ''} résolu{s.resolus > 1 ? 's' : ''} sur la période
                {s.retardMoyenJours !== null && ` · retard moyen ${s.retardMoyenJours} j`}
              </p>
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Les plus en retard</p>
              {s.enRetard > 0 && <Link to="/sav?onglet=late" className="text-sm font-medium text-brand-700 hover:underline dark:text-blue-300">Voir les {s.enRetard}</Link>}
            </div>
            {s.tickets.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun ticket en retard.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                {s.tickets.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <Link to={`/sav/${t.id}`} className="font-medium hover:underline">{t.reference} · {t.titre}</Link>
                      <p className="text-xs text-slate-500">{t.client.nom} · {t.assignedTo ? fullName(t.assignedTo) : 'non assigné'} · échéance {formatDate(t.dateEcheance)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge kind="priorite" value={t.priorite} />
                      <span className="text-xs font-semibold text-red-600">{t.joursDeRetard} j</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
