import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, Modal, Select, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDate, formatDateTime, fullName } from '@/lib/format';
import { ETATS, GARANTIE_TYPES, useGarantieTicket, useGarantiesMutation, type GarantieTicket } from './api';

/**
 * CDC SAV 4.4: before the repair, the responsable SAV checks which warranty covers the claim
 * (the CRM shows the warranties valid on the claim date and the open reservations) and decides,
 * with a justification. The CRM never refuses a claim by itself.
 */
export function SavGarantieCard({ ticketId, canDecide }: { ticketId: number; canDecide: boolean }) {
  const q = useGarantieTicket(ticketId);
  const [open, setOpen] = useState(false);
  if (q.isPending || q.isError) return null;
  const { decision: d, garanties, reservesOuvertes, chantierId } = q.data;
  const couvrantes = garanties.filter((g) => g.couvre);

  return (
    <Card>
      <CardHeader
        title="Garantie"
        actions={canDecide && chantierId && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{d.garantieDecision ? 'Modifier' : 'Décider'}</Button>}
      />
      <div className="space-y-3 p-5 text-sm">
        {d.garantieDecision ? (
          <div className={`rounded-lg p-3 ${d.garantieDecision === 'COUVERT' ? 'bg-green-50 dark:bg-green-950/40' : 'bg-red-50 dark:bg-red-950/40'}`}>
            <p className="flex items-center gap-2 font-medium">
              {d.garantieDecision === 'COUVERT' ? <ShieldCheck className="size-4 text-green-600" /> : <ShieldAlert className="size-4 text-red-600" />}
              {d.garantieDecision === 'COUVERT' ? `Couvert — ${d.garantie ? GARANTIE_TYPES[d.garantie.type] : ''}` : 'Hors garantie'}
            </p>
            <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{d.garantieMotif}</p>
            <p className="mt-1 text-xs text-slate-500">{fullName(d.garantieDecidePar)} · {formatDateTime(d.garantieDecideAt)}</p>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <ShieldQuestion className="size-4" />
            {chantierId ? 'Prise en charge à vérifier par le responsable SAV.' : 'Ticket sans chantier : pas de garantie enregistrée.'}
          </p>
        )}

        {chantierId && (
          <>
            {garanties.length === 0 ? (
              <p className="text-slate-500">
                Aucune garantie sur ce chantier. <Link to={`/chantiers/${chantierId}?onglet=garanties`} className="text-brand-700 hover:underline dark:text-blue-300">Les enregistrer</Link>
              </p>
            ) : (
              <ul className="space-y-1.5">
                {garanties.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-2">
                    <span className={g.couvre ? '' : 'text-slate-400 line-through'}>{GARANTIE_TYPES[g.type]}</span>
                    <span className="flex items-center gap-1.5 text-xs text-slate-500">
                      jusqu’au {formatDate(g.dateFin)}
                      <Badge tone={ETATS[g.etat][1]}>{ETATS[g.etat][0]}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {garanties.length > 0 && !couvrantes.length && <p className="text-xs text-red-600">Aucune garantie ne couvrait la date de la demande.</p>}
            {reservesOuvertes.length > 0 && (
              <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                <p className="font-semibold">{reservesOuvertes.length} réserve(s) non levée(s) sur ce chantier :</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {reservesOuvertes.slice(0, 4).map((r) => <li key={r.id}>{r.description}{r.localisation ? ` (${r.localisation})` : ''}</li>)}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
      {open && <DecisionModal ticketId={ticketId} data={q.data} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function DecisionModal({ ticketId, data, onClose }: { ticketId: number; data: GarantieTicket; onClose: () => void }) {
  const d = data.decision;
  const premiere = data.garanties.find((g) => g.couvre);
  const [decision, setDecision] = useState<'COUVERT' | 'NON_COUVERT'>(d.garantieDecision ?? (premiere ? 'COUVERT' : 'NON_COUVERT'));
  const [garantieId, setGarantieId] = useState(String(d.garantieId ?? premiere?.id ?? ''));
  const [motif, setMotif] = useState(d.garantieMotif ?? '');
  const save = useGarantiesMutation(
    () => api.post(`/sav/${ticketId}/garantie`, { decision, garantieId: decision === 'COUVERT' && garantieId ? Number(garantieId) : undefined, motif }),
    [['sav', ticketId]],
  );
  return (
    <Modal
      open
      onClose={onClose}
      title="Prise en charge au titre de la garantie"
      description="Votre décision et sa justification sont tracées dans les notes internes du ticket."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            loading={save.isPending}
            disabled={!motif.trim() || (decision === 'COUVERT' && !garantieId)}
            onClick={() => save.mutate(undefined, { onSuccess: () => { toast.success('Décision enregistrée'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) })}
          >
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Décision">
          {(['COUVERT', 'NON_COUVERT'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={decision === v}
              onClick={() => setDecision(v)}
              className={`rounded-xl border-2 p-3 text-sm font-medium ${decision === v ? (v === 'COUVERT' ? 'border-green-500 bg-green-50 dark:bg-green-950/40' : 'border-red-500 bg-red-50 dark:bg-red-950/40') : 'border-slate-200 dark:border-slate-700'}`}
            >
              {v === 'COUVERT' ? 'Couvert par une garantie' : 'Hors garantie'}
            </button>
          ))}
        </div>
        {decision === 'COUVERT' && (
          <Select
            label="Garantie appliquée"
            required
            placeholder="Choisir…"
            options={data.garanties.map((g) => ({ value: g.id, label: `${GARANTIE_TYPES[g.type]}${g.libelle ? ` — ${g.libelle}` : ''} (jusqu’au ${formatDate(g.dateFin)})${g.couvre ? '' : ' — expirée à la date de la demande'}` }))}
            value={garantieId}
            onChange={(e) => setGarantieId(e.target.value)}
          />
        )}
        <Textarea
          label="Justification"
          required
          rows={3}
          placeholder={decision === 'COUVERT' ? 'Ex. : défaut d’étanchéité relevant de la garantie de parfait achèvement' : 'Ex. : dégât causé par un usage anormal, constaté sur photos'}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
        />
      </div>
    </Modal>
  );
}
