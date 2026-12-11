import { Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Card, CardHeader, ErrorState, Input, Loading, Modal, Select, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { fullName } from '@/lib/format';
import { logementLabel, useLogementOptions } from '../logements/api';
import { useUserOptions } from '../users/api';
import { CATEGORIES, type Equipement, type EquipementDetail, type Plan, useEquipements, useImportEquipements, useSaveEquipement, useSavePlan } from './api';
import { EquipementsTable } from './MaintenancePage';

const dateInput = (s: string | null | undefined) => (s ? s.slice(0, 10) : '');

/** Chantier tab « Équipements »: list, add, CSV import (CDC 15.2). */
export function EquipementsCard({ chantierId, canWrite }: { chantierId: number; canWrite: boolean }) {
  const q = useEquipements({ chantierId });
  const [edit, setEdit] = useState(false);
  const [importer, setImporter] = useState(false);
  return (
    <Card>
      <CardHeader
        title={`Équipements installés${q.data ? ` (${q.data.length})` : ''}`}
        description="Climatisation, chaudières, VMC, ascenseurs… et leur entretien"
        actions={canWrite && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" icon={<Upload className="h-4 w-4" />} onClick={() => setImporter(true)}>Importer CSV</Button>
            <Button size="sm" onClick={() => setEdit(true)}>Ajouter</Button>
          </div>
        )}
      />
      <div className="p-4 pt-0">
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Loading />}
        {q.data && <EquipementsTable equipements={q.data} sansChantier />}
      </div>
      {edit && <EquipementModal chantierId={chantierId} onClose={() => setEdit(false)} />}
      {importer && <ImportEquipementsModal chantierId={chantierId} onClose={() => setImporter(false)} />}
    </Card>
  );
}

