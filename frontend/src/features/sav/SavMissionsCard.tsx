import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Handshake, History } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, Input, Modal, Select, Textarea, type Tone } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, fullName } from '@/lib/format';
import { useAuth } from '../auth/auth-context';
import type { MissionStatut, SavMission, SavTicket } from './api';

export const MISSION_STATUTS: Record<MissionStatut, [string, Tone]> = {
  A_TRANSMETTRE: ['À transmettre', 'amber'],
  TRANSMISE: ['En attente d’acceptation', 'amber'],
  ACCEPTEE: ['Acceptée', 'blue'],
  REFUSEE: ['Refusée', 'red'],
  RDV_PROPOSE: ['Rendez-vous proposé', 'amber'],
  PLANIFIEE: ['Planifiée', 'blue'],
  EN_COURS: ['En cours', 'blue'],
  CR_SOUMIS: ['Compte rendu à contrôler', 'violet'],
  REPRISE_DEMANDEE: ['Reprise demandée', 'red'],
  VALIDEE: ['Validée', 'green'],
  ANNULEE: ['Annulée', 'slate'],
};

type Dialog =
  | { kind: 'confier' }
  | { kind: 'motif'; m: SavMission; action: 'refuser' | 'refuser-rdv' | 'reprise' | 'annuler'; title: string; required: boolean }
  | { kind: 'infos'; m: SavMission }
  | { kind: 'rdv'; m: SavMission }
  | null;

