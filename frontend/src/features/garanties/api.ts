import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse } from '@/shared';
import { api } from '@/lib/api';
import { preparerEnvoi } from '@/lib/images';
import type { Fichier } from '@/lib/files';
import type { Tone } from '@/components/ui';

export type GarantieType = 'PARFAIT_ACHEVEMENT' | 'BIENNALE' | 'DECENNALE' | 'CONSTRUCTEUR' | 'CONTRAT' | 'AUTRE';
export type EtatGarantie = 'A_VENIR' | 'ACTIVE' | 'BIENTOT' | 'EXPIREE';
export type ReserveStatut = 'OUVERTE' | 'EN_COURS' | 'LEVEE';

export const GARANTIE_TYPES: Record<GarantieType, string> = {
  PARFAIT_ACHEVEMENT: 'Parfait achèvement (1 an)',
  BIENNALE: 'Biennale (2 ans)',
  DECENNALE: 'Décennale (10 ans)',
  CONSTRUCTEUR: 'Garantie constructeur',
  CONTRAT: 'Contrat / extension',
  AUTRE: 'Autre',
};

export const ETATS: Record<EtatGarantie, [string, Tone]> = {
  A_VENIR: ['À venir', 'slate'],
  ACTIVE: ['Active', 'green'],
  BIENTOT: ['Expire bientôt', 'amber'],
  EXPIREE: ['Expirée', 'red'],
};

export const RESERVE_STATUTS: Record<ReserveStatut, [string, Tone]> = {
  OUVERTE: ['Ouverte', 'red'],
  EN_COURS: ['En cours', 'blue'],
  LEVEE: ['Levée', 'green'],
};

export const ORIGINES: Record<string, string> = {
  RECEPTION: 'PV de réception',
  PARFAIT_ACHEVEMENT: 'Année de parfait achèvement',
  AUTRE: 'Autre',
};

type Person = { id: number; nom: string; prenom: string | null };
type ChantierRef = { id: number; reference: string; adresse: string; client: { id: number; nom: string } };

export interface Garantie {
  id: number;
  chantierId: number;
  type: GarantieType;
  libelle: string | null;
  dateDebut: string;
  dateFin: string;
  conditions: string | null;
  etat: EtatGarantie;
  chantier: ChantierRef;
  documents: Fichier[];
  _count: { tickets: number };
}

export interface Reserve {
  id: number;
  chantierId: number;
  description: string;
  localisation: string | null;
  origine: string;
  dateConstat: string;
  dateEcheance: string | null;
  statut: ReserveStatut;
  dateLevee: string | null;
  commentaireLevee: string | null;
  chantier: ChantierRef;
  responsable: Person | null;
  leveePar: Person | null;
  sousTraitant: { id: number; nom: string } | null;
  preuves: Fichier[];
}

export interface GarantiesResume {
  garantiesActives: number;
  garantiesBientot: number;
  reservesOuvertes: number;
  reservesEnRetard: number;
}

export interface GarantieTicket {
  chantierId: number | null;
  decision: {
    garantieId: number | null;
    garantieDecision: 'COUVERT' | 'NON_COUVERT' | null;
    garantieMotif: string | null;
    garantieDecideAt: string | null;
    garantieDecidePar: Person | null;
    garantie: { id: number; type: GarantieType; libelle: string | null; dateDebut: string; dateFin: string } | null;
  };
  garanties: { id: number; type: GarantieType; libelle: string | null; dateDebut: string; dateFin: string; conditions: string | null; couvre: boolean; etat: EtatGarantie }[];
  reservesOuvertes: { id: number; description: string; localisation: string | null; dateEcheance: string | null; statut: ReserveStatut }[];
}

export const reserveEnRetard = (r: Pick<Reserve, 'statut' | 'dateEcheance'>) =>
  r.statut !== 'LEVEE' && !!r.dateEcheance && new Date(r.dateEcheance) < new Date();

export interface GarantiesQuery { page?: number; chantierId?: number; etat?: EtatGarantie }
export interface ReservesQuery { page?: number; chantierId?: number; statut?: ReserveStatut; enRetard?: boolean }

export const useGaranties = (q: GarantiesQuery) =>
  useQuery({
    queryKey: ['garanties', 'list', q],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get<PaginatedResponse<Garantie>>('/garanties', { params: { limit: 50, ...q } })).data,
  });

export const useReserves = (q: ReservesQuery) =>
  useQuery({
    queryKey: ['garanties', 'reserves', q],
    placeholderData: keepPreviousData,
    queryFn: async () => (await api.get<PaginatedResponse<Reserve>>('/reserves', { params: { limit: 50, ...q } })).data,
  });

export const useGarantiesResume = () =>
  useQuery({ queryKey: ['garanties', 'resume'], queryFn: async () => (await api.get<GarantiesResume>('/garanties/resume')).data });

export const useReserveOptions = (enabled: boolean) =>
  useQuery({
    queryKey: ['garanties', 'reserve-options'],
    enabled,
    staleTime: 60_000,
    queryFn: async () =>
      (await api.get<{ personnes: (Person & { role: string })[]; sousTraitants: { id: number; nom: string }[] }>('/reserves/options')).data,
  });

export const useGarantieTicket = (ticketId: number) =>
  useQuery({ queryKey: ['sav', ticketId, 'garantie'], queryFn: async () => (await api.get<GarantieTicket>(`/sav/${ticketId}/garantie`)).data });

/** Every write refreshes all the warranty lists (they are small). */
export function useGarantiesMutation<V, R = unknown>(fn: (v: V) => Promise<R>, extraKeys: unknown[][] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['garanties'] });
      for (const k of extraKeys) await qc.invalidateQueries({ queryKey: k });
    },
  });
}

/** Form of files to send: photos reduced and total checked first (Vercel: 4.5 MB per request). */
export const filesForm = async (field: string, files: File[]) => {
  const form = new FormData();
  (await preparerEnvoi(files)).forEach((f) => form.append(field, f));
  return form;
};
