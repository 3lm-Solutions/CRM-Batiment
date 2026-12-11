import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { fullName } from '@/lib/format';
import { useUserOptions } from '../users/api';
import { type Ordre, type PointChecklist, useOrdreAction } from './api';

const pad = (n: number) => String(n).padStart(2, '0');
const jour = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type OrdreDialog = { kind: 'planifier' | 'cloturer' | 'reporter' | 'annuler' | 'correctif'; o: Ordre };

export function OrdreDialogs({ dialog, onClose }: { dialog: OrdreDialog | null; onClose: () => void }) {
  if (!dialog) return null;
  if (dialog.kind === 'planifier') return <PlanifierModal o={dialog.o} onClose={onClose} />;
  if (dialog.kind === 'cloturer') return <CloturerModal o={dialog.o} onClose={onClose} />;
  if (dialog.kind === 'correctif') return <CorrectifModal o={dialog.o} onClose={onClose} />;
  return <MotifModal o={dialog.o} action={dialog.kind} onClose={onClose} />;
}

function PlanifierModal({ o, onClose }: { o: Ordre; onClose: () => void }) {
  const act = useOrdreAction();
  const techs = useUserOptions(['RESPONSABLE_SAV', 'AGENT_SAV', 'CHEF_CHANTIER'], true);
  const depart = o.debut ? new Date(o.debut) : new Date(o.echeance);
  const [date, setDate] = useState(jour(depart));
  const [de, setDe] = useState('09:00');
  const [a, setA] = useState('11:00');
  const [technicienId, setTechnicienId] = useState(String(o.technicien?.id ?? ''));
  const submit = () =>
    act.mutate(
      { id: o.id, action: 'planifier', body: { debut: new Date(`${date}T${de}`).toISOString(), fin: new Date(`${date}T${a}`).toISOString(), technicienId: technicienId ? Number(technicienId) : null } },
      { onSuccess: () => { toast.success('Ordre planifié'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open onClose={onClose} title={`Planifier ${o.reference}`}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={act.isPending} onClick={submit}>Planifier</Button></>}>
      <div className="space-y-4">
        <Select label="Technicien" placeholder={o.sousTraitant ? `Prestataire : ${o.sousTraitant.nom}` : 'À désigner'} options={(techs.data ?? []).map((u) => ({ value: u.id, label: fullName(u) }))} value={technicienId} onChange={(e) => setTechnicienId(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label="De" type="time" value={de} onChange={(e) => setDe(e.target.value)} />
          <Input label="À" type="time" value={a} onChange={(e) => setA(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function CloturerModal({ o, onClose }: { o: Ordre; onClose: () => void }) {
  const act = useOrdreAction();
  const [points, setPoints] = useState<PointChecklist[]>(o.checklist.map((p) => ({ ...p, commentaire: p.commentaire ?? '' })));
  const [rapport, setRapport] = useState('');
  const [releves, setReleves] = useState('');
  const maj = (i: number, p: Partial<PointChecklist>) => setPoints((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const incomplet = !rapport.trim() || points.some((p) => !p.fait && !p.commentaire?.trim());
  const submit = () =>
    act.mutate(
      { id: o.id, action: 'cloturer', body: { checklist: points, rapport, releves: releves || null } },
      { onSuccess: () => { toast.success('Maintenance clôturée — prochaine échéance calculée'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open size="lg" onClose={onClose} title={`Clôturer ${o.reference}`}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={act.isPending} disabled={incomplet} onClick={submit}>Clôturer</Button></>}>
      <div className="space-y-4">
        {points.length > 0 && (
          <ul className="space-y-2">
            {points.map((p, i) => (
              <li key={p.libelle} className="rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={p.fait} onChange={(e) => maj(i, { fait: e.target.checked })} /> {p.libelle}
                </label>
                {!p.fait && <Input placeholder="Pourquoi ce point n’est pas fait ? (obligatoire)" value={p.commentaire ?? ''} onChange={(e) => maj(i, { commentaire: e.target.value })} />}
              </li>
            ))}
          </ul>
        )}
        <Textarea label="Rapport d’intervention" required rows={4} value={rapport} onChange={(e) => setRapport(e.target.value)} />
        <Textarea label="Relevés" hint="Pressions, températures, consommations…" rows={2} value={releves} onChange={(e) => setReleves(e.target.value)} />
      </div>
    </Modal>
  );
}

function MotifModal({ o, action, onClose }: { o: Ordre; action: 'reporter' | 'annuler'; onClose: () => void }) {
  const act = useOrdreAction();
  const [motif, setMotif] = useState('');
  return (
    <Modal open onClose={onClose} title={`${action === 'reporter' ? 'Reporter' : 'Annuler'} ${o.reference}`}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={act.isPending} disabled={motif.trim().length < 3}
        onClick={() => act.mutate({ id: o.id, action, body: { motif } }, { onSuccess: () => { toast.success(action === 'reporter' ? 'Ordre reporté' : 'Ordre annulé, échéance suivante calculée'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) })}>
        Confirmer</Button></>}>
      <Textarea label="Motif" required rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} />
    </Modal>
  );
}

function CorrectifModal({ o, onClose }: { o: Ordre; onClose: () => void }) {
  const act = useOrdreAction();
  const navigate = useNavigate();
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [priorite, setPriorite] = useState('NORMALE');
  return (
    <Modal open onClose={onClose} title="Anomalie : ouvrir un ticket SAV correctif"
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={act.isPending} disabled={titre.trim().length < 3 || description.trim().length < 3}
        onClick={() => act.mutate({ id: o.id, action: 'correctif', body: { titre, description, priorite } }, { onSuccess: (t) => { toast.success(`Ticket ${t.reference} créé`); onClose(); navigate(`/sav/${t.id}`); }, onError: (e) => toast.error(errorMessage(e)) })}>
        Créer le ticket</Button></>}>
      <div className="space-y-4">
        <Input label="Titre" required value={titre} onChange={(e) => setTitre(e.target.value)} />
        <Textarea label="Constat" required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        <Select label="Priorité" options={[{ value: 'BASSE', label: 'Basse' }, { value: 'NORMALE', label: 'Normale' }, { value: 'HAUTE', label: 'Haute' }, { value: 'URGENTE', label: 'Urgente' }]} value={priorite} onChange={(e) => setPriorite(e.target.value)} />
      </div>
    </Modal>
  );
}
