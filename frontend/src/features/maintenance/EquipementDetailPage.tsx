import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, ErrorState, Loading, PageHeader } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { formatDate, fullName } from '@/lib/format';
import { useAuth } from '../auth/auth-context';
import { equipementLabel, type Plan, PLAN_STATUTS, useEquipement, useSavePlan } from './api';
import { EquipementModal, PlanModal } from './EquipementForms';
import { OrdresTable } from './MaintenancePage';

/** CDC SAV 15: one equipment, its plans, its maintenance history and its SAV tickets. */
export function EquipementDetailPage() {
  const id = Number(useParams().id);
  const q = useEquipement(id);
  const { hasRole } = useAuth();
  const gestion = hasRole('ADMIN', 'TECHNICO', 'ASSISTANTE', 'RESPONSABLE_SAV');
  const ecriture = gestion || hasRole('AGENT_SAV');
  const statutPlan = useSavePlan();
  const [edit, setEdit] = useState(false);
  const [plan, setPlan] = useState<Plan | 'new' | null>(null);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const e = q.data;
  const changer = (p: Plan, statut: string) =>
    statutPlan.mutate({ id: p.id, statut }, { onSuccess: () => toast.success('Plan mis à jour'), onError: (err) => toast.error(errorMessage(err)) });

  return (
    <div className="space-y-6">
      <PageHeader
        title={equipementLabel(e)}
        description={<>Chantier <Link className="text-blue-600 hover:underline" to={`/chantiers/${e.chantier.id}`}>{e.chantier.reference}</Link> · {e.chantier.adresse} · {fullName(e.chantier.client)}</>}
        actions={ecriture && <Button variant="outline" onClick={() => setEdit(true)}>Modifier</Button>}
      />
      <Card className="p-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            ['N° de série', e.numeroSerie],
            ['Référence', e.reference],
            ['Logement', e.logement ? `${e.logement.batiment ? `Bât. ${e.logement.batiment} · ` : ''}${e.logement.numero}` : null],
            ['Localisation', e.localisation],
            ['Installation', e.dateInstallation && formatDate(e.dateInstallation)],
            ['Fournisseur', e.fournisseur],
            ['Fin de garantie', e.garantieFin && formatDate(e.garantieFin)],
            ['Durée de vie', e.dureeVieAnnees && `${e.dureeVieAnnees} ans`],
            ['Entretien', e.conditionsEntretien],
          ].map(([k, v]) => (
            <div key={k as string}><dt className="text-slate-500">{k}</dt><dd>{v || '—'}</dd></div>
          ))}
        </dl>
      </Card>

      <Card>
        <CardHeader title="Plans de maintenance" actions={gestion && <Button size="sm" onClick={() => setPlan('new')}>Nouveau plan</Button>} />
        <div className="space-y-3 p-4 pt-0">
          {!e.plans.length && <p className="text-sm text-slate-500">Aucun plan : l’équipement n’est pas entretenu de façon programmée.</p>}
          {e.plans.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <b>{p.libelle}</b>
                <Badge tone={PLAN_STATUTS[p.statut]?.[1] ?? 'slate'}>{PLAN_STATUTS[p.statut]?.[0] ?? p.statut}</Badge>
                <span className="text-slate-500">tous les {p.periodiciteMois} mois · prochaine échéance {formatDate(p.prochaineEcheance)}</span>
                {gestion && (
                  <div className="ml-auto flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => setPlan(p)}>Modifier</Button>
                    {p.statut === 'ACTIF' ? <Button size="sm" variant="outline" onClick={() => changer(p, 'SUSPENDU')}>Suspendre</Button> : <Button size="sm" variant="outline" onClick={() => changer(p, 'ACTIF')}>Réactiver</Button>}
                  </div>
                )}
              </div>
              <div className="mt-1 text-slate-500">
                {p.technicien ? `Technicien : ${fullName(p.technicien)}` : p.sousTraitant ? `Prestataire : ${p.sousTraitant.nom}` : 'Intervenant à désigner'}
                {p.contratReference && ` · contrat ${p.contratReference}`}{p.contratFin && ` jusqu’au ${formatDate(p.contratFin)}`}
              </div>
              {p.checklist.length > 0 && <ul className="mt-2 list-disc pl-5">{p.checklist.map((c) => <li key={c}>{c}</li>)}</ul>}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Historique de maintenance" />
        <div className="p-4 pt-0"><OrdresTable ordres={e.ordres.map((o) => ({ ...o, enRetard: false }))} sansEquipement /></div>
      </Card>

      <Card>
        <CardHeader title="Tickets SAV de cet équipement" />
        <ul className="space-y-1 p-4 pt-0 text-sm">
          {!e.savTickets.length && <li className="text-slate-500">Aucun ticket.</li>}
          {e.savTickets.map((t) => (
            <li key={t.id}><Link className="text-blue-600 hover:underline" to={`/sav/${t.id}`}>{t.reference}</Link> — {t.titre} <span className="text-slate-500">({formatDate(t.createdAt)})</span></li>
          ))}
        </ul>
      </Card>

      {edit && <EquipementModal chantierId={e.chantierId} equipement={e} onClose={() => setEdit(false)} />}
      {plan && <PlanModal equipementId={e.id} plan={plan === 'new' ? undefined : plan} onClose={() => setPlan(null)} />}
    </div>
  );
}
