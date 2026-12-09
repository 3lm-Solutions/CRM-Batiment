import { Pencil, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, ConfirmDialog, ErrorState, Input, Loading, Modal, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { fullName } from '@/lib/format';
import { type ImportRapport, type Logement, useDeleteLogement, useImportLogements, useLogements, useSaveLogement } from './api';

/** CDC SAV 4.3: the lots / flats / common areas of a job site, entered or imported from a CSV. */
export function LogementsCard({ chantierId, canWrite }: { chantierId: number; canWrite: boolean }) {
  const q = useLogements(chantierId);
  const del = useDeleteLogement();
  const [edit, setEdit] = useState<Logement | 'new' | null>(null);
  const [importer, setImporter] = useState(false);
  const [supprimer, setSupprimer] = useState<Logement | null>(null);
  const [filtre, setFiltre] = useState('');
  const liste = (q.data ?? []).filter((l) => !filtre || `${l.batiment} ${l.numero} ${l.type ?? ''}`.toLowerCase().includes(filtre.toLowerCase()));

  return (
    <Card>
      <CardHeader
        title={`Logements et parties communes${q.data ? ` (${q.data.length})` : ''}`}
        description="Pour rattacher les tickets, réserves et équipements au bon lot"
        actions={canWrite && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" icon={<Upload className="h-4 w-4" />} onClick={() => setImporter(true)}>Importer CSV</Button>
            <Button size="sm" onClick={() => setEdit('new')}>Ajouter</Button>
          </div>
        )}
      />
      <div className="p-4 pt-0">
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Loading />}
        {q.data && q.data.length > 8 && <div className="mb-3 max-w-xs"><Input placeholder="Filtrer (bâtiment, numéro, type)…" value={filtre} onChange={(e) => setFiltre(e.target.value)} /></div>}
        {q.data?.length === 0 && <p className="text-sm text-slate-500">Aucun logement. Un chantier de maison individuelle n’en a pas besoin ; pour du collectif, importez la liste des lots.</p>}
        {liste.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-2">Bâtiment</th><th>Numéro</th><th>Étage</th><th>Type</th><th>Surface</th><th>Occupant</th><th>Tickets</th><th /></tr>
              </thead>
              <tbody>
                {liste.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2">{l.batiment || '—'}</td>
                    <td className="font-medium">{l.numero} {l.partieCommune && <Badge tone="slate">commun</Badge>}</td>
                    <td>{l.etage ?? '—'}</td>
                    <td>{l.type ?? '—'}</td>
                    <td>{l.surface ? `${Number(l.surface)} m²` : '—'}</td>
                    <td>{l.client ? fullName(l.client) : '—'}</td>
                    <td>{l._count.savTickets || '—'}</td>
                    <td className="whitespace-nowrap text-right">
                      {canWrite && (
                        <>
                          <button type="button" aria-label="Modifier" className="p-1 text-slate-400 hover:text-blue-600" onClick={() => setEdit(l)}><Pencil className="h-4 w-4" /></button>
                          <button type="button" aria-label="Supprimer" className="p-1 text-slate-400 hover:text-red-600" onClick={() => setSupprimer(l)}><Trash2 className="h-4 w-4" /></button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {edit && <LogementModal chantierId={chantierId} logement={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
      {importer && <ImportModal chantierId={chantierId} onClose={() => setImporter(false)} />}
      <ConfirmDialog
        open={!!supprimer}
        title="Supprimer ce logement ?"
        message={supprimer ? `${supprimer.batiment ? `Bât. ${supprimer.batiment} · ` : ''}${supprimer.numero}` : ''}
        loading={del.isPending}
        onClose={() => setSupprimer(null)}
        onConfirm={() => supprimer && del.mutate(supprimer.id, { onSuccess: () => setSupprimer(null), onError: (e) => toast.error(errorMessage(e)) })}
      />
    </Card>
  );
}

function LogementModal({ chantierId, logement, onClose }: { chantierId: number; logement?: Logement; onClose: () => void }) {
  const save = useSaveLogement(chantierId);
  const [f, setF] = useState({
    batiment: logement?.batiment ?? '',
    numero: logement?.numero ?? '',
    etage: logement?.etage ?? '',
    type: logement?.type ?? '',
    surface: logement?.surface ? String(logement.surface) : '',
    partieCommune: logement?.partieCommune ?? false,
    notes: logement?.notes ?? '',
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = () =>
    save.mutate(
      {
        id: logement?.id,
        batiment: f.batiment.trim(),
        numero: f.numero.trim(),
        etage: f.etage.trim() || null,
        type: f.type.trim() || null,
        surface: f.surface ? Number(f.surface.replace(',', '.')) : null,
        partieCommune: f.partieCommune,
        notes: f.notes.trim() || null,
      },
      { onSuccess: () => { toast.success('Logement enregistré'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open onClose={onClose} title={logement ? 'Modifier le logement' : 'Nouveau logement'}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={save.isPending} disabled={!f.numero.trim()} onClick={submit}>Enregistrer</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Bâtiment" hint="Vide s’il n’y en a qu’un" value={f.batiment} onChange={set('batiment')} />
        <Input label="Numéro / lot" required value={f.numero} onChange={set('numero')} />
        <Input label="Étage" value={f.etage} onChange={set('etage')} />
        <Input label="Type" placeholder="T3, local, parking…" value={f.type} onChange={set('type')} />
        <Input label="Surface (m²)" inputMode="decimal" value={f.surface} onChange={set('surface')} />
        <label className="flex items-center gap-2 self-end pb-3 text-sm">
          <input type="checkbox" checked={f.partieCommune} onChange={(e) => setF({ ...f, partieCommune: e.target.checked })} /> Partie commune
        </label>
        <div className="sm:col-span-2"><Textarea label="Notes" rows={2} value={f.notes} onChange={set('notes')} /></div>
      </div>
    </Modal>
  );
}

const MODELE = 'batiment;numero;etage;type;surface;partie commune;notes\nA;101;1;T3;64,5;non;\nA;Hall;0;;;oui;Hall d’entrée\n';

function ImportModal({ chantierId, onClose }: { chantierId: number; onClose: () => void }) {
  const imp = useImportLogements(chantierId);
  const [csv, setCsv] = useState('');
  const [nom, setNom] = useState('');
  const [apercu, setApercu] = useState<ImportRapport | null>(null);
  const lire = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 95_000) return toast.error('Fichier trop gros (95 Ko au plus) : découpez-le.');
    const buf = await file.arrayBuffer();
    // Excel FR saves in Windows-1252 unless "CSV UTF-8" is chosen: try UTF-8 first
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
    setCsv(t);
    setNom(file.name);
    setApercu(null);
  };
  const run = (simulation: boolean) =>
    imp.mutate({ csv, simulation }, {
      onSuccess: (r) => {
        if (simulation) setApercu(r);
        else { toast.success(`${r.crees} logement(s) créé(s), ${r.misAJour} mis à jour${r.erreurs.length ? `, ${r.erreurs.length} ligne(s) ignorée(s)` : ''}`); onClose(); }
      },
      onError: (e) => toast.error(errorMessage(e)),
    });
  const modele = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + MODELE], { type: 'text/csv;charset=utf-8' }));
    a.download = 'modele-logements.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <Modal open onClose={onClose} title="Importer des logements (CSV)"
      footer={<>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        <Button variant="outline" disabled={!csv} loading={imp.isPending && !apercu} onClick={() => run(true)}>Vérifier</Button>
        <Button disabled={!apercu || apercu.crees + apercu.misAJour === 0} loading={imp.isPending && !!apercu} onClick={() => run(false)}>Importer</Button>
      </>}>
      <div className="space-y-4 text-sm">
        <p>Colonnes reconnues : <b>batiment, numero</b> (ou lot), etage, type, surface, partie commune (oui/non), notes. Séparateur « ; » ou « , ». Une ligne dont le bâtiment et le numéro existent déjà met le logement à jour au lieu de créer un doublon.</p>
        <button type="button" className="text-blue-600 hover:underline" onClick={modele}>Télécharger un modèle</button>
        <input type="file" accept=".csv,text/csv" onChange={(e) => lire(e.target.files?.[0])} />
        {nom && <p className="text-slate-500">{nom}</p>}
        {apercu && (
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p>{apercu.lignes} ligne(s) : <b>{apercu.crees}</b> à créer, <b>{apercu.misAJour}</b> à mettre à jour, <b>{apercu.erreurs.length}</b> en erreur.</p>
            {apercu.erreurs.length > 0 && (
              <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-red-700 dark:text-red-300">
                {apercu.erreurs.map((e) => <li key={e.ligne}>Ligne {e.ligne} : {e.message}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
