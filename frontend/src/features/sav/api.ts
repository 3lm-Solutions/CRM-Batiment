import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse } from '@/shared';
import { api } from '@/lib/api';
import type { ChantierStatut } from '../chantiers/api';
import { preparerEnvoi } from '@/lib/images';

export type SavStatut = 'A_QUALIFIER' | 'OUVERT' | 'PLANIFIE' | 'EN_COURS' | 'EN_ATTENTE_CLIENT' | 'RESOLU' | 'CLOTURE' | 'REJETE';
export type SavPriorite = 'BASSE' | 'NORMALE' | 'HAUTE' | 'URGENTE';
export type SavCategorie = 'DEFAUT_TRAVAUX' | 'RETARD' | 'FACTURATION' | 'QUALITE' | 'SAV_TECHNIQUE' | 'AUTRE';

export const SAV_CATEGORIES: Record<SavCategorie, string> = {
  DEFAUT_TRAVAUX: 'Défaut de travaux',
  RETARD: 'Retard',
  FACTURATION: 'Facturation',
  QUALITE: 'Qualité',
  SAV_TECHNIQUE: 'SAV technique',
  AUTRE: 'Autre',
};

type Person = { id: number; nom: string; prenom: string | null };

export interface SavListItem {
  id: number;
  reference: string;
  titre: string;
  statut: SavStatut;
  priorite: SavPriorite;
  categorie: SavCategorie;
  dateEcheance: string | null;
  createdAt: string;
  /** INTERNE, or ESPACE_CLIENT when the client opened it from his online space */
  origine: string;
  client: { id: number; nom: string };
  assignedTo: Person | null;
  /** Subcontractor that made the product: the ticket is his */
  sousTraitant?: { id: number; nom: string; userId: number | null } | null;
  clientProduit?: { id: number; prestation: { id: number; nom: string } } | null;
}

export interface SavTicket extends Omit<SavListItem, 'client'> {
  description: string;
  dateResolution: string | null;
  client: Person & { telephone: string | null };
  devis: { id: number; reference: string } | null;
  facture: { id: number; reference: string | null } | null;
  chantier: { id: number; reference: string } | null;
  createur: Person | null;
  notes: { id: number; contenu: string; createdAt: string; visibleClient: boolean; user: Person | null }[];
  /** status timeline (null user = the client or the system) */
  historique?: { id: number; statut: SavStatut; createdAt: string; user: Person | null }[];
  /** Photos (C42 of 21/10); uploadedById null = sent by the client from his space */
  photos?: SavPhoto[];
  interventions?: SavIntervention[];
  enquete?: SavEnquete | null;
  missions?: SavMission[];
  logement?: { id: number; batiment: string; etage: string | null; numero: string } | null;
  equipement?: { id: number; categorie: string; marque: string | null; modele: string | null } | null;
  ordreMaintenance?: { id: number; reference: string } | null;
  competenceRequise?: string | null;
  logementId?: number | null;
}

export type MissionStatut =
  | 'A_TRANSMETTRE' | 'TRANSMISE' | 'ACCEPTEE' | 'REFUSEE' | 'RDV_PROPOSE' | 'PLANIFIEE'
  | 'EN_COURS' | 'CR_SOUMIS' | 'REPRISE_DEMANDEE' | 'VALIDEE' | 'ANNULEE';

export interface SavMission {
  id: number;
  ticketId: number;
  statut: MissionStatut;
  instructions: string | null;
  transmiseAt: string | null;
  reponseAvant: string | null;
  accepteeAt: string | null;
  refusMotif: string | null;
  technicienNom: string | null;
  technicienTelephone: string | null;
  creneauDebut: string | null;
  creneauFin: string | null;
  compteRendu: string | null;
  crSoumisAt: string | null;
  repriseMotif: string | null;
  nbReprises: number;
  valideeAt: string | null;
  sousTraitant: { id: number; nom: string; userId: number | null; telephone: string | null };
  validePar: Person | null;
  historique: { id: number; statut: MissionStatut; commentaire: string | null; createdAt: string; user: (Person & { role: string }) | null }[];
}

