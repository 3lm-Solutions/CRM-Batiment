import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { AuthImage } from '@/components/files/AuthImage';
import { Badge, Button, Input, Modal, Select } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { preparerEnvoi } from '@/lib/images';
import { openFichier } from '@/lib/files';
import { PHASES_PHOTO, type PhasePhoto } from '../sav/api';
import type { Ordre } from './api';

export const MAX_PHOTOS_ORDRE = 12;

/** CDC SAV 15.5: photos before / during / after a maintenance visit. */
export function OrdrePhotosModal({ o, onClose, readOnly }: { o: Ordre; onClose: () => void; readOnly?: boolean }) {
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [phase, setPhase] = useState<PhasePhoto>('AVANT');
  const [legende, setLegende] = useState('');
  const add = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      // photos reduced and total checked (Vercel refuses a request over 4.5 MB)
      (await preparerEnvoi(files)).forEach((f) => form.append('photos', f));
      form.append('phase', phase);
      if (legende.trim()) form.append('legende', legende.trim());
      return (await api.post<Ordre>(`/maintenance/ordres/${o.id}/photos`, form, { timeout: 120_000 })).data;
    },
    onSuccess: () => {
      toast.success('Photos ajoutées');
      setFiles([]);
      setLegende('');
      qc.invalidateQueries({ queryKey: ['maintenance'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  // The list shown is the one the modal opened with, refreshed by the parent query
  const photos = o.photos ?? [];
  const reste = MAX_PHOTOS_ORDRE - photos.length;
  return (
    <Modal open size="lg" onClose={onClose} title={`Photos — ${o.reference}`}
      footer={<>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
        {!readOnly && <Button loading={add.isPending} disabled={!files.length || files.length > reste} onClick={() => add.mutate()}>Ajouter {files.length ? `(${files.length})` : ''}</Button>}
      </>}>
      <div className="space-y-4">
        {(Object.keys(PHASES_PHOTO) as PhasePhoto[]).map((ph) => {
          const l = photos.filter((p) => p.savPhase === ph);
          if (!l.length) return null;
          return (
            <div key={ph}>
              <h3 className="mb-2 text-sm font-semibold">{PHASES_PHOTO[ph]}</h3>
              <div className="flex flex-wrap gap-2">
                {l.map((p) => (
                  <figure key={p.id} className="w-24">
                    <AuthImage path={`/fichiers/${p.id}/contenu`} alt={p.legende ?? p.nom} className="size-24 rounded-lg" onClick={() => void openFichier(p.id)} />
                    {p.legende && <figcaption className="truncate text-xs text-slate-500">{p.legende}</figcaption>}
                  </figure>
                ))}
              </div>
            </div>
          );
        })}
        {!photos.length && <p className="text-sm text-slate-500">Aucune photo pour cet ordre.</p>}
        {!readOnly && reste > 0 && (
          <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-3 sm:items-end dark:border-slate-800">
            <Select label="Moment" options={Object.entries(PHASES_PHOTO).map(([value, label]) => ({ value, label }))} value={phase} onChange={(e) => setPhase(e.target.value as PhasePhoto)} />
            <Input label="Légende" value={legende} onChange={(e) => setLegende(e.target.value)} />
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} />
          </div>
        )}
        {!readOnly && <p className="text-xs text-slate-500">{photos.length}/{MAX_PHOTOS_ORDRE} photos{files.length > reste && <Badge tone="red">trop de fichiers</Badge>}</p>}
      </div>
    </Modal>
  );
}
