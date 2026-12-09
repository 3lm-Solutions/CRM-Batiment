import type { GarantieType } from '../../../generated/prisma/client';

export const GarantieEvents = {
  EXPIRE_BIENTOT: 'garantie.expire-bientot',
  RESERVE_RETARD: 'reserve.retard',
} as const;

export interface GarantieExpireEvent {
  companyId: number;
  garantieId: number;
  type: GarantieType;
  libelle: string | null;
  dateFin: Date;
  chantierId: number;
  chantierReference: string;
}

export interface ReserveRetardEvent {
  companyId: number;
  reserveId: number;
  description: string;
  dateEcheance: Date;
  responsableId: number | null;
  chantierId: number;
  chantierReference: string;
}
