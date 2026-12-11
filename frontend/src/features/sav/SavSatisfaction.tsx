import { Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, CardHeader, ErrorState, Select } from '@/components/ui';
import { formatDate, formatDateTime, fullName } from '@/lib/format';
import { useSavSatisfaction, type SavEnquete } from './api';

/** Unhappy client: note at or below this (same threshold as the API). */
const SEUIL_MECONTENT = 2;

export function Stars({ note, size = 'size-4' }: { note: number; size?: string }) {
  return (
    <span className="inline-flex" aria-label={`${note} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`${size} ${n <= note ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'}`} aria-hidden />
      ))}
    </span>
  );
}

/** Survey of one ticket, in the ticket detail. */
export function SavEnqueteCard({ enquete }: { enquete: SavEnquete | null | undefined }) {
  if (!enquete) return null;
  const expiree = !enquete.reponduAt && new Date(enquete.expiresAt) < new Date();
  return (
    <Card>
      <CardHeader title="Enquête de satisfaction" description={`Envoyée le ${formatDate(enquete.envoyeeAt)}`} />
      <div className="space-y-2 p-5 text-sm">
        {enquete.reponduAt && enquete.note ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Stars note={enquete.note} size="size-5" />
              <span className="font-semibold">{enquete.note}/5</span>
              {enquete.note <= SEUIL_MECONTENT && <Badge tone="red">Client mécontent</Badge>}
            </div>
            {enquete.commentaire && <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 italic dark:bg-slate-800/50">« {enquete.commentaire} »</p>}
            <p className="text-xs text-slate-500">Répondu le {formatDateTime(enquete.reponduAt)}</p>
          </>
        ) : (
          <p className="text-slate-500">{expiree ? 'Sans réponse : le lien a expiré.' : `En attente de réponse (jusqu’au ${formatDate(enquete.expiresAt)}).`}</p>
        )}
      </div>
    </Card>
  );
}

const PERIODES = [
  { value: '30', label: '30 derniers jours' },
  { value: '90', label: '3 derniers mois' },
  { value: '365', label: '12 derniers mois' },
];

/** Satisfaction overview at the top of the SAV list (office and SAV manager). */
export function SavSatisfactionCard() {
  const [jours, setJours] = useState(90);
  const stats = useSavSatisfaction(jours, true);
  const s = stats.data;
  const max = Math.max(1, ...(s?.repartition.map((r) => r.nombre) ?? [1]));

  return (
    <Card>
      <CardHeader
        title="Satisfaction client"
        description="Enquêtes envoyées à la clôture des tickets"
        actions={<Select aria-label="Période" containerClassName="w-44" options={PERIODES} value={String(jours)} onChange={(e) => setJours(Number(e.target.value))} />}
      />
      {stats.isError ? (
        <div className="p-4"><ErrorState error={stats.error} onRetry={() => void stats.refetch()} /></div>
      ) : !s ? (
        <p className="p-5 text-sm text-slate-500">Chargement…</p>
      ) : s.envoyees === 0 ? (
        <p className="p-5 text-sm text-slate-500">Aucune enquête envoyée sur la période.</p>
      ) : (
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <div className="space-y-4">
            <div>
              <p className="text-xs text-slate-500">Note moyenne</p>
              <p className="flex items-center gap-2 text-2xl font-bold">
                {s.moyenne ?? '—'}<span className="text-sm font-normal text-slate-500">/5</span>
                {s.moyenne !== null && <Stars note={Math.round(s.moyenne)} />}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Taux de réponse</p>
              <p className="text-2xl font-bold">{s.tauxReponse ?? 0} %</p>
              <p className="text-xs text-slate-500">{s.reponses} réponse{s.reponses > 1 ? 's' : ''} sur {s.envoyees} envoi{s.envoyees > 1 ? 's' : ''}</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="mb-2 text-xs text-slate-500">Répartition des notes</p>
            {[...s.repartition].reverse().map((r) => (
              <div key={r.note} className="flex items-center gap-2 text-xs">
                <span className="w-6 text-right">{r.note}★</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${r.note <= SEUIL_MECONTENT ? 'bg-red-400' : 'bg-amber-400'}`} style={{ width: `${(r.nombre / max) * 100}%` }} />
                </div>
                <span className="w-6 tabular-nums">{r.nombre}</span>
              </div>
            ))}
          </div>
          <div>
            <p className="mb-2 text-xs text-slate-500">Clients mécontents ({s.mecontents.length})</p>
            {s.mecontents.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun sur la période.</p>
            ) : (
              <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
                {s.mecontents.map((m) => (
                  <li key={m.ticket.id} className="rounded-lg border border-red-100 p-2 dark:border-red-900/50">
                    <div className="flex items-center justify-between gap-2">
                      <Link to={`/sav/${m.ticket.id}`} className="font-medium hover:underline">{fullName(m.ticket.client)} · {m.ticket.reference}</Link>
                      <Stars note={m.note} size="size-3" />
                    </div>
                    {m.commentaire && <p className="mt-1 line-clamp-2 text-xs italic text-slate-600 dark:text-slate-400">« {m.commentaire} »</p>}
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