export interface SavPhoto {
  id: number;
  nom: string;
  mime: string;
  taille: number;
  createdAt: string;
  uploadedById: number | null;
}

/** Same limits as the API */
export const MAX_PHOTOS_PAR_TICKET = 10;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface SavQuery {
  page: number;
  search?: string;
  statuts?: SavStatut[];
  priorite?: SavPriorite | '';
  categorie?: SavCategorie | '';
  clientId?: number;
  /** Open tickets past their due date */
  enRetard?: boolean;
  sousTraitantId?: number;
}

export const useSavTickets = (q: SavQuery) =>
  useQuery({
    queryKey: ['sav', 'list', q],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<SavListItem>>('/sav', {
          params: { ...q, page: undefined, statuts: q.statuts?.join(',') || undefined, priorite: q.priorite || undefined, categorie: q.categorie || undefined, enRetard: q.enRetard || undefined },
        })
      ).data,
  });

export const useSavTicket = (id: number) =>
  useQuery({ queryKey: ['sav', id], queryFn: async () => (await api.get<SavTicket>(`/sav/${id}`)).data });

export function useAddSavPhotos(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData();
      (await preparerEnvoi(files)).forEach((f) => form.append('photos', f));
      return (await api.post<SavPhoto[]>(`/sav/${id}/photos`, form, { timeout: 120_000 })).data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav', id] }),
  });
}

