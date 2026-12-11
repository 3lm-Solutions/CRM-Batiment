import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, HardHat, LoaderCircle, Star } from 'lucide-react';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, Textarea } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

interface PublicSavEnquete {
  reference: string;
  titre: string;
  entreprise: { nom: string; logo: string | null; telephone: string | null; email: string | null };
  expiresAt: string;
  repondu: boolean;
  expire: boolean;
  note: number | null;
  commentaire: string | null;
}

const LABELS = ['', 'Très insatisfait', 'Insatisfait', 'Correct', 'Satisfait', 'Très satisfait'];

/** Page opened from the satisfaction email after an after-sales ticket is closed. No account. */
export function SavEnquetePage() {
  const { token = '' } = useParams();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const initiale = Number(params.get('note'));
  const [note, setNote] = useState(initiale >= 1 && initiale <= 5 ? initiale : 0);
  const [survol, setSurvol] = useState(0);
  const [commentaire, setCommentaire] = useState('');

  const enquete = useQuery({
    queryKey: ['public-sav-enquete', token],
    retry: false,
    queryFn: async () => (await api.get<PublicSavEnquete>(`/public/sav/enquete/${token}`)).data,
  });
  const repondre = useMutation({
    mutationFn: async () => (await api.post<PublicSavEnquete>(`/public/sav/enquete/${token}`, { note, commentaire: commentaire.trim() || undefined })).data,
    onSuccess: (data) => qc.setQueryData(['public-sav-enquete', token], data),
  });

  const e = enquete.data;
  const affichee = survol || note;

  return (
    <main className="min-h-screen pb-16">
      <header className="sidebar-gradient text-white">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-5">
          {e?.entreprise.logo ? (
            <div className="flex h-10 max-w-32 items-center justify-center rounded-xl bg-white px-2"><img src={e.entreprise.logo} alt={`Logo ${e.entreprise.nom}`} className="max-h-8 max-w-full object-contain" /></div>
          ) : (
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/15"><HardHat className="size-5" aria-hidden /></div>
          )}
          <p className="text-lg font-bold">{e?.entreprise.nom ?? 'Votre avis'}</p>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-4 pt-8">
        {enquete.isPending ? (
          <div className="flex justify-center py-16 text-slate-500"><LoaderCircle className="size-6 animate-spin" /></div>
        ) : enquete.isError || !e ? (
          <Card className="p-6 text-center text-sm text-slate-600">Ce lien n’est pas valable. Vérifiez qu’il a été copié en entier.</Card>
        ) : e.repondu ? (
          <Card className="p-6 text-center">
            <CheckCircle2 className="mx-auto size-10 text-emerald-500" aria-hidden />
            <h1 className="mt-3 text-lg font-semibold">Merci pour votre avis !</h1>
            {e.note && (
              <p className="mt-2 flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-6 ${n <= e.note! ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden />)}
              </p>
            )}
            <p className="mt-3 text-sm text-slate-600">
              {e.note && e.note <= 2
                ? `Nous sommes désolés que votre expérience n’ait pas été à la hauteur. ${e.entreprise.nom} va revenir vers vous.`
                : 'Votre retour nous aide à améliorer notre service.'}
            </p>
          </Card>
        ) : e.expire ? (
          <Card className="p-6 text-center text-sm text-slate-600">
            <Clock className="mx-auto mb-2 size-8 text-slate-400" aria-hidden />
            Ce lien a expiré. Merci tout de même de votre confiance.
          </Card>
        ) : (
          <Card className="p-6">
            <h1 className="text-lg font-semibold">Comment s’est passée la prise en charge ?</h1>
            <p className="mt-1 text-sm text-slate-600">Demande {e.reference} : {e.titre}</p>
            <div className="mt-6 flex flex-col items-center gap-2">
              <div className="flex gap-1" role="radiogroup" aria-label="Note de 1 à 5" onMouseLeave={() => setSurvol(0)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={note === n}
                    aria-label={`${n} sur 5 : ${LABELS[n]}`}
                    onClick={() => setNote(n)}
                    onMouseEnter={() => setSurvol(n)}
                    className="rounded p-1 transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500"
                  >
                    <Star className={`size-10 ${n <= affichee ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} aria-hidden />
                  </button>
                ))}
              </div>
              <p className="h-5 text-sm font-medium text-slate-700">{LABELS[affichee]}</p>
            </div>
            <div className="mt-4">
              <Textarea
                label={note && note <= 2 ? 'Qu’est-ce qui n’a pas été ? (facultatif)' : 'Un commentaire ? (facultatif)'}
                rows={4}
                maxLength={2000}
                value={commentaire}
                onChange={(ev) => setCommentaire(ev.target.value)}
              />
            </div>
            {repondre.isError && <p role="alert" className="mt-3 text-sm text-red-600">{errorMessage(repondre.error)}</p>}
            <Button className="mt-4 w-full" disabled={!note} loading={repondre.isPending} onClick={() => repondre.mutate()}>
              Envoyer mon avis
            </Button>
          </Card>
        )}
      </div>
    </main>
  );
}
