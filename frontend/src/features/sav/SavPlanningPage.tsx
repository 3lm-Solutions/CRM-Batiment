import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, ErrorState, Input, Loading, Modal, PageHeader, Select, Tabs, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { formatDate, fullName } from '@/lib/format';
import { useAuth } from '../auth/auth-context';
import {
  ABSENCE_TYPES,
  COMPETENCES,
  type MembreEquipe,
  type PlanningIntervention,
  useAjouterAbsence,
  useEquipe,
  usePlanning,
  useProfilTechnicien,
  useSupprimerAbsence,
} from './planning-api';

type Vue = 'jour' | 'semaine' | 'mois';
const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const heure = (s: string) => new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const lundi = (d: Date) => new Date(minuit(d).getTime() - ((d.getDay() + 6) % 7) * DAY);

function periode(vue: Vue, ref: Date): [Date, Date] {
  if (vue === 'jour') return [minuit(ref), new Date(minuit(ref).getTime() + DAY)];
  if (vue === 'semaine') return [lundi(ref), new Date(lundi(ref).getTime() + 7 * DAY)];
  // Month: whole weeks around it, so the grid starts on a Monday
  const debut = lundi(new Date(ref.getFullYear(), ref.getMonth(), 1));
  const finMois = new Date(ref.getFullYear(), ref.getMonth() + 1, 1);
  const fin = new Date(lundi(new Date(finMois.getTime() - 1)).getTime() + 7 * DAY);
  return [debut, fin];
}

function decaler(vue: Vue, ref: Date, sens: 1 | -1) {
  if (vue === 'jour') return new Date(ref.getTime() + sens * DAY);
  if (vue === 'semaine') return new Date(ref.getTime() + sens * 7 * DAY);
  return new Date(ref.getFullYear(), ref.getMonth() + sens, 1);
}

const TONES: Record<PlanningIntervention['statut'], string> = {
  PLANIFIEE: 'border-l-blue-500 bg-blue-50 dark:bg-blue-950/40',
  EN_COURS: 'border-l-orange-500 bg-orange-50 dark:bg-orange-950/40',
  REALISEE: 'border-l-green-500 bg-green-50 dark:bg-green-950/40',
  ANNULEE: 'border-l-slate-400 bg-slate-100 line-through opacity-60 dark:bg-slate-800',
};

/** CDC SAV 4.5: the technicians' calendar (day / week / month), absences, overloads; and the team's skills. */
export function SavPlanningPage() {
  const { hasRole } = useAuth();
  const planificateur = hasRole('ADMIN', 'TECHNICO', 'ASSISTANTE', 'RESPONSABLE_SAV');
  const [onglet, setOnglet] = useState<'planning' | 'equipe'>('planning');
  return (
    <div>
      <PageHeader title="Planning SAV" description="Interventions des techniciens, absences et compétences" />
      <Tabs
        tabs={[{ value: 'planning', label: 'Calendrier' }, { value: 'equipe', label: 'Équipe et compétences' }]}
        value={onglet}
        onChange={setOnglet}
      />
      {onglet === 'planning' ? <Calendrier /> : <Equipe editable={planificateur} />}
    </div>
  );
}

