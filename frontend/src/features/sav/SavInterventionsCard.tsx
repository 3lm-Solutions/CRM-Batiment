import { Camera, CalendarPlus, PenLine, Printer } from 'lucide-react';
import { AuthImage } from '@/components/files/AuthImage';
import { fichierObjectUrl, openFichier } from '@/lib/files';
import { SignaturePad } from '@/components/signature/SignaturePad';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Badge, Button, Card, CardHeader, Input, Modal, Select, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { formatDateTime, fullName } from '@/lib/format';
import { useAuth } from '../auth/auth-context';
import { useUserOptions } from '../users/api';
import { useSuggestions } from './planning-api';
import { INTERVENTION_STATUTS, MAX_PHOTOS_PAR_INTERVENTION, PHASES_PHOTO, PHOTO_TYPES, useAddInterventionPhotos, useInterventionAction, type PhasePhoto, usePlanifierIntervention, type SavIntervention, type SavTicket } from './api';

const pad = (n: number) => String(n).padStart(2, '0');
const jour = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const heure = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const creneauLabel = (i: SavIntervention) => {
  const d = new Date(i.debut);
  return `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${heure(d)}–${heure(new Date(i.fin))}`;
};

type Dialog =
  | { kind: 'planifier' }
  | { kind: 'replanifier'; i: SavIntervention }
  | { kind: 'terminer'; i: SavIntervention }
  | { kind: 'annuler'; i: SavIntervention }
  | { kind: 'signer'; i: SavIntervention }
  | null;

