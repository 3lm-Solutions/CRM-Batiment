import { Camera, CheckCircle2, FileText, Paperclip, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { AuthImage } from '@/components/files/AuthImage';
import { Badge, Button, Card, CardHeader, ConfirmDialog, Input, Modal, Select, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { openFichier, validateFile } from '@/lib/files';
import { formatDate, fromDateInput, fullName, toDateInput } from '@/lib/format';
import {
  ETATS,
  filesForm,
  GARANTIE_TYPES,
  ORIGINES,
  RESERVE_STATUTS,
  reserveEnRetard,
  useGaranties,
  useGarantiesMutation,
  useReserveOptions,
  useReserves,
  type Garantie,
  type GarantieType,
  type Reserve,
} from './api';

const PHOTOS = ['image/jpeg', 'image/png', 'image/webp'];

// ── Garanties ──────────────────────────────────────────────────────────────

/** CDC SAV 4.4: the warranties of a job site, with their state and supporting documents. */
export function GarantiesCard({ chantierId, dateFin, canWrite }: { chantierId: number; dateFin: string | null; canWrite: boolean }) {
  const garanties = useGaranties({ chantierId });
  const [adding, setAdding] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [removing, setRemoving] = useState<Garantie | null>(null);
  const remove = useGarantiesMutation((id: number) => api.delete(`/garanties/${id}`));
  const upload = useGarantiesMutation(async ({ id, files }: { id: number; files: File[] }) => api.post(`/garanties/${id}/documents`, await filesForm('fichiers', files), { timeout: 120_000 }));
  const rows = garanties.data?.data ?? [];

  return (
    <Card>
      <CardHeader
        title="Garanties"
        description="Contrôlées avant chaque prise en charge SAV ; alerte 30 jours avant leur fin"
        actions={
          canWrite && (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" icon={<Sparkles className="size-4" />} onClick={() => setGenerating(true)}>Garanties légales</Button>
              <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Ajouter</Button>
            </div>
          )
        }
      />
      {garanties.isPending ? (
        <p className="p-5 text-sm text-slate-500">Chargement…</p>
      ) : !rows.length ? (
        <p className="p-5 text-sm text-slate-500">Aucune garantie enregistrée. {canWrite && 'Générez les garanties légales à partir de la date de réception.'}</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((g) => (
            <li key={g.id} className="flex items-start gap-3 px-5 py-3 text-sm">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{GARANTIE_TYPES[g.type]}</span>
                  <Badge tone={ETATS[g.etat][1]}>{ETATS[g.etat][0]}</Badge>
                  {g._count.tickets > 0 && <span className="text-xs text-slate-500">{g._count.tickets} ticket(s) couvert(s)</span>}
                </p>
                {g.libelle && <p className="text-slate-600 dark:text-slate-300">{g.libelle}</p>}
                <p className="text-xs text-slate-500">Du {formatDate(g.dateDebut)} au {formatDate(g.dateFin)}</p>
                {g.conditions && <p className="whitespace-pre-line text-xs text-slate-500">{g.conditions}</p>}
                {g.documents.length > 0 && (
                  <p className="flex flex-wrap gap-2">
                    {g.documents.map((d) => (
                      <button key={d.id} type="button" className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline dark:text-blue-300" onClick={() => void openFichier(d.id)}>
                        <FileText className="size-3.5" />{d.nom}
                      </button>
                    ))}
                  </p>
                )}
              </div>
              {canWrite && (
                <div className="flex shrink-0 items-center gap-1">
                  <FilePick
                    label={`Joindre un justificatif à ${GARANTIE_TYPES[g.type]}`}
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    loading={upload.isPending && upload.variables?.id === g.id}
                    onFiles={(files) => {
                      const err = files.map(validateFile).find(Boolean);
                      if (err) return toast.error(err);
                      upload.mutate({ id: g.id, files }, { onSuccess: () => toast.success('Justificatif ajouté'), onError: (e) => toast.error(errorMessage(e)) });
                    }}
                  >
                    <Paperclip className="size-4" />
                  </FilePick>
                  <IconButton label={`Supprimer ${GARANTIE_TYPES[g.type]}`} onClick={() => setRemoving(g)}><Trash2 className="size-4" /></IconButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <GarantieModal open={adding} onClose={() => setAdding(false)} chantierId={chantierId} />
      <GenererModal open={generating} onClose={() => setGenerating(false)} chantierId={chantierId} dateFin={dateFin} />
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        danger
        title="Supprimer cette garantie ?"
        message="Ses justificatifs sont supprimés aussi. Les tickets qui la citaient gardent leur décision."
        confirmLabel="Supprimer"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(removing!.id, { onSuccess: () => setRemoving(null), onError: (e) => toast.error(errorMessage(e)) })}
      />
    </Card>
  );
}

function GarantieModal({ open, onClose, chantierId }: { open: boolean; onClose: () => void; chantierId: number }) {
  const empty = { type: 'CONSTRUCTEUR' as GarantieType, libelle: '', dateDebut: '', dateFin: '', conditions: '' };
  const [f, setF] = useState(empty);
  const create = useGarantiesMutation(() =>
    api.post('/garanties', {
      chantierId,
      type: f.type,
      libelle: f.libelle || undefined,
      dateDebut: fromDateInput(f.dateDebut),
      dateFin: fromDateInput(f.dateFin),
      conditions: f.conditions || undefined,
    }),
  );
  const close = () => { setF(empty); onClose(); };
  return (
    <Modal
      open={open}
      onClose={close}
      title="Ajouter une garantie"
      footer={
        <>
          <Button variant="outline" onClick={close}>Annuler</Button>
          <Button loading={create.isPending} disabled={!f.dateDebut || !f.dateFin} onClick={() => create.mutate(undefined, { onSuccess: () => { toast.success('Garantie ajoutée'); close(); }, onError: (e) => toast.error(errorMessage(e)) })}>Ajouter</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="Type" options={Object.entries(GARANTIE_TYPES).map(([value, label]) => ({ value, label }))} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as GarantieType })} />
        <Input label="Périmètre" placeholder="Ex. : pompe à chaleur, menuiseries, lot plomberie…" value={f.libelle} onChange={(e) => setF({ ...f, libelle: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Début" type="date" required value={f.dateDebut} onChange={(e) => setF({ ...f, dateDebut: e.target.value })} />
          <Input label="Fin" type="date" required value={f.dateFin} onChange={(e) => setF({ ...f, dateFin: e.target.value })} />
        </div>
        <Textarea label="Conditions" rows={3} placeholder="Exclusions, entretien obligatoire…" value={f.conditions} onChange={(e) => setF({ ...f, conditions: e.target.value })} />
      </div>
    </Modal>
  );
}

function GenererModal({ open, onClose, chantierId, dateFin }: { open: boolean; onClose: () => void; chantierId: number; dateFin: string | null }) {
  const [date, setDate] = useState(toDateInput(dateFin));
  const gen = useGarantiesMutation(() => api.post<{ creees: number }>(`/chantiers/${chantierId}/garanties/legales`, { dateReception: fromDateInput(date) ?? undefined }));
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Garanties légales"
      description="Parfait achèvement (1 an), biennale (2 ans) et décennale (10 ans) à partir de la réception des travaux. Celles déjà enregistrées ne sont pas recréées."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            loading={gen.isPending}
            disabled={!date}
            onClick={() =>
              gen.mutate(undefined, {
                onSuccess: (r) => { toast.success(r.data.creees ? `${r.data.creees} garantie(s) créée(s)` : 'Ces garanties existent déjà'); onClose(); },
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            Générer
          </Button>
        </>
      }
    >
      <Input label="Date de réception des travaux" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
    </Modal>
  );
}

// ── Réserves ───────────────────────────────────────────────────────────────

/** CDC SAV 4.4: reservations of the handover, followed until lifted with a photo proof. */
export function ReservesCard({ chantierId, canWrite, canAdmin }: { chantierId: number; canWrite: boolean; canAdmin: boolean }) {
  const reserves = useReserves({ chantierId });
  const [adding, setAdding] = useState(false);
  const [levee, setLevee] = useState<Reserve | null>(null);
  const [removing, setRemoving] = useState<Reserve | null>(null);
  const remove = useGarantiesMutation((id: number) => api.delete(`/reserves/${id}`));
  const rouvrir = useGarantiesMutation((id: number) => api.post(`/reserves/${id}/rouvrir`));
  const rows = reserves.data?.data ?? [];
  const ouvertes = rows.filter((r) => r.statut !== 'LEVEE').length;

  return (
    <Card>
      <CardHeader
        title={`Réserves${ouvertes ? ` (${ouvertes} à lever)` : ''}`}
        description="Issues du PV de réception ou constatées ensuite ; levées avec une photo"
        actions={canWrite && <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Ajouter</Button>}
      />
      {reserves.isPending ? (
        <p className="p-5 text-sm text-slate-500">Chargement…</p>
      ) : !rows.length ? (
        <p className="p-5 text-sm text-slate-500">Aucune réserve.</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((r) => {
            const retard = reserveEnRetard(r);
            return (
              <li key={r.id} className="space-y-1.5 px-5 py-3 text-sm">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <Badge tone={RESERVE_STATUTS[r.statut][1]}>{RESERVE_STATUTS[r.statut][0]}</Badge>
                      {retard && <Badge tone="red">En retard</Badge>}
                      <span className="font-medium">{r.description}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {[
                        r.localisation,
                        ORIGINES[r.origine] ?? r.origine,
                        `constatée le ${formatDate(r.dateConstat)}`,
                        r.dateEcheance && `à lever avant le ${formatDate(r.dateEcheance)}`,
                        r.responsable && `responsable : ${fullName(r.responsable)}`,
                        r.sousTraitant && `sous-traitant : ${r.sousTraitant.nom}`,
                      ].filter(Boolean).join(' · ')}
                    </p>
                    {r.statut === 'LEVEE' && (
                      <p className="text-xs text-green-700 dark:text-green-400">
                        Levée le {formatDate(r.dateLevee)}{r.leveePar ? ` par ${fullName(r.leveePar)}` : ''} — {r.commentaireLevee}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {canWrite && r.statut !== 'LEVEE' && (
                      <Button size="sm" variant="outline" icon={<CheckCircle2 className="size-4" />} onClick={() => setLevee(r)}>Lever</Button>
                    )}
                    {canAdmin && r.statut === 'LEVEE' && (
                      <Button size="sm" variant="outline" icon={<RotateCcw className="size-4" />} loading={rouvrir.isPending && rouvrir.variables === r.id} onClick={() => rouvrir.mutate(r.id, { onError: (e) => toast.error(errorMessage(e)) })}>Rouvrir</Button>
                    )}
                    {canAdmin && <IconButton label="Supprimer la réserve" onClick={() => setRemoving(r)}><Trash2 className="size-4" /></IconButton>}
                  </div>
                </div>
                {r.preuves.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {r.preuves.map((p) => <AuthImage key={p.id} path={`/fichiers/${p.id}/contenu`} alt={p.nom} className="size-16 rounded-lg" onClick={() => void openFichier(p.id)} />)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ReserveModal open={adding} onClose={() => setAdding(false)} chantierId={chantierId} />
      {levee && <LeverModal reserve={rows.find((r) => r.id === levee.id) ?? levee} onClose={() => setLevee(null)} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        danger
        title="Supprimer cette réserve ?"
        message="Ses photos sont supprimées aussi. Pour une réserve traitée, utilisez plutôt « Lever »."
        confirmLabel="Supprimer"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(removing!.id, { onSuccess: () => setRemoving(null), onError: (e) => toast.error(errorMessage(e)) })}
      />
    </Card>
  );
}

function ReserveModal({ open, onClose, chantierId }: { open: boolean; onClose: () => void; chantierId: number }) {
  const empty = { description: '', localisation: '', origine: 'RECEPTION', dateEcheance: '', responsable: '' };
  const [f, setF] = useState(empty);
  const options = useReserveOptions(open);
  const create = useGarantiesMutation(() =>
    api.post('/reserves', {
      chantierId,
      description: f.description,
      localisation: f.localisation || undefined,
      origine: f.origine,
      dateEcheance: fromDateInput(f.dateEcheance) ?? undefined,
      responsableId: f.responsable.startsWith('u') ? Number(f.responsable.slice(1)) : undefined,
      sousTraitantId: f.responsable.startsWith('s') ? Number(f.responsable.slice(1)) : undefined,
    }),
  );
  const close = () => { setF(empty); onClose(); };
  return (
    <Modal
      open={open}
      onClose={close}
      title="Ajouter une réserve"
      footer={
        <>
          <Button variant="outline" onClick={close}>Annuler</Button>
          <Button loading={create.isPending} disabled={!f.description.trim()} onClick={() => create.mutate(undefined, { onSuccess: () => { toast.success('Réserve ajoutée'); close(); }, onError: (e) => toast.error(errorMessage(e)) })}>Ajouter</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Textarea label="Description" required rows={3} placeholder="Ex. : éclat sur le carrelage devant la baie vitrée" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Localisation" placeholder="Pièce, étage, façade…" value={f.localisation} onChange={(e) => setF({ ...f, localisation: e.target.value })} />
          <Select label="Origine" options={Object.entries(ORIGINES).map(([value, label]) => ({ value, label }))} value={f.origine} onChange={(e) => setF({ ...f, origine: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Responsable de la levée"
            placeholder="À définir"
            options={[
              ...(options.data?.personnes ?? []).map((p) => ({ value: `u${p.id}`, label: fullName(p) })),
              ...(options.data?.sousTraitants ?? []).map((s) => ({ value: `s${s.id}`, label: `${s.nom} (sous-traitant)` })),
            ]}
            value={f.responsable}
            onChange={(e) => setF({ ...f, responsable: e.target.value })}
          />
          <Input label="À lever avant le" type="date" hint="Alerte au responsable SAV une fois dépassée" value={f.dateEcheance} onChange={(e) => setF({ ...f, dateEcheance: e.target.value })} />
        </div>
      </div>
    </Modal>
  );
}

function LeverModal({ reserve, onClose }: { reserve: Reserve; onClose: () => void }) {
  const [commentaire, setCommentaire] = useState('');
  const photos = useGarantiesMutation(async (files: File[]) => api.post(`/reserves/${reserve.id}/preuves`, await filesForm('photos', files), { timeout: 120_000 }));
  const delPhoto = useGarantiesMutation((fid: number) => api.delete(`/reserves/${reserve.id}/preuves/${fid}`));
  const lever = useGarantiesMutation(() => api.post(`/reserves/${reserve.id}/lever`, { commentaire }));
  return (
    <Modal
      open
      onClose={onClose}
      title="Lever la réserve"
      description={reserve.description}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Annuler</Button>
          <Button
            variant="success"
            loading={lever.isPending}
            disabled={!commentaire.trim() || !reserve.preuves.length}
            onClick={() => lever.mutate(undefined, { onSuccess: () => { toast.success('Réserve levée'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) })}
          >
            Lever la réserve
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Photos de preuve <span className="text-red-600">*</span></p>
          <div className="flex flex-wrap items-center gap-2">
            {reserve.preuves.map((p) => (
              <div key={p.id} className="relative">
                <AuthImage path={`/fichiers/${p.id}/contenu`} alt={p.nom} className="size-20 rounded-lg" onClick={() => void openFichier(p.id)} />
                <button type="button" aria-label={`Retirer ${p.nom}`} className="absolute -right-1.5 -top-1.5 rounded-full bg-white p-0.5 text-slate-500 shadow hover:text-red-600 dark:bg-slate-800" onClick={() => delPhoto.mutate(p.id, { onError: (e) => toast.error(errorMessage(e)) })}>
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
            <FilePick
              label="Ajouter des photos de preuve"
              accept={PHOTOS.join(',')}
              multiple
              loading={photos.isPending}
              className="flex size-20 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:border-brand-500 hover:text-brand-600 dark:border-slate-700"
              onFiles={(files) => {
                if (files.some((f) => !PHOTOS.includes(f.type))) return toast.error('Seules les photos JPEG, PNG ou WebP sont acceptées.');
                photos.mutate(files, { onError: (e) => toast.error(errorMessage(e)) });
              }}
            >
              <Camera className="size-6" />
            </FilePick>
          </div>
        </div>
        <Textarea label="Ce qui a été fait" required rows={3} placeholder="Ex. : carreau remplacé, joints refaits" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} />
      </div>
    </Modal>
  );
}

// ── small helpers ─────────────────────────────────────────────────────────

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800" onClick={onClick}>
      {children}
    </button>
  );
}

function FilePick({
  label,
  accept,
  multiple,
  loading,
  className = 'rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800',
  onFiles,
  children,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  loading?: boolean;
  className?: string;
  onFiles: (files: File[]) => void;
  children: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept={accept} multiple={multiple} className="hidden" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) onFiles(files); }} />
      <button type="button" aria-label={label} title={label} disabled={loading} className={`${className} disabled:opacity-50`} onClick={() => input.current?.click()}>
        {loading ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : children}
      </button>
    </>
  );
}