function Calendrier() {
  const [vue, setVue] = useState<Vue>('semaine');
  const [ref, setRef] = useState(() => new Date());
  const [technicienId, setTechnicienId] = useState('');
  const [debut, fin] = useMemo(() => periode(vue, ref), [vue, ref]);
  const q = usePlanning(debut, fin, technicienId ? Number(technicienId) : undefined);

  const jours = useMemo(() => {
    const out: Date[] = [];
    for (let t = debut.getTime(); t < fin.getTime(); t += DAY) out.push(new Date(t));
    return out;
  }, [debut, fin]);

  const titre =
    vue === 'mois'
      ? ref.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
      : vue === 'jour'
        ? ref.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : `Semaine du ${formatDate(debut.toISOString())}`;

  const data = q.data;
  const duJour = (d: Date) => {
    const k = iso(d);
    return {
      interventions: (data?.interventions ?? []).filter((i) => iso(new Date(i.debut)) === k),
      absences: (data?.absences ?? []).filter((a) => new Date(a.debut) < new Date(d.getTime() + DAY) && new Date(a.fin) > d),
      surcharge: (data?.surcharges ?? []).filter((s) => s.jour === k),
    };
  };

  return (
    <Card className="p-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setRef(decaler(vue, ref, -1))} aria-label="Précédent"><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="outline" size="sm" onClick={() => setRef(new Date())}>Aujourd’hui</Button>
        <Button variant="outline" size="sm" onClick={() => setRef(decaler(vue, ref, 1))} aria-label="Suivant"><ChevronRight className="h-4 w-4" /></Button>
        <h2 className="ml-2 text-lg font-semibold capitalize">{titre}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="w-56">
            <Select
              placeholder="Tous les techniciens"
              options={(data?.techniciens ?? []).map((t) => ({ value: t.id, label: fullName(t) }))}
              value={technicienId}
              onChange={(e) => setTechnicienId(e.target.value)}
            />
          </div>
          {(['jour', 'semaine', 'mois'] as Vue[]).map((v) => (
            <Button key={v} size="sm" variant={vue === v ? 'primary' : 'outline'} onClick={() => setVue(v)}>
              {v === 'jour' ? 'Jour' : v === 'semaine' ? 'Semaine' : 'Mois'}
            </Button>
          ))}
        </div>
      </div>

      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Loading />}

      {data && data.surcharges.length > 0 && (
        <p className="mb-3 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
          Surcharge : {data.surcharges.map((s) => `${fullName(data.techniciens.find((t) => t.id === s.technicienId) ?? { nom: '?', prenom: null })} le ${formatDate(s.jour)} (${s.interventions})`).join(', ')}.
        </p>
      )}

      {data && vue === 'mois' && (
        <div className="grid grid-cols-7 gap-1 text-xs">
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((j) => <div key={j} className="px-1 font-semibold text-slate-500">{j}</div>)}
          {jours.map((d) => {
            const j = duJour(d);
            const horsMois = d.getMonth() !== ref.getMonth();
            return (
              <button
                key={iso(d)}
                type="button"
                onClick={() => { setRef(d); setVue('jour'); }}
                className={`min-h-24 rounded-lg border p-1 text-left align-top transition hover:shadow ${horsMois ? 'opacity-40' : ''} ${j.surcharge.length ? 'border-orange-400' : 'border-slate-200 dark:border-slate-800'}`}
              >
                <div className="font-semibold">{d.getDate()}</div>
                {j.interventions.slice(0, 3).map((i) => (
                  <div key={i.id} className={`mt-0.5 truncate rounded border-l-4 px-1 ${TONES[i.statut]}`}>{heure(i.debut)} {i.ticket.reference}</div>
                ))}
                {j.interventions.length > 3 && <div className="text-slate-500">+{j.interventions.length - 3}</div>}
                {j.absences.length > 0 && <div className="mt-0.5 truncate text-slate-500">🚫 {j.absences.map((a) => a.user?.prenom ?? a.user?.nom).join(', ')}</div>}
              </button>
            );
          })}
        </div>
      )}

      {data && vue !== 'mois' && (
        <div className={`grid gap-2 ${vue === 'semaine' ? 'md:grid-cols-7' : ''}`}>
          {jours.map((d) => {
            const j = duJour(d);
            return (
              <div key={iso(d)} className={`rounded-xl border p-2 ${j.surcharge.length ? 'border-orange-400' : 'border-slate-200 dark:border-slate-800'}`}>
                <div className="mb-2 text-sm font-semibold capitalize">{d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                {j.absences.map((a) => (
                  <div key={a.id} className="mb-1 rounded bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {fullName(a.user ?? { nom: '?', prenom: null })} — {ABSENCE_TYPES[a.type] ?? a.type}
                  </div>
                ))}
                {j.interventions.map((i) => (
                  <Link key={i.id} to={`/sav/${i.ticket.id}`} className={`mb-1 block rounded-lg border-l-4 px-2 py-1 text-xs hover:shadow ${TONES[i.statut]}`}>
                    <div className="font-semibold">{heure(i.debut)}–{heure(i.fin)} · {i.ticket.reference}</div>
                    <div className="truncate">{i.ticket.titre}</div>
                    <div className="truncate text-slate-500">
                      {i.technicien ? fullName(i.technicien) : i.ticket.sousTraitant?.nom ?? 'Technicien à désigner'}
                      {vue === 'jour' && i.ticket.chantier && ` · ${i.ticket.chantier.adresse}`}
                    </div>
                    {i.nbReports > 0 && <Badge tone="amber">Reportée ×{i.nbReports}</Badge>}
                  </Link>
                ))}
                {!j.interventions.length && !j.absences.length && <p className="text-xs text-slate-400">—</p>}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Equipe({ editable }: { editable: boolean }) {
  const q = useEquipe();
  const supprimer = useSupprimerAbsence();
  const [profil, setProfil] = useState<MembreEquipe | null>(null);
  const [absence, setAbsence] = useState<MembreEquipe | null>(null);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {q.data.map((t) => (
        <Card key={t.id} className="p-4">
          <CardHeader
            title={fullName(t)}
            description={`${t.role.replace('_', ' ').toLowerCase()} · ${t.chargeSemaine} intervention(s) cette semaine`}
            actions={editable && (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setProfil(t)}>Compétences</Button>
                <Button size="sm" variant="outline" onClick={() => setAbsence(t)}>Absence</Button>
              </div>
            )}
          />
          <dl className="mt-3 space-y-2 text-sm">
            <Ligne label="Compétences" valeurs={t.competences} />
            <Ligne label="Habilitations" valeurs={t.habilitations} />
            <Ligne label="Zones (départements)" valeurs={t.zones} />
          </dl>
          {t.absences.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm">
              {t.absences.map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Badge tone="slate">{ABSENCE_TYPES[a.type] ?? a.type}</Badge>
                  du {formatDate(a.debut)} au {formatDate(a.fin)} {a.motif && `— ${a.motif}`}
                  {editable && (
                    <button type="button" className="ml-auto text-slate-400 hover:text-red-600" aria-label="Supprimer l’absence"
                      onClick={() => supprimer.mutate(a.id, { onError: (e) => toast.error(errorMessage(e)) })}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
      {profil && <ProfilModal t={profil} onClose={() => setProfil(null)} />}
      {absence && <AbsenceModal t={absence} onClose={() => setAbsence(null)} />}
    </div>
  );
}

function Ligne({ label, valeurs }: { label: string; valeurs: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <dt className="mr-1 text-slate-500">{label} :</dt>
      {valeurs.length ? valeurs.map((v) => <Badge key={v} tone="blue">{v}</Badge>) : <dd className="text-slate-400">—</dd>}
    </div>
  );
}

const liste = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function ProfilModal({ t, onClose }: { t: MembreEquipe; onClose: () => void }) {
  const save = useProfilTechnicien();
  const [competences, setCompetences] = useState<string[]>(t.competences);
  const [autres, setAutres] = useState(t.competences.filter((c) => !COMPETENCES.includes(c)).join(', '));
  const [habilitations, setHabilitations] = useState(t.habilitations.join(', '));
  const [zones, setZones] = useState(t.zones.join(', '));
  const toggle = (c: string) => setCompetences((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]));
  const submit = () =>
    save.mutate(
      { userId: t.id, competences: [...competences.filter((c) => COMPETENCES.includes(c)), ...liste(autres)], habilitations: liste(habilitations), zones: liste(zones) },
      { onSuccess: () => { toast.success('Profil enregistré'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  return (
    <Modal open onClose={onClose} title={`Compétences — ${fullName(t)}`}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={save.isPending} onClick={submit}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {COMPETENCES.map((c) => (
            <label key={c} className="flex items-center gap-1 text-sm">
              <input type="checkbox" checked={competences.includes(c)} onChange={() => toggle(c)} /> {c}
            </label>
          ))}
        </div>
        <Input label="Autres compétences" hint="Séparées par des virgules" value={autres} onChange={(e) => setAutres(e.target.value)} />
        <Input label="Habilitations" hint="Ex. : B1V, BR, travail en hauteur" value={habilitations} onChange={(e) => setHabilitations(e.target.value)} />
        <Input label="Zones d’intervention" hint="Départements séparés par des virgules : 75, 92, 93" value={zones} onChange={(e) => setZones(e.target.value)} />
      </div>
    </Modal>
  );
}

function AbsenceModal({ t, onClose }: { t: MembreEquipe; onClose: () => void }) {
  const add = useAjouterAbsence();
  const [debut, setDebut] = useState(iso(new Date()));
  const [fin, setFin] = useState(iso(new Date()));
  const [type, setType] = useState('CONGE');
  const [motif, setMotif] = useState('');
  const submit = () =>
    add.mutate(
      {
        userId: t.id,
        debut: new Date(`${debut}T00:00`).toISOString(),
        fin: new Date(new Date(`${fin}T00:00`).getTime() + DAY).toISOString(),
        type,
        motif: motif.trim() || undefined,
      },
      {
        onSuccess: (r) => {
          if (r.aDeplacer.length) toast.warning(`Absence enregistrée — ${r.aDeplacer.length} intervention(s) à replanifier : ${r.aDeplacer.map((x) => x.ticket.reference).join(', ')}`);
          else toast.success('Absence enregistrée');
          onClose();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  return (
    <Modal open onClose={onClose} title={`Absence — ${fullName(t)}`}
      footer={<><Button variant="outline" onClick={onClose}>Fermer</Button><Button loading={add.isPending} disabled={!debut || !fin || fin < debut} onClick={submit}>Enregistrer</Button></>}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Du" type="date" required value={debut} onChange={(e) => setDebut(e.target.value)} />
          <Input label="Au (inclus)" type="date" required value={fin} onChange={(e) => setFin(e.target.value)} />
        </div>
        <Select label="Type" options={Object.entries(ABSENCE_TYPES).map(([value, label]) => ({ value, label }))} value={type} onChange={(e) => setType(e.target.value)} />
        <Textarea label="Motif" rows={2} value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
    </Modal>
  );
}