const horaire = (d: string | null, f: string | null) => {
  if (!d || !f) return '';
  const a = new Date(d);
  const b = new Date(f);
  return `${a.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${a.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}–${b.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
};

/**
 * CDC SAV 14: missions given to subcontractors on this ticket. The responsable transmits,
 * validates the proposed slot and the report (or asks for a re-do); the subcontractor accepts or
 * refuses, names his technician and proposes a slot. The ticket itself stays the responsable's.
 */
export function SavMissionsCard({ ticket }: { ticket: SavTicket }) {
  const { hasRole } = useAuth();
  const st = hasRole('SOUS_TRAITANT');
  const pilote = hasRole('ADMIN', 'TECHNICO', 'ASSISTANTE', 'CHEF_CHANTIER', 'RESPONSABLE_SAV');
  const missions = ticket.missions ?? [];
  const [dialog, setDialog] = useState<Dialog>(null);
  const [ouvert, setOuvert] = useState<number | null>(null);
  const qc = useQueryClient();
  const act = useMutation({
    mutationFn: async ({ id, action, body }: { id: number; action: string; body?: object }) => (await api.post(`/sav-missions/${id}/${action}`, body ?? {})).data,
    onSuccess: async () => {
      toast.success('Mission mise à jour');
      setDialog(null);
      await qc.invalidateQueries({ queryKey: ['sav', ticket.id] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const ferme = ['CLOTURE', 'REJETE'].includes(ticket.statut);
  if (!missions.length && (st || !pilote || ferme)) return null;
  const busy = (id: number, a: string) => act.isPending && act.variables?.id === id && act.variables.action === a;

  return (
    <Card>
      <CardHeader
        title="Missions sous-traitées"
        description={st ? 'Ce que l’entreprise vous confie sur ce ticket' : 'Le sous-traitant intervient ; vous validez le créneau, le compte rendu et la clôture'}
        actions={pilote && !ferme && <Button size="sm" variant="outline" icon={<Handshake className="size-4" />} onClick={() => setDialog({ kind: 'confier' })}>Confier à un sous-traitant</Button>}
      />
      {!missions.length ? (
        <p className="p-5 text-sm text-slate-500">Aucune mission : le ticket est traité en interne.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {missions.map((m) => {
            const [label, tone] = MISSION_STATUTS[m.statut];
            const retard = m.statut === 'TRANSMISE' && m.reponseAvant && new Date(m.reponseAvant) < new Date();
            return (
              <li key={m.id} className="space-y-2 px-5 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{m.sousTraitant.nom}</span>
                  <Badge tone={tone}>{label}</Badge>
                  {retard && <Badge tone="red">Sans réponse dans le délai</Badge>}
                  {m.nbReprises > 0 && <Badge tone="amber">{m.nbReprises} reprise(s)</Badge>}
                  {!m.sousTraitant.userId && !st && <span className="text-xs text-amber-700">sans compte portail : suivez-la avec lui</span>}
                </div>
                <dl className="grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                  {m.instructions && <div className="sm:col-span-2"><dt className="inline text-slate-500">Consignes : </dt><dd className="inline whitespace-pre-line">{m.instructions}</dd></div>}
                  {m.statut === 'TRANSMISE' && m.reponseAvant && <div><dt className="inline text-slate-500">Réponse attendue avant : </dt><dd className="inline">{formatDateTime(m.reponseAvant)}</dd></div>}
                  {m.technicienNom && <div><dt className="inline text-slate-500">Technicien : </dt><dd className="inline">{m.technicienNom}{m.technicienTelephone ? ` · ${m.technicienTelephone}` : ''}</dd></div>}
                  {m.creneauDebut && <div><dt className="inline text-slate-500">{m.statut === 'RDV_PROPOSE' ? 'Créneau proposé : ' : 'Créneau : '}</dt><dd className="inline">{horaire(m.creneauDebut, m.creneauFin)}</dd></div>}
                  {m.refusMotif && m.statut === 'REFUSEE' && <div className="sm:col-span-2"><dt className="inline text-slate-500">Motif du refus : </dt><dd className="inline">{m.refusMotif}</dd></div>}
                  {m.repriseMotif && m.statut === 'REPRISE_DEMANDEE' && <div className="sm:col-span-2"><dt className="inline text-slate-500">Reprise demandée : </dt><dd className="inline">{m.repriseMotif}</dd></div>}
                  {m.compteRendu && <div className="sm:col-span-2"><dt className="inline text-slate-500">Compte rendu : </dt><dd className="inline whitespace-pre-line">{m.compteRendu}</dd></div>}
                </dl>

                <div className="flex flex-wrap gap-2">
                  {/* company side */}
                  {pilote && m.statut === 'A_TRANSMETTRE' && <Button size="sm" loading={busy(m.id, 'transmettre')} onClick={() => act.mutate({ id: m.id, action: 'transmettre' })}>Confirmer la transmission</Button>}
                  {pilote && m.statut === 'RDV_PROPOSE' && (
                    <>
                      <Button size="sm" loading={busy(m.id, 'valider-rdv')} onClick={() => act.mutate({ id: m.id, action: 'valider-rdv' })}>Valider le créneau</Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'refuser-rdv', title: 'Refuser le créneau', required: true })}>Refuser</Button>
                    </>
                  )}
                  {pilote && m.statut === 'CR_SOUMIS' && (
                    <>
                      <Button size="sm" variant="success" loading={busy(m.id, 'valider')} onClick={() => act.mutate({ id: m.id, action: 'valider' })}>Valider l’intervention</Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'reprise', title: 'Demander une reprise', required: true })}>Demander une reprise</Button>
                    </>
                  )}
                  {pilote && m.statut === 'VALIDEE' && !ferme && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'reprise', title: 'Demander une reprise', required: true })}>Demander une reprise</Button>}
                  {pilote && !['REFUSEE', 'VALIDEE', 'ANNULEE'].includes(m.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'annuler', title: 'Annuler la mission', required: false })}>Annuler la mission</Button>}

                  {/* subcontractor side */}
                  {st && m.statut === 'TRANSMISE' && (
                    <>
                      <Button size="sm" variant="success" loading={busy(m.id, 'accepter')} onClick={() => act.mutate({ id: m.id, action: 'accepter' })}>Accepter la mission</Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'refuser', title: 'Refuser la mission', required: true })}>Refuser</Button>
                    </>
                  )}
                  {st && ['ACCEPTEE', 'PLANIFIEE', 'REPRISE_DEMANDEE', 'RDV_PROPOSE'].includes(m.statut) && (
                    <Button size="sm" onClick={() => setDialog({ kind: 'rdv', m })}>{m.creneauDebut ? 'Proposer un autre créneau' : 'Désigner le technicien et proposer un créneau'}</Button>
                  )}
                  {st && m.statut === 'ACCEPTEE' && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'motif', m, action: 'refuser', title: 'Se désister de la mission', required: true })}>Se désister</Button>}
                  {st && !['REFUSEE', 'VALIDEE', 'ANNULEE'].includes(m.statut) && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'infos', m })}>Demander des informations</Button>}

                  <button type="button" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white" onClick={() => setOuvert(ouvert === m.id ? null : m.id)}>
                    <History className="size-3.5" /> Historique ({m.historique.length})
                  </button>
                </div>
                {ouvert === m.id && (
                  <ol className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                    {m.historique.map((h) => (
                      <li key={h.id}>
                        <span className="text-slate-500">{formatDateTime(h.createdAt)}</span> · <strong>{MISSION_STATUTS[h.statut][0]}</strong>
                        {h.user && ` · ${fullName(h.user)}`}
                        {h.commentaire && ` — ${h.commentaire}`}
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {dialog?.kind === 'confier' && <ConfierModal ticketId={ticket.id} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'motif' && (
        <MotifModal
          title={dialog.title}
          required={dialog.required}
          loading={act.isPending}
          onClose={() => setDialog(null)}
          onSubmit={(motif) => act.mutate({ id: dialog.m.id, action: dialog.action, body: { motif: motif || undefined } })}
        />
      )}
      {dialog?.kind === 'infos' && (
        <MotifModal title="Demander des informations" label="Votre question" required loading={act.isPending} onClose={() => setDialog(null)} onSubmit={(message) => act.mutate({ id: dialog.m.id, action: 'infos', body: { message } })} />
      )}
      {dialog?.kind === 'rdv' && <RdvModal m={dialog.m} loading={act.isPending} onClose={() => setDialog(null)} onSubmit={(body) => act.mutate({ id: dialog.m.id, action: 'proposer-rdv', body })} />}
    </Card>
  );
}

function MotifModal({ title, label = 'Motif', required, loading, onClose, onSubmit }: { title: string; label?: string; required: boolean; loading: boolean; onClose: () => void; onSubmit: (v: string) => void }) {
  const [v, setV] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button loading={loading} disabled={required && !v.trim()} onClick={() => onSubmit(v.trim())}>Envoyer</Button>
        </>
      }
    >
      <Textarea label={label} required={required} rows={3} value={v} onChange={(e) => setV(e.target.value)} />
    </Modal>
  );
}

function ConfierModal({ ticketId, onClose }: { ticketId: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [stId, setStId] = useState('');
  const [instructions, setInstructions] = useState('');
  const options = useQuery({
    queryKey: ['garanties', 'reserve-options'],
    queryFn: async () => (await api.get<{ sousTraitants: { id: number; nom: string }[] }>('/reserves/options')).data,
  });
  const confier = useMutation({
    mutationFn: async () => api.post(`/sav/${ticketId}/missions`, { sousTraitantId: Number(stId), instructions: instructions || undefined }),
    onSuccess: async () => {
      toast.success('Mission transmise au sous-traitant');
      await qc.invalidateQueries({ queryKey: ['sav', ticketId] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title="Confier à un sous-traitant"
      description="Il reçoit la référence, la localisation, la description, la priorité et vos consignes — rien d’autre (ni coûts, ni autres clients)."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button loading={confier.isPending} disabled={!stId} onClick={() => confier.mutate()}>Transmettre</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="Sous-traitant" required placeholder={options.isPending ? 'Chargement…' : 'Choisir…'} options={(options.data?.sousTraitants ?? []).map((s) => ({ value: s.id, label: s.nom }))} value={stId} onChange={(e) => setStId(e.target.value)} />
        <Textarea label="Consignes" rows={3} placeholder="Ce qu’il doit faire, accès, pièces à prévoir…" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
      </div>
    </Modal>
  );
}

function RdvModal({ m, loading, onClose, onSubmit }: { m: SavMission; loading: boolean; onClose: () => void; onSubmit: (b: object) => void }) {
  const [nom, setNom] = useState(m.technicienNom ?? '');
  const [tel, setTel] = useState(m.technicienTelephone ?? '');
  const [date, setDate] = useState('');
  const [de, setDe] = useState('09:00');
  const [a, setA] = useState('11:00');
  const ok = nom.trim() && date && de < a;
  return (
    <Modal
      open
      onClose={onClose}
      title="Technicien et créneau"
      description="Le responsable SAV valide le créneau, puis le client est prévenu."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            loading={loading}
            disabled={!ok}
            onClick={() => onSubmit({ technicienNom: nom.trim(), technicienTelephone: tel.trim() || undefined, debut: new Date(`${date}T${de}`).toISOString(), fin: new Date(`${date}T${a}`).toISOString() })}
          >
            Proposer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Technicien" required value={nom} onChange={(e) => setNom(e.target.value)} />
          <Input label="Téléphone" value={tel} onChange={(e) => setTel(e.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Input label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label="De" type="time" required value={de} onChange={(e) => setDe(e.target.value)} />
          <Input label="À" type="time" required value={a} onChange={(e) => setA(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
