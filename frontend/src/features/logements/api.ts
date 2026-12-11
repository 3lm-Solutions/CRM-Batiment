import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Logement {
  id: number;
  chantierId: number;
  batiment: string;
  etage: string | null;
  numero: string;
  type: string | null;
  surface: string | number | null;
  partieCommune: boolean;
  clientId: number | null;
  notes: string | null;
  client: { id: number; nom: string; prenom: string | null } | null;
  _count: { savTickets: number; reserves: number; equipements: number };
}
export type LogementOption = Pick<Logement, 'id' | 'batiment' | 'etage' | 'numero' | 'partieCommune'>;
export interface LogementInput {
  batiment?: string;
  etage?: string | null;
  numero: string;
  type?: string | null;
  surface?: number | null;
  partieCommune?: boolean;
  notes?: string | null;
}
export interface ImportRapport { lignes: number; crees: number; misAJour: number; erreurs: { ligne: number; message: string }[]; simulation: boolean }

export const logementLabel = (l: Pick<Logement, 'batiment' | 'numero' | 'partieCommune' | 'etage'>) =>
  `${l.partieCommune ? 'Partie commune · ' : ''}${l.batiment ? `Bât. ${l.batiment} · ` : ''}${l.numero}${l.etage ? ` (étage ${l.etage})` : ''}`;

export const useLogements = (chantierId: number) =>
  useQuery({ queryKey: ['logements', chantierId], queryFn: async () => (await api.get<Logement[]>(`/chantiers/${chantierId}/logements`)).data });

export const useLogementOptions = (chantierId: number | null) =>
  useQuery({
    queryKey: ['logements', chantierId, 'options'],
    enabled: !!chantierId,
    queryFn: async () => (await api.get<LogementOption[]>(`/chantiers/${chantierId}/logements/options`)).data,
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ['logements'] });
}

export function useSaveLogement(chantierId: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, ...body }: LogementInput & { id?: number }) =>
      (id ? await api.patch<Logement>(`/logements/${id}`, body) : await api.post<Logement>(`/chantiers/${chantierId}/logements`, body)).data,
    onSuccess: inv,
  });
}

export function useDeleteLogement() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api.delete(`/logements/${id}`), onSuccess: inv });
}

export function useImportLogements(chantierId: number) {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async ({ csv, simulation }: { csv: string; simulation: boolean }) =>
      (await api.post<ImportRapport>(`/chantiers/${chantierId}/logements/import`, { csv }, { params: { simulation: simulation ? 1 : undefined } })).data,
    onSuccess: (r) => { if (!r.simulation) inv(); },
  });
}
