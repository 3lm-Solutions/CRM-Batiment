import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Modal } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

interface Rapport { lignes: number; crees: number; ignores: number; erreurs: { ligne: number; message: string }[]; simulation: boolean }

const MODELE = 'client;adresse;description;chef;debut;fin;notes\nclient@exemple.fr;12 rue des Lilas, 69003 Lyon;Résidence Les Lilas;chef@exemple.fr;01/02/2027;30/11/2027;\n';

/** CDC SAV 4.3: import of job sites from a CSV (check first, then import). */
export function ChantiersImportModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const imp = useMutation({
    mutationFn: async ({ csv, simulation }: { csv: string; simulation: boolean }) =>
      (await api.post<Rapport>('/chantiers/import', { csv }, { params: { simulation: simulation ? 1 : undefined } })).data,
    onSuccess: (r) => { if (!r.simulation) qc.invalidateQueries({ queryKey: ['chantiers'] }); },
  });
  const [csv, setCsv] = useState('');
  const [nom, setNom] = useState('');
  const [apercu, setApercu] = useState<Rapport | null>(null);
  const lire = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 95_000) return toast.error('Fichier trop gros (95 Ko au plus) : découpez-le.');
    const buf = await file.arrayBuffer();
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
        else { toast.success(`${r.crees} chantier(s) créé(s)${r.ignores ? `, ${r.ignores} déjà existant(s)` : ''}${r.erreurs.length ? `, ${r.erreurs.length} ligne(s) en erreur` : ''}`); onClose(); }
      },
      onError: (e) => toast.error(errorMessage(e)),
    });
  const modele = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + MODELE], { type: 'text/csv;charset=utf-8' }));
    a.download = 'modele-chantiers.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <Modal open onClose={onClose} title="Importer des chantiers (CSV)"
      footer={<>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        <Button variant="outline" disabled={!csv} loading={imp.isPending && !apercu} onClick={() => run(true)}>Vérifier</Button>
        <Button disabled={!apercu || apercu.crees === 0} loading={imp.isPending && !!apercu} onClick={() => run(false)}>Importer</Button>
      </>}>
      <div className="space-y-4 text-sm">
        <p>Colonnes reconnues : <b>client</b> (email ou nom exact), <b>adresse</b>, description, chef (email), debut, fin (JJ/MM/AAAA), notes. Séparateur « ; » ou « , ». Un chantier qui existe déjà pour le même client et la même adresse n’est pas recréé.</p>
        <button type="button" className="text-blue-600 hover:underline" onClick={modele}>Télécharger un modèle</button>
        <input type="file" accept=".csv,text/csv" onChange={(e) => lire(e.target.files?.[0])} />
        {nom && <p className="text-slate-500">{nom}</p>}
        {apercu && (
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p>{apercu.lignes} ligne(s) : <b>{apercu.crees}</b> à créer, <b>{apercu.ignores}</b> déjà existant(s), <b>{apercu.erreurs.length}</b> en erreur.</p>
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