export function EquipementModal({ chantierId, equipement, onClose }: { chantierId: number; equipement?: Equipement | EquipementDetail; onClose: () => void }) {
  const save = useSaveEquipement();
  const logements = useLogementOptions(chantierId);
  const [f, setF] = useState({
    categorie: equipement?.categorie ?? 'Climatisation',
    marque: equipement?.marque ?? '',
    modele: equipement?.modele ?? '',
    numeroSerie: equipement?.numeroSerie ?? '',
    localisation: equipement?.localisation ?? '',
    logementId: equipement?.logement ? String(equipement.logement.id) : '',
    dateInstallation: dateInput(equipement?.dateInstallation),
    fournisseur: equipement?.fournisseur ?? '',
    garantieFin: dateInput(equipement?.garantieFin),
    dureeVieAnnees: equipement?.dureeVieAnnees ? String(equipement.dureeVieAnnees) : '',
    conditionsEntretien: equipement?.conditionsEntretien ?? '',
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const n = (s: string) => s.trim() || null;
  const submit = () =>
    save.mutate(
      {
        id: equipement?.id,
        ...(!equipement && { chantierId }),
        categorie: f.categorie.trim(),
        marque: n(f.marque),
        modele: n(f.modele),
        numeroSerie: n(f.numeroSerie),
        localisation: n(f.localisation),
        logementId: f.logementId ? Number(f.logementId) : null,
        dateInstallation: f.dateInstallation || null,
        fournisseur: n(f.fournisseur),
        garantieFin: f.garantieFin || null,
        dureeVieAnnees: f.dureeVieAnnees ? Number(f.dureeVieAnnees) : null,
        conditionsEntretien: n(f.conditionsEntretien),
      },
      { onSuccess: () => { toast.success('Équipement enregistré'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open size="lg" onClose={onClose} title={equipement ? 'Modifier l’équipement' : 'Nouvel équipement'}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={save.isPending} disabled={f.categorie.trim().length < 2} onClick={submit}>Enregistrer</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Catégorie" options={[...new Set([...CATEGORIES, f.categorie])].map((c) => ({ value: c, label: c }))} value={f.categorie} onChange={set('categorie')} />
        <Input label="Marque" value={f.marque} onChange={set('marque')} />
        <Input label="Modèle" value={f.modele} onChange={set('modele')} />
        <Input label="N° de série" value={f.numeroSerie} onChange={set('numeroSerie')} />
        {!!logements.data?.length && <Select label="Logement" placeholder="Aucun / parties générales" options={logements.data.map((l) => ({ value: l.id, label: logementLabel(l) }))} value={f.logementId} onChange={set('logementId')} />}
        <Input label="Localisation" placeholder="Toiture, local technique…" value={f.localisation} onChange={set('localisation')} />
        <Input label="Date d’installation" type="date" value={f.dateInstallation} onChange={set('dateInstallation')} />
        <Input label="Fournisseur" value={f.fournisseur} onChange={set('fournisseur')} />
        <Input label="Fin de garantie constructeur" type="date" value={f.garantieFin} onChange={set('garantieFin')} />
        <Input label="Durée de vie (années)" inputMode="numeric" value={f.dureeVieAnnees} onChange={set('dureeVieAnnees')} />
        <div className="sm:col-span-2"><Textarea label="Conditions d’entretien" rows={2} value={f.conditionsEntretien} onChange={set('conditionsEntretien')} /></div>
      </div>
    </Modal>
  );
}

export function PlanModal({ equipementId, plan, onClose }: { equipementId: number; plan?: Plan; onClose: () => void }) {
  const save = useSavePlan();
  const techs = useUserOptions(['RESPONSABLE_SAV', 'AGENT_SAV', 'CHEF_CHANTIER'], true);
  const [f, setF] = useState({
    libelle: plan?.libelle ?? 'Entretien annuel',
    periodiciteMois: String(plan?.periodiciteMois ?? 12),
    prochaineEcheance: dateInput(plan?.prochaineEcheance),
    checklist: (plan?.checklist ?? []).join('\n'),
    technicienId: plan?.technicien ? String(plan.technicien.id) : '',
    contratReference: plan?.contratReference ?? '',
    contratFin: dateInput(plan?.contratFin),
    delaiPrevenanceJours: String(plan?.delaiPrevenanceJours ?? 15),
    toleranceJours: String(plan?.toleranceJours ?? 7),
    validationRequise: plan?.validationRequise ?? true,
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = () =>
    save.mutate(
      {
        id: plan?.id,
        equipementId,
        libelle: f.libelle.trim(),
        periodiciteMois: Number(f.periodiciteMois),
        prochaineEcheance: new Date(`${f.prochaineEcheance}T08:00`).toISOString(),
        checklist: f.checklist.split('\n').map((x) => x.trim()).filter(Boolean),
        technicienId: f.technicienId ? Number(f.technicienId) : null,
        contratReference: f.contratReference.trim() || null,
        contratFin: f.contratFin || null,
        delaiPrevenanceJours: Number(f.delaiPrevenanceJours),
        toleranceJours: Number(f.toleranceJours),
        validationRequise: f.validationRequise,
      },
      { onSuccess: () => { toast.success('Plan enregistré'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open size="lg" onClose={onClose} title={plan ? 'Modifier le plan' : 'Nouveau plan de maintenance'}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={save.isPending} disabled={!f.libelle.trim() || !f.prochaineEcheance || Number(f.periodiciteMois) < 1} onClick={submit}>Enregistrer</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Libellé" required value={f.libelle} onChange={set('libelle')} />
        <Select label="Périodicité" options={[1, 3, 6, 12, 24].map((m) => ({ value: m, label: m === 12 ? 'Annuelle' : m === 24 ? 'Tous les 2 ans' : `Tous les ${m} mois` }))} value={f.periodiciteMois} onChange={set('periodiciteMois')} />
        <Input label="Prochaine échéance" type="date" required value={f.prochaineEcheance} onChange={set('prochaineEcheance')} />
        <Select label="Technicien interne" placeholder="Aucun / prestataire" options={(techs.data ?? []).map((u) => ({ value: u.id, label: fullName(u) }))} value={f.technicienId} onChange={set('technicienId')} />
        <Input label="Ordre créé … jours avant" inputMode="numeric" value={f.delaiPrevenanceJours} onChange={set('delaiPrevenanceJours')} />
        <Input label="Tolérance de retard (jours)" inputMode="numeric" value={f.toleranceJours} onChange={set('toleranceJours')} />
        <Input label="Référence du contrat" value={f.contratReference} onChange={set('contratReference')} />
        <Input label="Fin du contrat" type="date" value={f.contratFin} onChange={set('contratFin')} />
        <div className="sm:col-span-2"><Textarea label="Checklist" hint="Un point par ligne : il devra être coché (ou justifié) à chaque passage" rows={4} value={f.checklist} onChange={set('checklist')} /></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={f.validationRequise} onChange={(e) => setF({ ...f, validationRequise: e.target.checked })} /> Chaque ordre généré doit être validé avant planification
        </label>
      </div>
    </Modal>
  );
}

function ImportEquipementsModal({ chantierId, onClose }: { chantierId: number; onClose: () => void }) {
  const imp = useImportEquipements(chantierId);
  const [csv, setCsv] = useState('');
  const [apercu, setApercu] = useState<{ lignes: number; crees: number; misAJour: number; erreurs: { ligne: number; message: string }[] } | null>(null);
  const lire = async (file?: File) => {
    if (!file) return;
    if (file.size > 95_000) return toast.error('Fichier trop gros (95 Ko au plus).');
    const buf = await file.arrayBuffer();
    let t = new TextDecoder('utf-8').decode(buf);
    if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
    setCsv(t);
    setApercu(null);
  };
  const run = (simulation: boolean) =>
    imp.mutate({ csv, simulation }, {
      onSuccess: (r) => (simulation ? setApercu(r) : (toast.success(`${r.crees} créé(s), ${r.misAJour} mis à jour`), onClose())),
      onError: (e) => toast.error(errorMessage(e)),
    });
  return (
    <Modal open onClose={onClose} title="Importer des équipements (CSV)"
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button>
        <Button variant="outline" disabled={!csv} onClick={() => run(true)}>Vérifier</Button>
        <Button disabled={!apercu || apercu.crees + apercu.misAJour === 0} loading={imp.isPending} onClick={() => run(false)}>Importer</Button></>}>
      <div className="space-y-4 text-sm">
        <p>Colonnes : <b>categorie</b>, marque, modele, numero serie, reference, localisation, batiment + numero (le logement), date installation (JJ/MM/AAAA), fournisseur, garantie fin, duree vie. Un n° de série déjà connu sur ce chantier met l’équipement à jour.</p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => lire(e.target.files?.[0])} />
        {apercu && (
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p>{apercu.lignes} ligne(s) : <b>{apercu.crees}</b> à créer, <b>{apercu.misAJour}</b> à mettre à jour, <b>{apercu.erreurs.length}</b> en erreur.</p>
            {apercu.erreurs.length > 0 && <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-red-700">{apercu.erreurs.map((e) => <li key={e.ligne}>Ligne {e.ligne} : {e.message}</li>)}</ul>}
          </div>
        )}
      </div>
    </Modal>
  );
}
