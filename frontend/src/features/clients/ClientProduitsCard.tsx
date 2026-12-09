import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, Modal, Select } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

export interface ClientProduit {
  id: number;
  prestation: { id: number; nom: string };
  sousTraitant: { id: number; nom: string } | null;
  chantier: { id: number; reference: string; adresse: string } | null;
}

interface ProduitOptions {
  prestations: { id: number; nom: string }[];
  sousTraitants: { id: number; nom: string; avecPortail: boolean }[];
}

export const useClientProduits = (clientId: number | null | undefined) =>
  useQuery({
    queryKey: ['clients', clientId, 'produits'],
    enabled: !!clientId,
    queryFn: async () => (await api.get<ClientProduit[]>(`/clients/${clientId}/produits`)).data,
  });

const NOTRE_ENTREPRISE = '';

/** The products of the client (catalogue prestations) and who made each: a claim is routed to its producer. */
export function ClientProduitsCard({
  clientId,
  chantiers,
  canWrite,
}: {
  clientId: number;
  chantiers: { id: number; reference: string; adresse: string }[];
  canWrite: boolean;
}) {
  const qc = useQueryClient();
  const produits = useClientProduits(clientId);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ prestationId: '', sousTraitantId: NOTRE_ENTREPRISE, chantierId: '' });
  const options = useQuery({
    queryKey: ['clients', 'produits', 'options'],
    enabled: adding,
    queryFn: async () => (await api.get<ProduitOptions>(`/clients/${clientId}/produits/options`)).data,
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['clients', clientId, 'produits'] });
  const add = useMutation({
    mutationFn: async () =>
      api.post(`/clients/${clientId}/produits`, {
        prestationId: Number(form.prestationId),
        sousTraitantId: form.sousTraitantId ? Number(form.sousTraitantId) : undefined,
        chantierId: form.chantierId ? Number(form.chantierId) : undefined,
      }),
    onSuccess: () => {
      toast.success('Produit ajouté');
      setAdding(false);
      setForm({ prestationId: '', sousTraitantId: NOTRE_ENTREPRISE, chantierId: '' });
      void invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/clients/${clientId}/produits/${id}`),
    onSuccess: () => void invalidate(),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const st = options.data?.sousTraitants.find((s) => String(s.id) === form.sousTraitantId);

  return (
    <Card>
      <CardHeader
        title="Produits"
        description="Ce que le client possède, et qui l’a produit : une réclamation SAV est confiée au producteur"
        actions={canWrite && <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Ajouter</Button>}
      />
      {produits.isPending ? (
        <p className="p-5 text-sm text-slate-500">Chargement…</p>
      ) : !produits.data?.length ? (
        <p className="p-5 text-sm text-slate-500">Aucun produit enregistré.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {produits.data.map((p) => (
            <li key={p.id} className="flex items-start gap-3 px-5 py-3 text-sm">
              <Package className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.prestation.nom}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  {p.sousTraitant ? <Badge tone="violet">{p.sousTraitant.nom}</Badge> : <Badge>Notre entreprise</Badge>}
                  {p.chantier && <span>Chantier {p.chantier.reference}</span>}
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  aria-label={`Retirer ${p.prestation.nom}`}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                  onClick={() => remove.mutate(p.id)}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Ajouter un produit"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdding(false)}>Annuler</Button>
            <Button loading={add.isPending} disabled={!form.prestationId} onClick={() => add.mutate()}>Ajouter</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Produit (prestation du catalogue)"
            required
            placeholder={options.isPending ? 'Chargement…' : 'Choisir…'}
            options={(options.data?.prestations ?? []).map((p) => ({ value: p.id, label: p.nom }))}
            value={form.prestationId}
            onChange={(e) => setForm({ ...form, prestationId: e.target.value })}
          />
          <Select
            label="Producteur"
            options={[
              { value: NOTRE_ENTREPRISE, label: 'Notre entreprise' },
              ...(options.data?.sousTraitants ?? []).map((s) => ({ value: s.id, label: `${s.nom} (sous-traitant)` })),
            ]}
            value={form.sousTraitantId}
            hint={
              st
                ? st.avecPortail
                  ? 'Les tickets SAV de ce produit lui seront envoyés (portail + email).'
                  : 'Ce sous-traitant n’a pas de compte portail : ses tickets iront au responsable SAV avec une alerte.'
                : 'Les tickets SAV suivront le circuit habituel (responsable SAV → agent).'
            }
            onChange={(e) => setForm({ ...form, sousTraitantId: e.target.value })}
          />
          <Select
            label="Chantier (facultatif)"
            placeholder="Aucun"
            options={chantiers.map((c) => ({ value: c.id, label: `${c.reference} — ${c.adresse}` }))}
            value={form.chantierId}
            onChange={(e) => setForm({ ...form, chantierId: e.target.value })}
          />
        </div>
      </Modal>
    </Card>
  );
}