/** CDC SAV 4.5 / 11: the visits of a technician for this ticket (several in a row), with their report. */
export function SavInterventionsCard({ ticket }: { ticket: SavTicket }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const action = useInterventionAction();
  const liste = ticket.interventions ?? [];
  const ferme = ['RESOLU', 'CLOTURE', 'REJETE'].includes(ticket.statut);
  // CDC 14.3: the subcontractor proposes his slots in the mission; the responsable validates them
  const st = useAuth().hasRole('SOUS_TRAITANT');
  const onError = (e: unknown) => toast.error(errorMessage(e));

  return (
    <Card>
      <CardHeader
        title="Interventions"
        description="Visites du technicien. Le client reçoit la date, les reports et les annulations par email."
        actions={!ferme && !st && <Button size="sm" icon={<CalendarPlus className="size-4" />} onClick={() => setDialog({ kind: 'planifier' })}>Planifier</Button>}
      />
      <ol className="space-y-3 p-5">
        {liste.length === 0 && <li className="text-sm text-slate-500">Aucune intervention planifiée.</li>}
        {liste.map((i) => {
          const s = INTERVENTION_STATUTS[i.statut];
          const active = (i.statut === 'PLANIFIEE' || i.statut === 'EN_COURS') && ticket.statut !== 'CLOTURE';
          return (
            <li key={i.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold capitalize">{creneauLabel(i)}</span>
                <Badge tone={s.tone}>{s.label}</Badge>
                {i.nbReports > 0 && <Badge tone="amber">Reportée {i.nbReports}×</Badge>}
                <span className="text-slate-500">· {i.technicien ? fullName(i.technicien) : 'Technicien non désigné'}</span>
              </div>
              {i.consignes && <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-400">Consignes : {i.consignes}</p>}
              {i.motif && i.statut !== 'REALISEE' && <p className="mt-1 text-slate-500">Motif : {i.motif}</p>}
              {i.statut === 'REALISEE' && (
                <div className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">Compte rendu · {formatDateTime(i.realiseeAt)}</p>
                  {i.diagnostic && <p><span className="font-medium">Diagnostic :</span> {i.diagnostic}</p>}
                  <p className="whitespace-pre-line"><span className="font-medium">Travaux :</span> {i.travaux}</p>
                  {i.piecesUtilisees && <p><span className="font-medium">Pièces :</span> {i.piecesUtilisees}</p>}
                  {i.signeeAt ? (
                    <div className="mt-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                      <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        Signé par {i.signataireNom} · {formatDateTime(i.signeeAt)}
                        {i.clientAccepte ? <Badge tone="green">Accepté</Badge> : <Badge tone="amber">Avec réserves</Badge>}
                      </p>
                      {!i.clientAccepte && i.reservesClient && <p className="text-amber-800 dark:text-amber-300">Réserves : {i.reservesClient}</p>}
                      {i.signatureClientBase64 && <img src={i.signatureClientBase64} alt={`Signature de ${i.signataireNom}`} className="mt-1 h-16 rounded bg-white" />}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-700 dark:text-amber-300">Pas encore signé par le client.</p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!i.signeeAt && ticket.statut !== 'CLOTURE' && (
                      <Button size="sm" icon={<PenLine className="size-4" />} onClick={() => setDialog({ kind: 'signer', i })}>Faire signer le client</Button>
                    )}
                    <Button size="sm" variant="outline" icon={<Printer className="size-4" />} onClick={() => void imprimerCompteRendu(ticket, i)}>Compte rendu PDF</Button>
                  </div>
                </div>
              )}
              <InterventionPhotos i={i} readOnly={ticket.statut === 'CLOTURE' || i.statut === 'ANNULEE'} />
              {active && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {i.statut === 'PLANIFIEE' && (
                    <Button size="sm" variant="outline" loading={action.isPending && action.variables?.iid === i.id && action.variables.action === 'demarrer'} onClick={() => action.mutate({ iid: i.id, action: 'demarrer' }, { onSuccess: () => toast.success('Intervention démarrée'), onError })}>
                      Démarrer
                    </Button>
                  )}
                  <Button size="sm" variant="success" onClick={() => setDialog({ kind: 'terminer', i })}>Terminer (compte rendu)</Button>
                  {i.statut === 'PLANIFIEE' && !st && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'replanifier', i })}>Reporter</Button>}
                  {!st && <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'annuler', i })}>Annuler</Button>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {(dialog?.kind === 'planifier' || dialog?.kind === 'replanifier') && (
        <CreneauModal ticket={ticket} intervention={dialog.kind === 'replanifier' ? dialog.i : undefined} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'terminer' && <TerminerModal i={dialog.i} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'annuler' && <AnnulerModal i={dialog.i} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'signer' && <SignerModal ticket={ticket} i={dialog.i} onClose={() => setDialog(null)} />}
    </Card>
  );
}

function CreneauModal({ ticket, intervention, onClose }: { ticket: SavTicket; intervention?: SavIntervention; onClose: () => void }) {
  // The subcontractor is his own technician (the API sets it): no staff list for him
  const sousTraitant = useAuth().hasRole('SOUS_TRAITANT');
  const staff = useUserOptions(['ADMIN', 'TECHNICO', 'ASSISTANTE', 'CHEF_CHANTIER', 'RESPONSABLE_SAV', 'AGENT_SAV'], !sousTraitant);
  const planifier = usePlanifierIntervention(ticket.id);
  const action = useInterventionAction();
  // Default slot: tomorrow (computed once, not at every render)
  const [depart] = useState(() =>
    intervention ? new Date(intervention.debut) : new Date(Date.now() + 86_400_000),
  );
  const [technicienId, setTechnicienId] = useState(String(intervention?.technicien?.id ?? ticket.assignedTo?.id ?? ''));
  const [date, setDate] = useState(jour(depart));
  const [de, setDe] = useState(intervention ? heure(depart) : '09:00');
  const [a, setA] = useState(intervention ? heure(new Date(intervention.fin)) : '11:00');
  const [consignes, setConsignes] = useState(intervention?.consignes ?? '');
  const [motif, setMotif] = useState('');
  const pending = planifier.isPending || action.isPending;
  const sDebut = date && de ? new Date(`${date}T${de}`).toISOString() : null;
  const sFin = date && a ? new Date(`${date}T${a}`).toISOString() : null;
  const sugg = useSuggestions(ticket.id, sDebut, sFin, !sousTraitant);

  const submit = () => {
    const body = {
      technicienId: technicienId ? Number(technicienId) : undefined,
      debut: new Date(`${date}T${de}`).toISOString(),
      fin: new Date(`${date}T${a}`).toISOString(),
      consignes: consignes.trim() || null,
    };
    const done = { onSuccess: () => { toast.success(intervention ? 'Intervention reportée — client prévenu' : 'Intervention planifiée — client prévenu'); onClose(); }, onError: (e: unknown) => toast.error(errorMessage(e)) };
    if (intervention) action.mutate({ iid: intervention.id, action: 'replanifier', body: { ...body, motif: motif.trim() } }, done);
    else planifier.mutate(body, done);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={intervention ? 'Reporter l’intervention' : 'Planifier une intervention'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Fermer</Button>
          <Button loading={pending} disabled={!date || !de || !a || (!!intervention && !motif.trim())} onClick={submit}>{intervention ? 'Reporter' : 'Planifier'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {!sousTraitant && <Select label="Technicien" placeholder="À désigner plus tard" options={(staff.data ?? []).map((u) => ({ value: u.id, label: fullName(u) }))} value={technicienId} onChange={(e) => setTechnicienId(e.target.value)} />}
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label="De" type="time" required value={de} onChange={(e) => setDe(e.target.value)} />
          <Input label="À" type="time" required value={a} onChange={(e) => setA(e.target.value)} />
        </div>
        {!sousTraitant && sugg.data && (
          <div className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
            <p className="mb-2 font-semibold">
              Suggestions{sugg.data.competenceRequise && ` · compétence « ${sugg.data.competenceRequise} »`}{sugg.data.departement && ` · dépt ${sugg.data.departement}`}
            </p>
            <ul className="space-y-1">
              {sugg.data.suggestions.slice(0, 5).map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <button type="button" disabled={!s.eligible} onClick={() => setTechnicienId(String(s.id))}
                    className={`font-medium ${s.eligible ? 'text-blue-600 hover:underline' : 'text-slate-400 line-through'}`}>{s.nom}</button>
                  <span className="text-xs text-slate-500">{s.raisons.join(' · ')}</span>
                  {String(s.id) === technicienId && <Badge tone="green">choisi</Badge>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <Textarea label="Consignes" rows={2} placeholder="Code d’accès, matériel à prévoir…" value={consignes} onChange={(e) => setConsignes(e.target.value)} />
        {intervention && <Textarea label="Motif du report" required rows={2} hint="Envoyé au client avec la nouvelle date" value={motif} onChange={(e) => setMotif(e.target.value)} />}
      </div>
    </Modal>
  );
}

function TerminerModal({ i, onClose }: { i: SavIntervention; onClose: () => void }) {
  const action = useInterventionAction();
  const [diagnostic, setDiagnostic] = useState('');
  const [travaux, setTravaux] = useState('');
  const [pieces, setPieces] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title="Compte rendu d’intervention"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Fermer</Button>
          <Button
            variant="success"
            disabled={!travaux.trim()}
            loading={action.isPending}
            onClick={() =>
              action.mutate(
                { iid: i.id, action: 'terminer', body: { diagnostic: diagnostic.trim() || null, travaux: travaux.trim(), piecesUtilisees: pieces.trim() || null } },
                { onSuccess: () => { toast.success('Intervention terminée'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
              )
            }
          >
            Terminer
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Textarea label="Diagnostic" rows={2} value={diagnostic} onChange={(e) => setDiagnostic(e.target.value)} />
        <Textarea label="Travaux réalisés" required rows={3} value={travaux} onChange={(e) => setTravaux(e.target.value)} />
        <Input label="Pièces utilisées" value={pieces} onChange={(e) => setPieces(e.target.value)} />
        <p className="text-xs text-slate-500">Ensuite, le responsable vérifie le compte rendu et résout le ticket, ou planifie une nouvelle visite.</p>
      </div>
    </Modal>
  );
}

function AnnulerModal({ i, onClose }: { i: SavIntervention; onClose: () => void }) {
  const action = useInterventionAction();
  const [motif, setMotif] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      title="Annuler l’intervention"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Fermer</Button>
          <Button
            variant="danger"
            disabled={!motif.trim()}
            loading={action.isPending}
            onClick={() => action.mutate({ iid: i.id, action: 'annuler', body: { motif: motif.trim() } }, { onSuccess: () => { toast.success('Intervention annulée — client prévenu'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) })}
          >
            Annuler l’intervention
          </Button>
        </>
      }
    >
      <Textarea label="Motif" required rows={2} hint="Envoyé au client" value={motif} onChange={(e) => setMotif(e.target.value)} />
    </Modal>
  );
}

/** CDC SAV 4.8: on site, the technician hands the screen to the client, who signs or states reservations. */
function SignerModal({ ticket, i, onClose }: { ticket: SavTicket; i: SavIntervention; onClose: () => void }) {
  const action = useInterventionAction();
  const [nom, setNom] = useState(fullName(ticket.client));
  const [signature, setSignature] = useState<string | null>(null);
  const [accepte, setAccepte] = useState(true);
  const [reserves, setReserves] = useState('');
  const pret = !!nom.trim() && !!signature && (accepte || !!reserves.trim());
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Signature du compte rendu"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Fermer</Button>
          <Button
            disabled={!pret}
            loading={action.isPending}
            onClick={() =>
              action.mutate(
                { iid: i.id, action: 'signer', body: { signataireNom: nom.trim(), signatureBase64: signature!, accepte, reserves: accepte ? null : reserves.trim() } },
                { onSuccess: () => { toast.success('Compte rendu signé'); onClose(); }, onError: (e) => toast.error(errorMessage(e)) },
              )
            }
          >
            Valider la signature
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="space-y-1 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
          <p className="font-semibold">{ticket.reference} · {ticket.titre}</p>
          <p className="capitalize text-slate-500">{creneauLabel(i)} · {i.technicien ? fullName(i.technicien) : '—'}</p>
          {i.diagnostic && <p><span className="font-medium">Diagnostic :</span> {i.diagnostic}</p>}
          <p className="whitespace-pre-line"><span className="font-medium">Travaux réalisés :</span> {i.travaux}</p>
          {i.piecesUtilisees && <p><span className="font-medium">Pièces :</span> {i.piecesUtilisees}</p>}
        </div>
        <div role="radiogroup" aria-label="Avis du client" className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2"><input type="radio" className="size-4 accent-brand-700" checked={accepte} onChange={() => setAccepte(true)} /> J’accepte l’intervention</label>
          <label className="flex items-center gap-2"><input type="radio" className="size-4 accent-brand-700" checked={!accepte} onChange={() => setAccepte(false)} /> Je signe avec des réserves</label>
        </div>
        {!accepte && <Textarea label="Réserves du client" required rows={2} value={reserves} onChange={(e) => setReserves(e.target.value)} />}
        <Input label="Nom du signataire" required value={nom} onChange={(e) => setNom(e.target.value)} />
        <div>
          <p className="mb-1 font-medium">Signature</p>
          <SignaturePad onChange={setSignature} height={160} />
        </div>
      </div>
    </Modal>
  );
}

const esc = (s: string | null | undefined) =>
  (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Printable report (« Enregistrer en PDF » from the print dialog), with the signature. */
async function imprimerCompteRendu(ticket: SavTicket, i: SavIntervention) {
  const w = window.open('', '_blank');
  if (!w) { toast.error('Autorisez les fenêtres pop-up pour imprimer.'); return; }
  // Photos are protected: loaded here with the session, then shown in the print window
  const photos = await Promise.all(
    (i.photos ?? []).map(async (p) => ({ p, src: await fichierObjectUrl(`/fichiers/${p.id}/contenu`).catch(() => null) })),
  );
  const blocPhotos = (Object.keys(PHASES_PHOTO) as PhasePhoto[])
    .map((ph) => {
      const items = photos.filter((x) => x.p.savPhase === ph && x.src);
      return items.length
        ? `<p><b>${PHASES_PHOTO[ph]}</b></p><div class="photos">${items.map((x) => `<figure><img src="${x.src}" alt=""><figcaption>${esc(x.p.legende)}</figcaption></figure>`).join('')}</div>`
        : '';
    })
    .join('');
  const ligne = (label: string, v: string | null | undefined) => (v ? `<p><b>${label} :</b> ${esc(v).replace(/\n/g, '<br>')}</p>` : '');
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Compte rendu ${esc(ticket.reference)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;color:#0f172a}h1{font-size:20px;margin:0}
.muted{color:#64748b}.box{border:1px solid #cbd5e1;border-radius:8px;padding:12px 16px;margin-top:16px}img{max-height:120px}.photos{display:flex;flex-wrap:wrap;gap:8px}.photos img{height:140px;max-height:none;border-radius:6px}figure{margin:0}figcaption{font-size:12px;color:#64748b}</style></head><body>
<h1>Compte rendu d’intervention</h1>
<p class="muted">${esc(ticket.reference)} · ${esc(ticket.titre)}</p>
<div class="box">
${ligne('Client', fullName(ticket.client))}
${ligne('Chantier', ticket.chantier?.reference)}
${ligne('Date', creneauLabel(i))}
${ligne('Technicien', i.technicien ? fullName(i.technicien) : null)}
</div>
<div class="box">
${ligne('Diagnostic', i.diagnostic)}
${ligne('Travaux réalisés', i.travaux)}
${ligne('Pièces utilisées', i.piecesUtilisees)}
</div>
${blocPhotos ? `<div class="box">${blocPhotos}</div>` : ''}
<div class="box">
${i.signeeAt
    ? `<p><b>Avis du client :</b> ${i.clientAccepte ? 'intervention acceptée' : 'signé avec réserves'}</p>
${ligne('Réserves', i.clientAccepte ? null : i.reservesClient)}
<p><b>Signé par</b> ${esc(i.signataireNom)}, le ${esc(formatDateTime(i.signeeAt))}</p>
${i.signatureClientBase64 ? `<img src="${esc(i.signatureClientBase64)}" alt="Signature">` : ''}`
    : '<p class="muted">Non signé par le client.</p>'}
</div>
<script>window.onload=()=>window.print()</script>
</body></html>`);
  w.document.close();
}

/** CDC SAV 4.7: before / during / after photos of the visit, with a caption. */
function InterventionPhotos({ i, readOnly }: { i: SavIntervention; readOnly: boolean }) {
  const add = useAddInterventionPhotos();
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<PhasePhoto>(i.statut === 'REALISEE' ? 'APRES' : 'AVANT');
  const [legende, setLegende] = useState('');
  const photos = i.photos ?? [];
  const plein = photos.length >= MAX_PHOTOS_PAR_INTERVENTION;

  const envoyer = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    if (files.some((f) => !PHOTO_TYPES.includes(f.type))) { toast.error('Photos JPEG, PNG ou WebP uniquement.'); return; }
    add.mutate(
      { iid: i.id, files, phase, legende },
      { onSuccess: () => { toast.success('Photo(s) ajoutée(s)'); setLegende(''); }, onError: (e) => toast.error(errorMessage(e)) },
    );
  };

  if (!photos.length && readOnly) return null;
  return (
    <div className="mt-2 space-y-2">
      {(Object.keys(PHASES_PHOTO) as PhasePhoto[]).map((ph) => {
        const items = photos.filter((p) => p.savPhase === ph);
        return items.length ? (
          <div key={ph}>
            <p className="text-xs font-semibold text-slate-500">{PHASES_PHOTO[ph]}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {items.map((p) => (
                <figure key={p.id} className="w-24">
                  <AuthImage path={`/fichiers/${p.id}/contenu`} alt={p.legende ?? p.nom} className="size-24 rounded-lg" onClick={() => void openFichier(p.id)} />
                  {p.legende && <figcaption className="mt-0.5 truncate text-xs text-slate-500" title={p.legende}>{p.legende}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        ) : null;
      })}
      {!readOnly && !plein && (
        <div className="flex flex-wrap items-end gap-2">
          <Select label="Photo" aria-label="Moment de la photo" options={Object.entries(PHASES_PHOTO).map(([value, label]) => ({ value, label }))} value={phase} onChange={(e) => setPhase(e.target.value as PhasePhoto)} />
          <Input label="Légende" containerClassName="min-w-40 flex-1" placeholder="Ex. : joint détérioré" maxLength={300} value={legende} onChange={(e) => setLegende(e.target.value)} />
          <Button size="sm" variant="outline" icon={<Camera className="size-4" />} loading={add.isPending} onClick={() => input.current?.click()}>Ajouter</Button>
          <input ref={input} type="file" accept={PHOTO_TYPES.join(',')} capture="environment" multiple hidden onChange={(e) => { envoyer(e.target.files); e.target.value = ''; }} />
        </div>
      )}
    </div>
  );
}
