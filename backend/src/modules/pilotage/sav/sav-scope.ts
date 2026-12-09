import type { AuthUser } from '../../../common';
import { Prisma, Role } from '../../../generated/prisma/client';
import { MISSION_VISIBLE } from './sav-missions.service';

/** Tickets a user may see: the whole company, or — chef de chantier — his own and his job sites'. */
export function savScope(user: AuthUser): Prisma.SavTicketWhereInput {
  // Subcontractor: only the tickets about the products he made
  if (user.role === Role.SOUS_TRAITANT)
    return {
      companyId: user.companyId,
      missions: { some: { sousTraitant: { userId: user.id }, statut: { in: MISSION_VISIBLE } } },
    };
  return user.role === Role.CHEF_CHANTIER
    ? {
        companyId: user.companyId,
        OR: [{ assignedToId: user.id }, { chantier: { chefChantierId: user.id } }],
      }
    : { companyId: user.companyId };
}
