import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Tone } from '@/components/ui';
import { api } from '@/lib/api';

type Person = { id: number; nom: string; prenom: string | null };
export type OrdreStatut = 'A_VALIDER' | 'A_PLANIFIER' | 'PLANIFIE' | 'EN_COURS' | 'REALISE' | 'REPORTE' | 'ANNULE';
export const ORDRE_STATUTS: Record<OrdreStatut, [string, Tone]> = {
  A_VALIDER: ['À valider', 'amber'],
  A_PLANIFIER: ['À planifier', 'blue'],
  PLANIFIE: ['Planifié', 'blue'],
  EN_COURS: ['En cours', 'amber'],
  REALISE: ['Réalisé', 'green'],
  REPORTE: ['Reporté', 'amber'],
  ANNULE: ['Annulé', 'slate'],
};
export const PLAN_STATUTS: Record<string, [string, Tone]> = {
  ACTIF: ['Actif', 'green'],
  SUSPENDU: ['Suspendu', 'amber'],
  RESILIE: ['Résilié', 'slate'],
  TERMINE: ['Terminé', 'slate'],
};
export const CATEGORIES = ['Climatisation', 'Chaudière', 'Pompe à chaleur', 'VMC', 'Ascenseur', 'Porte de garage', 'Désenfumage', 'Extincteurs', 'Chauffe-eau', 'Autre'];

export interface PointChecklist { libelle: string; fait: boolean; commentaire?: string | null }
export interface Ordre {
  id: number;
  reference: string;
  statut: OrdreStatut;
  echeance: string;
  debut: string | null;
  fin: string | null;
  checklist: PointChecklist[];
  rapport: string | null;
  releves: string | null;
  motif: string | null;
  nbReports: number;
  realiseAt: string | null;
  enRetard: boolean;
  plan: { id: number; libelle: string; periodiciteMois: number; toleranceJours: number };
  equipement: { id: number; categorie: string; marque: string | null; modele: string | null; chantier: { id: number; reference: string; adresse: string }; logement: { batiment: string; numero: string } | null };
  technicien: Person | null;
  sousTraitant: { id: number; nom: string } | null;
  ticketsCorrectifs: { id: number; reference: string; statut: string }[];
  photos?: { id: number; nom: string; mime: string; savPhase: 'AVANT' | 'PENDANT' | 'APRES' | null; legende: string | null; createdAt: string }[];
}
export interface Plan {
  id: number;
  libelle: string;
  periodiciteMois: number;
  prochaineEcheance: string;
  checklist: string[];
  statut: string;
  contratReference: string | null;
  contratFin: string | null;
  delaiPrevenanceJours: number;
  toleranceJours: number;
  validationRequise: boolean;
  technicien: Person | null;
  sousTraitant: { id: number; nom: string } | null;
}
export interface Equipement {
  id: number;
  chantierId: number;
  categorie: string;
  marque: string | null;
  modele: string | null;
  numeroSerie: string | null;
  reference: string | null;
  localisation: string | null;
  dateInstallation: string | null;
  fournisseur: string | null;
  garantieFin: string | null;
  dureeVieAnnees: number | null;
  conditionsEntretien: string | null;
  actif: boolean;
  chantier: { id: number; reference: string; adresse: string; client: Person };
  logement: { id: number; batiment: string; numero: string; partieCommune: boolean; etage: string | null } | null;
  plans: { id: number; libelle: string; prochaineEcheance: string }[];
}
export interface EquipementDetail extends Omit<Equipement, 'plans'> {
  plans: Plan[];
  ordres: Ordre[];
  savTickets: { id: number; reference: string; titre: string; statut: string; createdAt: string }[];
}
export interface TableauMaintenance {
  equipements: number;
  plansActifs: number;
  parStatut: Partial<Record<OrdreStatut, number>>;
  aVenir30j: number;
  enRetard: number;
  realisesAnnee: number;
  tauxRespect: number | null;
  correctifsAnnee: number;
  contratsAEcheance: { id: number; libelle: string; contratFin: string; equipement: { id: number; categorie: string; chantier: { reference: string } } }[];
}

export const equipementLabel = (e: { categorie: string; marque: string | null; modele: string | null }) => [e.categorie, e.marque, e.modele].filter(Boolean).join(' · ');

export const useTableauMaintenance = () =>
  useQuery({ queryKey: ['maintenance', 'tableau'], queryFn: async () => (await api.get<TableauMaintenance>('/maintenance/tableau-de-bord')).data });

export const useOrdres = (q: { statut?: string; retard?: boolean; chantierId?: number }) =>
  useQuery({
    queryKey: ['maintenance', 'ordres', q],
    queryFn: async () => (await api.get<Ordre[]>('/maintenance/ordres', { params: { statut: q.statut || undefined, retard: q.retard ? 1 : undefined, chantierId: q.chantierId } })).data,
  });

export const useEquipements = (q: { chantierId?: number; search?: string }) =>
  useQuery({ queryKey: ['maintenance', 'equipements', q], queryFn: async () => (await api.get<Equipement[]>('/maintenance/equipements', { params: q })).data });

export const useEquipement = (id: number) =>
  useQuery({ queryKey: ['maintenance', 'equipement', id], queryFn: async () => (await api.get<EquipementDetail>(`/maintenance/equipements/${id}`)).data });

function useMaint<T, R = unknown>(fn: (v: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['maintenance'] }) });
}

export const useOrdreAction = () =>
  useMaint(async ({ id, action, body }: { id: number; action: 'valider' | 'planifier' | 'demarrer' | 'cloturer' | 'reporter' | 'annuler' | 'correctif'; body?: unknown }) =>
    (await api.post(`/maintenance/ordres/${id}/${action}`, body ?? {})).data as { id?: number; reference?: string },
  );

export const useSaveEquipement = () =>
  useMaint(async ({ id, ...body }: Record<string, unknown> & { id?: number }) =>
    (id ? await api.patch<Equipement>(`/maintenance/equipements/${id}`, body) : await api.post<Equipement>('/maintenance/equipements', body)).data,
  );

export const useSavePlan = () =>
  useMaint(async ({ id, equipementId, ...body }: Record<string, unknown> & { id?: number; equipementId?: number }) =>
    (id ? await api.patch(`/maintenance/plans/${id}`, body) : await api.post(`/maintenance/equipements/${equipementId}/plans`, body)).data,
  );

export const useImportEquipements = (chantierId: number) =>
  useMaint(async ({ csv, simulation }: { csv: string; simulation: boolean }) =>
    (await api.post<{ lignes: number; crees: number; misAJour: number; erreurs: { ligne: number; message: string }[]; simulation: boolean }>(
      `/maintenance/chantiers/${chantierId}/equipements/import`, { csv }, { params: { simulation: simulation ? 1 : undefined } },
    )).data,
  );
