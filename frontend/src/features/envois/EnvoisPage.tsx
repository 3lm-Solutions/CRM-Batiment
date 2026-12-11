import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, ErrorState, Input, Loading, PageHeader, Pagination, Select, Tabs, Textarea, type Tone } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useAuth } from '../auth/auth-context';

interface Envoi {
  id: number;
  canal: 'EMAIL' | 'WHATSAPP';
  destinataire: string;
  evenement: string | null;
  sujet: string | null;
  statut: string;
  erreur: string | null;
  tentatives: number;
  ticketId: number | null;
  createdAt: string;
}
interface EnvoisResponse {
  data: Envoi[];
  meta: { total: number; page: number; limit: number; totalPages: number };
  parStatut: Record<string, number>;
  whatsappConfigure: boolean;
}
interface Modele { code: string; evenement: string; variables: string[]; templateParDefaut: string; template: string; langue: string; personnalise: boolean }

const STATUTS: Record<string, [string, Tone]> = {
  ENVOYE: ['Envoyé', 'green'],
  ECHEC: ['Échec', 'red'],
  NON_CONFIGURE: ['Non configuré', 'slate'],
  SANS_CONSENTEMENT: ['Sans consentement', 'amber'],
};

/** CDC SAV 4.9 / 6: history of the messages sent to clients, retries, WhatsApp templates. */
export function EnvoisPage() {
  const [onglet, setOnglet] = useState<'historique' | 'modeles' | 'emails'>('historique');
  return (
    <div>
      <PageHeader title="Envois aux clients" description="Emails et messages WhatsApp : statut, erreurs, relances" />
      <Tabs tabs={[{ value: 'historique', label: 'Historique' }, { value: 'modeles', label: 'Modèles WhatsApp' }, { value: 'emails', label: 'Textes des emails' }]} value={onglet} onChange={setOnglet} />
      {onglet === 'historique' ? <Historique /> : onglet === 'modeles' ? <Modeles /> : <ModelesEmail />}
    </div>
  );
}

