import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Card, CardHeader, ErrorState, Loading, Select } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useChantiers } from '../chantiers/api';
import { useUserOptions } from '../users/api';
import { SAV_CATEGORIES } from './api';

interface Indicateurs {
  kpis: { tickets: number; delaiPriseEnChargeHeures: number | null; tauxResolution: number | null; tauxReouverture: number | null; tauxRespectRdv: number | null; tauxReponseEnquete: number | null; satisfactionMoyenne: number | null };
  interventions: { planifiees: number; enCours: number; realisees: number; annulees: number; reportees: number; dureeMoyenneHeures: number | null };
  satisfactionParChantier: { id: number; reference: string; reponses: number; moyenne: number | null }[];
  parTechnicien: { id: number; nom: string; realisees: number; reportees: number; annulees: number }[];
  sousTraitants: { id: number; nom: string; missions: number; delaiAcceptationHeures: number | null; tauxRefus: number | null; tauxReprise: number | null; tauxPremierPassage: number | null }[];
}

const f = (n: number | null, suffixe = '') => (n === null ? '—' : `${String(n).replace('.', ',')}${suffixe}`);

function Mini({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

/** CDC SAV 7: complementary indicators, filters (chantier, technician, category), Excel and print. */
export function SavIndicateursCard({ jours }: { jours: number }) {
  const [technicienId, setTechnicienId] = useState('');
  const [categorie, setCategorie] = useState('');
  const [chantierId, setChantierId] = useState('');
  const chantiers = useChantiers({ page: 1, limit: 100 });
  const techs = useUserOptions(['RESPONSABLE_SAV', 'AGENT_SAV', 'CHEF_CHANTIER'], true);
  const params = { jours, technicienId: technicienId || undefined, categorie: categorie || undefined, chantierId: chantierId || undefined };
  const q = useQuery({ queryKey: ['sav-indicateurs', params], queryFn: async () => (await api.get<Indicateurs>('/sav-indicateurs', { params })).data });
  const [dl, setDl] = useState(false);
  const excel = async () => {
    setDl(true);
    try {
      const r = await api.get<Blob>('/sav-indicateurs/export.xls', { params, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `indicateurs-sav-${new Date().toISOString().slice(0, 10)}.xls`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setDl(false);
    }
  };
  const d = q.data;
  return (
    <Card className="print:shadow-none">
      <CardHeader
        title="Indicateurs détaillés"
        description="Prise en charge, réouvertures, rendez-vous, enquêtes, sous-traitants"
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Select aria-label="Chantier" containerClassName="w-52" placeholder="Tous les chantiers" options={(chantiers.data?.data ?? []).map((c) => ({ value: c.id, label: `${c.reference} — ${c.adresse}` }))} value={chantierId} onChange={(e) => setChantierId(e.target.value)} />
            <Select aria-label="Technicien" containerClassName="w-44" placeholder="Tous les techniciens" options={(techs.data ?? []).map((u) => ({ value: u.id, label: [u.prenom, u.nom].filter(Boolean).join(' ') }))} value={technicienId} onChange={(e) => setTechnicienId(e.target.value)} />
            <Select aria-label="Catégorie" containerClassName="w-44" placeholder="Toutes catégories" options={Object.entries(SAV_CATEGORIES).map(([value, label]) => ({ value, label }))} value={categorie} onChange={(e) => setCategorie(e.target.value)} />
            <Button variant="outline" icon={<Download className="size-4" />} loading={dl} onClick={() => void excel()}>Excel</Button>
            <Button variant="outline" icon={<Printer className="size-4" />} onClick={() => window.print()}>PDF</Button>
          </div>
        }
      />
      <div className="space-y-6 p-4 pt-0">
        {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading && <Loading />}
        {d && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
              <Mini label="Tickets" value={d.kpis.tickets} />
              <Mini label="1re prise en charge" value={f(d.kpis.delaiPriseEnChargeHeures, ' h')} />
              <Mini label="Résolution" value={f(d.kpis.tauxResolution, ' %')} />
              <Mini label="Réouverture" value={f(d.kpis.tauxReouverture, ' %')} />
              <Mini label="RDV respectés" value={f(d.kpis.tauxRespectRdv, ' %')} />
              <Mini label="Réponse enquêtes" value={f(d.kpis.tauxReponseEnquete, ' %')} />
              <Mini label="Satisfaction" value={f(d.kpis.satisfactionMoyenne, '/5')} />
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <Mini label="Interventions planifiées" value={d.interventions.planifiees} />
              <Mini label="En cours" value={d.interventions.enCours} />
              <Mini label="Réalisées" value={d.interventions.realisees} />
              <Mini label="Annulées" value={d.interventions.annulees} />
              <Mini label="Reportées" value={d.interventions.reportees} />
              <Mini label="Durée moyenne" value={f(d.interventions.dureeMoyenneHeures, ' h')} />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Tableau titre="Sous-traitants" entetes={['Sous-traitant', 'Missions', 'Acceptation', 'Refus', 'Reprises', '1er passage']}
                lignes={d.sousTraitants.map((s) => [s.nom, s.missions, f(s.delaiAcceptationHeures, ' h'), f(s.tauxRefus, ' %'), f(s.tauxReprise, ' %'), f(s.tauxPremierPassage, ' %')])} />
              <Tableau titre="Techniciens" entetes={['Technicien', 'Réalisées', 'Reportées', 'Annulées']}
                lignes={d.parTechnicien.map((t) => [t.nom, t.realisees, t.reportees, t.annulees])} />
              <Tableau titre="Satisfaction par chantier (les moins bons d’abord)" entetes={['Chantier', 'Réponses', 'Moyenne']}
                lignes={d.satisfactionParChantier.map((c) => [c.reference, c.reponses, f(c.moyenne, '/5')])} />
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function Tableau({ titre, entetes, lignes }: { titre: string; entetes: string[]; lignes: (string | number)[][] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{titre}</h3>
      {!lignes.length ? (
        <p className="text-sm text-slate-500">Aucune donnée sur la période.</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500"><tr>{entetes.map((e) => <th key={e} className="py-1">{e}</th>)}</tr></thead>
          <tbody>{lignes.map((l, i) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800">{l.map((c, j) => <td key={j} className="py-1">{c}</td>)}</tr>)}</tbody>
        </table>
      )}
    </div>
  );
}