export function useDeleteSavPhoto(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fichierId: number) => api.delete(`/sav/${id}/photos/${fichierId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav', id] }),
  });
}

function useSavWrite<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['sav'] }) });
}

/** Étape 2 (26/10): the client's job sites and whether a ticket can be opened on each. */
export interface SavChantierEligible {
  id: number;
  reference: string;
  adresse: string;
  statut: ChantierStatut;
  dateFin: string | null;
  savPossible: boolean;
  savJusquau: string | null;
  savMotif: string | null;
  client: { id: number; nom: string; prenom: string | null };
}

/**
 * Job sites that can receive a ticket: of the chosen client (office), or — `mesChantiers`, for the chef
 * de chantier who has no client list (29/10) — of HIS job sites, all clients.
 */
export const useSavChantiers = (clientId: number | null, enabled: boolean, mesChantiers = false) =>
  useQuery({
    queryKey: ['sav', 'chantiers', mesChantiers ? 'mes-chantiers' : clientId],
    enabled: enabled && (mesChantiers || !!clientId),
    queryFn: async () => (await api.get<{ savDureeMois: number; chantiers: SavChantierEligible[] }>('/sav/chantiers', { params: mesChantiers ? {} : { clientId } })).data,
  });

export interface SavInput {
  clientId?: number;
  devisId?: number;
  factureId?: number;
  chantierId?: number;
  clientProduitId?: number;
  titre?: string;
  description?: string;
  priorite?: SavPriorite;
  categorie?: SavCategorie;
  assignedToId?: number | null;
  dateEcheance?: string | null;
  competenceRequise?: string | null;
  logementId?: number | null;
  equipementId?: number;
}

export const useSaveSav = () =>
  useSavWrite(async ({ id, ...body }: SavInput & { id?: number }) =>
    (id ? await api.patch<SavTicket>(`/sav/${id}`, body) : await api.post<SavTicket>('/sav', body)).data,
  );

/** `visibleClient`: a reply shown in the client's online space and emailed to him (otherwise an internal note). */
export const useAddSavNote = (id: number) =>
  useSavWrite(async ({ contenu, visibleClient }: { contenu: string; visibleClient?: boolean }) =>
    (await api.post<SavTicket>(`/sav/${id}/notes`, { contenu, visibleClient: !!visibleClient })).data,
  );

export type SavAction = 'qualifier' | 'planifier' | 'prendre-en-charge' | 'attente-client' | 'resoudre' | 'rejeter' | 'rouvrir' | 'cloturer' | 'reprendre';
export const useSavAction = (id: number) =>
  useSavWrite(async ({ action, note, visibleClient }: { action: SavAction; note?: string; visibleClient?: boolean }) =>
    (await api.post<SavTicket>(`/sav/${id}/${action}`, action === 'resoudre' ? { note: note || null, visibleClient: !!visibleClient } : action === 'rejeter' ? { motif: note ?? '' } : {})).data,
  );

export interface SavDoublon { id: number; reference: string; titre: string; statut: SavStatut; createdAt: string; chantier: { reference: string } | null }

/** Open tickets of the same client / job site, shown before creating a new one. */
export const useSavDoublons = (clientId: number | null, chantierId: number | null, enabled: boolean, logementId: number | null = null) =>
  useQuery({
    queryKey: ['sav', 'doublons', clientId, chantierId, logementId],
    enabled: enabled && (!!clientId || !!chantierId),
    queryFn: async () => (await api.get<SavDoublon[]>('/sav/doublons', { params: { clientId: clientId ?? undefined, chantierId: chantierId ?? undefined, logementId: logementId ?? undefined } })).data,
  });

// -- interventions (CDC SAV 4.5 / 11): visits of a technician, several per ticket --
export type InterventionStatut = 'PLANIFIEE' | 'EN_COURS' | 'REALISEE' | 'ANNULEE';
export const INTERVENTION_STATUTS: Record<InterventionStatut, { label: string; tone: 'blue' | 'amber' | 'green' | 'slate' }> = {
  PLANIFIEE: { label: 'Planifiée', tone: 'blue' },
  EN_COURS: { label: 'En cours', tone: 'amber' },
  REALISEE: { label: 'Réalisée', tone: 'green' },
  ANNULEE: { label: 'Annulée', tone: 'slate' },
};

export interface SavIntervention {
  id: number;
  debut: string;
  fin: string;
  statut: InterventionStatut;
  consignes: string | null;
  diagnostic: string | null;
  travaux: string | null;
  piecesUtilisees: string | null;
  motif: string | null;
  nbReports: number;
  realiseeAt: string | null;
  signatureClientBase64: string | null;
  signataireNom: string | null;
  signeeAt: string | null;
  clientAccepte: boolean | null;
  reservesClient: string | null;
  technicien: Person | null;
  photos?: SavInterventionPhoto[];
}

export interface CreneauInput { technicienId?: number; debut: string; fin: string; consignes?: string | null }

export const usePlanifierIntervention = (ticketId: number) =>
  useSavWrite(async (v: CreneauInput) => (await api.post<SavTicket>(`/sav/${ticketId}/interventions`, v)).data);

export type InterventionAction =
  | { iid: number; action: 'replanifier'; body: CreneauInput & { motif: string } }
  | { iid: number; action: 'demarrer'; body?: undefined }
  | { iid: number; action: 'terminer'; body: { diagnostic?: string | null; travaux: string; piecesUtilisees?: string | null } }
  | { iid: number; action: 'annuler'; body: { motif: string } }
  | { iid: number; action: 'signer'; body: { signataireNom: string; signatureBase64: string; accepte: boolean; reserves: string | null } };

export const useInterventionAction = () =>
  useSavWrite(async ({ iid, action, body }: InterventionAction) => (await api.post<SavTicket>(`/sav/interventions/${iid}/${action}`, body ?? {})).data);

// CDC SAV 4.7: photos of a visit, before / during / after
export type PhasePhoto = 'AVANT' | 'PENDANT' | 'APRES';
export const PHASES_PHOTO: Record<PhasePhoto, string> = { AVANT: 'Avant', PENDANT: 'Pendant', APRES: 'Après' };
export const MAX_PHOTOS_PAR_INTERVENTION = 12;
export interface SavInterventionPhoto extends SavPhoto { savPhase: PhasePhoto | null; legende: string | null }

export function useAddInterventionPhotos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ iid, files, phase, legende }: { iid: number; files: File[]; phase: PhasePhoto; legende: string }) => {
      const form = new FormData();
      (await preparerEnvoi(files)).forEach((f) => form.append('photos', f));
      form.append('phase', phase);
      if (legende.trim()) form.append('legende', legende.trim());
      return (await api.post<SavTicket>(`/sav/interventions/${iid}/photos`, form, { timeout: 120_000 })).data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav'] }),
  });
}

/** Satisfaction survey sent when the ticket is closed (one per ticket). */
export interface SavEnquete {
  id: number;
  envoyeeAt: string;
  expiresAt: string;
  reponduAt: string | null;
  note: number | null;
  commentaire: string | null;
}

export interface SavSatisfactionStats {
  jours: number;
  envoyees: number;
  reponses: number;
  tauxReponse: number | null;
  moyenne: number | null;
  repartition: { note: number; nombre: number }[];
  mecontents: {
    note: number;
    commentaire: string | null;
    reponduAt: string;
    ticket: { id: number; reference: string; titre: string; client: Person };
  }[];
}

export const useSavSatisfaction = (jours: number, enabled: boolean) =>
  useQuery({
    queryKey: ['sav', 'enquetes', 'stats', jours],
    enabled,
    queryFn: async () => (await api.get<SavSatisfactionStats>('/sav/enquetes/stats', { params: { jours } })).data,
  });

/** Open statuses: the due date still runs. */
export const SAV_TERMINE: SavStatut[] = ['RESOLU', 'CLOTURE', 'REJETE'];

/** Whole days past the due date (0 = not late). Same rule as the API: an open ticket is measured today, a finished one at its resolution. */
export function joursDeRetard(t: { statut: SavStatut; dateEcheance: string | null; dateResolution?: string | null }, now = Date.now()): number {
  if (!t.dateEcheance) return 0;
  const fin = SAV_TERMINE.includes(t.statut) ? (t.dateResolution ? new Date(t.dateResolution).getTime() : null) : now;
  if (fin === null) return 0;
  const ms = fin - new Date(t.dateEcheance).getTime();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

export interface SavRetardsStats {
  jours: number;
  enRetard: number;
  tickets: {
    id: number;
    reference: string;
    titre: string;
    statut: SavStatut;
    priorite: SavPriorite;
    dateEcheance: string;
    joursDeRetard: number;
    client: { id: number; nom: string };
    assignedTo: Person | null;
  }[];
  resolus: number;
  tauxDansLesDelais: number | null;
  retardMoyenJours: number | null;
}

export const useSavRetards = (jours: number) =>
  useQuery({
    queryKey: ['sav', 'retards', 'stats', jours],
    queryFn: async () => (await api.get<SavRetardsStats>('/sav/retards/stats', { params: { jours } })).data,
  });

export interface SavDashboard {
  jours: number;
  kpis: {
    ouverts: number;
    aQualifier: number;
    enRetard: number;
    crees: number;
    resolus: number;
    delaiMoyenResolutionJours: number | null;
    tauxDansLesDelais: number | null;
    interventionsRealisees: number;
    satisfactionMoyenne: number | null;
    reponsesEnquete: number;
  };
  parStatut: { statut: SavStatut; nombre: number }[];
  parPriorite: { priorite: SavPriorite; nombre: number }[];
  parCategorie: { categorie: SavCategorie; nombre: number }[];
  charge: { id: number | null; nom: string; ouverts: number; enRetard: number }[];
  parSousTraitant: { id: number; nom: string; ouverts: number; enRetard: number; resolus: number }[];
  serie: { semaine: string; crees: number; resolus: number }[];
}

export const useSavDashboard = (jours: number) =>
  useQuery({
    queryKey: ['sav', 'tableau-de-bord', jours],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get<SavDashboard>('/sav/tableau-de-bord', { params: { jours } })).data,
  });

/** Downloads the tickets of the list (same filters) as a CSV file for Excel. */
export async function exporterSavCsv(q: Omit<SavQuery, 'page'> & { page?: number }) {
  const res = await api
    .get<Blob>('/sav/export', {
      responseType: 'blob',
      timeout: 120_000,
      params: { ...q, page: undefined, statuts: q.statuts?.join(',') || undefined, priorite: q.priorite || undefined, categorie: q.categorie || undefined, enRetard: q.enRetard || undefined },
    })
    .catch(async (e: { response?: { data?: unknown } }) => {
      // With responseType 'blob' the JSON error is a Blob too: read it so the server's message shows
      const data = e.response?.data;
      if (data instanceof Blob) {
        try {
          e.response!.data = JSON.parse(await data.text());
        } catch {
          /* not JSON: keep the generic message */
        }
      }
      throw e;
    });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tickets-sav-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
