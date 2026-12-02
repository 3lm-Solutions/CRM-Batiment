export const SavEvents = { CREE: 'sav.cree', ASSIGNE: 'sav.assigne', RETARD: 'sav.retard' } as const;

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
