import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Person = { id: number; nom: string; prenom: string | null };

/** Skills offered in the forms (same list as the API's sav-affectation.ts; free values allowed). */
export const COMPETENCES = [
  'Plomberie', 'Électricité', 'Chauffage', 'Climatisation', 'Étanchéité', 'Menuiserie',
  'Carrelage', 'Peinture / finitions', 'Maçonnerie', 'Serrurerie', 'Ascenseurs',
];

export const ABSENCE_TYPES: Record<string, string> = { CONGE: 'Congé', ABSENCE: 'Absence', FORMATION: 'Formation', AUTRE: 'Autre' };

export interface PlanningIntervention {
  id: number;
  debut: string;
  fin: string;
  statut: 'PLANIFIEE' | 'EN_COURS' | 'REALISEE' | 'ANNULEE';
  nbReports: number;
  consignes: string | null;
  technicien: Person | null;
  ticket: {
    id: number;
    reference: string;
    titre: string;
    priorite: string;
    statut: string;
    client: { nom: string; prenom: string | null };
    chantier: { reference: string; adresse: string } | null;
    sousTraitant: { nom: string } | null;
  };
}
export interface Absence { id: number; userId: number; debut: string; fin: string; type: string; motif: string | null; user?: Person }
export interface Technicien extends Person {
  role: string;
  telephone: string | null;
  competences: string[];
  zones: string[];
  habilitations: string[];
}
export interface MembreEquipe extends Technicien { chargeSemaine: number; absences: Absence[] }
export interface Planning {
  interventions: PlanningIntervention[];
  absences: Absence[];
  techniciens: Technicien[];
  surcharges: { technicienId: number; jour: string; interventions: number }[];
}
export interface Suggestion { id: number; nom: string; eligible: boolean; score: number; raisons: string[] }

export function usePlanning(debut: Date, fin: Date, technicienId?: number) {
  return useQuery({
    queryKey: ['sav-planning', debut.toISOString(), fin.toISOString(), technicienId],
    queryFn: () => api.get<Planning>('/sav-planning', { params: { debut: debut.toISOString(), fin: fin.toISOString(), technicienId } }).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useEquipe() {
  return useQuery({ queryKey: ['sav-planning', 'equipe'], queryFn: () => api.get<MembreEquipe[]>('/sav-planning/equipe').then((r) => r.data) });
}

export function useProfilTechnicien() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, ...body }: { userId: number; competences: string[]; zones: string[]; habilitations: string[] }) =>
      api.patch(`/sav-planning/equipe/${userId}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav-planning'] }),
  });
}

export function useAjouterAbsence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { userId: number; debut: string; fin: string; type: string; motif?: string }) =>
      api.post<{ absence: Absence; aDeplacer: { id: number; debut: string; ticket: { id: number; reference: string } }[] }>('/sav-planning/absences', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav-planning'] }),
  });
}

export function useSupprimerAbsence() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/sav-planning/absences/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sav-planning'] }),
  });
}

export function useSuggestions(ticketId: number, debut: string | null, fin: string | null, enabled = true) {
  return useQuery({
    queryKey: ['sav-suggestions', ticketId, debut, fin],
    queryFn: () =>
      api
        .get<{ competenceRequise: string | null; departement: string | null; suggestions: Suggestion[] }>(`/sav/${ticketId}/suggestions`, { params: { debut, fin } })
        .then((r) => r.data),
    enabled: enabled && !!debut && !!fin && debut < fin,
  });
}