function Historique() {
  const qc = useQueryClient();
  const [f, setF] = useState({ canal: '', statut: '', search: '', page: 1 });
  const q = useQuery({
    queryKey: ['envois', f],
    queryFn: async () => (await api.get<EnvoisResponse>('/envois', { params: { canal: f.canal || undefined, statut: f.statut || undefined, search: f.search || undefined, page: f.page } })).data,
    placeholderData: keepPreviousData,
  });
  const renvoyer = useMutation({
    mutationFn: async (id: number) => (await api.post<{ ok: boolean }>(`/envois/${id}/renvoyer`)).data,
    onSuccess: (r) => {
      if (r.ok) toast.success('Renvoyé');
      else toast.error('Nouvel échec : voir l’erreur');
      void qc.invalidateQueries({ queryKey: ['envois'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Card className="p-4">
      {q.data && !q.data.whatsappConfigure && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          WhatsApp n’est pas configuré sur le serveur (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID) : les clients concernés reçoivent l’email à la place.
        </p>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        {q.data && Object.entries(STATUTS).map(([k, [label, tone]]) => (
          <button key={k} type="button" onClick={() => setF({ ...f, statut: f.statut === k ? '' : k, page: 1 })}>
            <Badge tone={f.statut === k ? tone : 'slate'}>{label} : {q.data.parStatut[k] ?? 0}</Badge>
          </button>
        ))}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Input placeholder="Destinataire, sujet, événement…" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value, page: 1 })} />
        <Select placeholder="Tous les canaux" options={[{ value: 'EMAIL', label: 'Email' }, { value: 'WHATSAPP', label: 'WhatsApp' }]} value={f.canal} onChange={(e) => setF({ ...f, canal: e.target.value, page: 1 })} />
      </div>
      {q.isError && <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Loading />}
      {q.data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-2">Date</th><th>Canal</th><th>Destinataire</th><th>Objet</th><th>Statut</th><th>Ticket</th><th /></tr>
              </thead>
              <tbody>
                {q.data.data.map((e) => (
                  <tr key={e.id} className="border-t border-slate-100 align-top dark:border-slate-800">
                    <td className="whitespace-nowrap py-2">{formatDateTime(e.createdAt)}</td>
                    <td>{e.canal === 'EMAIL' ? 'Email' : 'WhatsApp'}</td>
                    <td>{e.destinataire}</td>
                    <td>
                      <div>{e.sujet ?? e.evenement ?? '—'}</div>
                      {e.erreur && <div className="text-xs text-red-600">{e.erreur}</div>}
                    </td>
                    <td><Badge tone={STATUTS[e.statut]?.[1] ?? 'slate'}>{STATUTS[e.statut]?.[0] ?? e.statut}</Badge>{e.tentatives > 1 && <span className="ml-1 text-xs text-slate-500">×{e.tentatives}</span>}</td>
                    <td>{e.ticketId ? <Link className="text-blue-600 hover:underline" to={`/sav/${e.ticketId}`}>Voir</Link> : '—'}</td>
                    <td>
                      {e.statut === 'ECHEC' && (
                        <Button size="sm" variant="outline" icon={<RotateCw className="h-4 w-4" />} loading={renvoyer.isPending && renvoyer.variables === e.id} onClick={() => renvoyer.mutate(e.id)}>Renvoyer</Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!q.data.data.length && <tr><td colSpan={7} className="py-6 text-center text-slate-500">Aucun envoi.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pagination meta={q.data.meta} onPage={(page) => setF({ ...f, page })} />
        </>
      )}
    </Card>
  );
}

function Modeles() {
  const admin = useAuth().hasRole('ADMIN');
  const q = useQuery({ queryKey: ['envois', 'modeles'], queryFn: async () => (await api.get<Modele[]>('/envois/modeles')).data });
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        WhatsApp n’autorise que des <b>modèles approuvés par Meta</b> pour écrire à un client. Créez-les dans le WhatsApp Manager (catégorie « Utilitaire », langue français) avec les variables dans l’ordre indiqué, puis indiquez ici leur nom exact.
      </p>
      {q.data.map((m) => <ModeleCard key={m.code} m={m} editable={admin} />)}
    </div>
  );
}

function ModeleCard({ m, editable }: { m: Modele; editable: boolean }) {
  const qc = useQueryClient();
  const [template, setTemplate] = useState(m.template);
  const [langue, setLangue] = useState(m.langue);
  const save = useMutation({
    mutationFn: () => api.put(`/envois/modeles/${m.code}`, { sujet: template, corps: langue }),
    onSuccess: () => { toast.success('Modèle enregistré'); qc.invalidateQueries({ queryKey: ['envois', 'modeles'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Card>
      <CardHeader title={m.evenement} description={`Variables : ${m.variables.map((v, i) => `{{${i + 1}}} ${v}`).join(' · ')}`} />
      <div className="grid gap-3 p-4 pt-0 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
        <Input label="Nom du modèle Meta" hint={`Par défaut : ${m.templateParDefaut}`} value={template} disabled={!editable} onChange={(e) => setTemplate(e.target.value)} />
        <Input label="Langue" value={langue} disabled={!editable} onChange={(e) => setLangue(e.target.value)} />
        {editable && <Button loading={save.isPending} onClick={() => save.mutate()}>Enregistrer</Button>}
      </div>
    </Card>
  );
}

interface ModeleEmail { evenement: string; variables: string[]; sujet: string; corps: string; personnalise: boolean }

const LIBELLES: Record<string, string> = {
  SAV_CREE: 'Ticket SAV créé',
  SAV_SUIVI: 'Suivi du ticket (statut, réponse)',
  SAV_INTERVENTION: 'Intervention planifiée / reportée / annulée',
  SAV_ENQUETE: 'Enquête de satisfaction',
  MAINTENANCE_RAPPEL: 'Rappel de visite d’entretien',
};

/** CDC SAV 6: the company rewrites the email of an event; empty = the standard email. */
function ModelesEmail() {
  const admin = useAuth().hasRole('ADMIN');
  const q = useQuery({ queryKey: ['envois', 'modeles-email'], queryFn: async () => (await api.get<ModeleEmail[]>('/envois/modeles-email')).data });
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Sans texte personnalisé, l’email standard est envoyé. Écrivez <b>{'{{1}}'}</b>, <b>{'{{2}}'}</b>… pour insérer les variables ; une ligne vide commence un nouveau paragraphe.
      </p>
      {q.data.map((m) => <ModeleEmailCard key={m.evenement} m={m} editable={admin} />)}
    </div>
  );
}

function ModeleEmailCard({ m, editable }: { m: ModeleEmail; editable: boolean }) {
  const qc = useQueryClient();
  const [sujet, setSujet] = useState(m.sujet);
  const [corps, setCorps] = useState(m.corps);
  const done = (msg: string) => () => { toast.success(msg); qc.invalidateQueries({ queryKey: ['envois', 'modeles-email'] }); };
  const save = useMutation({
    mutationFn: () => api.put(`/envois/modeles-email/${m.evenement}`, { sujet, corps }),
    onSuccess: done('Texte enregistré'),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const reset = useMutation({
    mutationFn: () => api.delete(`/envois/modeles-email/${m.evenement}`),
    onSuccess: () => { setSujet(''); setCorps(''); done('Email standard rétabli')(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Card>
      <CardHeader title={<span>{LIBELLES[m.evenement] ?? m.evenement} {m.personnalise ? <Badge tone="blue">personnalisé</Badge> : <Badge>standard</Badge>}</span>}
        description={`Variables : ${m.variables.map((v, i) => `{{${i + 1}}} ${v}`).join(' · ')}`} />
      <div className="space-y-3 p-4 pt-0">
        <Input label="Objet" value={sujet} disabled={!editable} placeholder="Texte standard" onChange={(e) => setSujet(e.target.value)} />
        <Textarea label="Texte" rows={5} value={corps} disabled={!editable} placeholder="Texte standard" onChange={(e) => setCorps(e.target.value)} />
        {editable && (
          <div className="flex justify-end gap-2">
            {m.personnalise && <Button variant="outline" loading={reset.isPending} onClick={() => reset.mutate()}>Revenir au standard</Button>}
            <Button loading={save.isPending} disabled={!sujet.trim() || !corps.trim()} onClick={() => save.mutate()}>Enregistrer</Button>
          </div>
        )}
      </div>
    </Card>
  );
}
