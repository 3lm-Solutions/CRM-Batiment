export const SavEvents = {
  CREE: 'sav.cree',
  ASSIGNE: 'sav.assigne',
  RETARD: 'sav.retard',
  SOUS_TRAITANT: 'sav.sous-traitant',
  MISSION: 'sav.mission',
} as const;

/** A ticket just went past its due date (sent once per due date). */
export interface SavRetardEvent extends SavEvent {
  dateEcheance: Date;
}

export interface SavEvent {
  companyId: number;
  ticketId: number;
  reference: string;
  titre: string;
  priorite: string;
  assignedToId: number | null;
}

/** A ticket about a subcontractor's product was sent to him. */
export interface SavSousTraitantEvent {
  companyId: number;
  ticketId: number;
  reference: string;
  titre: string;
  sousTraitantNom: string;
  /** null: no active portal account — the responsable SAV must handle it */
  sousTraitantUserId: number | null;
}

/** CDC SAV 14: a step of a subcontracted mission, for the notifications. */
export interface MissionEvent {
  companyId: number;
  missionId: number;
  ticketId: number;
  reference: string;
  titre: string;
  sousTraitantNom: string;
  /** Active portal account of the subcontractor, if any */
  sousTraitantUserId: number | null;
  type:
    | 'A_TRANSMETTRE'
    | 'TRANSMISE'
    | 'ACCEPTEE'
    | 'REFUSEE'
    | 'INFOS'
    | 'RDV_PROPOSE'
    | 'PLANIFIEE'
    | 'RDV_REFUSE'
    | 'CR_SOUMIS'
    | 'VALIDEE'
    | 'REPRISE_DEMANDEE'
    | 'ANNULEE'
    | 'SANS_REPONSE';
  detail: string | null;
}
