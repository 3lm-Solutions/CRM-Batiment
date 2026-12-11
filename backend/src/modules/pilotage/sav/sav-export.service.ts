import { Injectable } from '@nestjs/common';
import { type AuthUser, BusinessException } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { joursDeRetard } from './sav-delais';
import type { QuerySavDto } from './sav.dto';
import { SavService } from './sav.service';
import { dateFr, nombreFr, toCsv } from './sav-export';

/** Above this, narrow the filters (the file stays readable in Excel, the request fast). */
export const EXPORT_MAX = 5000;

const CATEGORIES: Record<string, string> = {
  DEFAUT_TRAVAUX: 'Défaut de travaux',
  RETARD: 'Retard',
  FACTURATION: 'Facturation',
  QUALITE: 'Qualité',
  SAV_TECHNIQUE: 'SAV technique',
  AUTRE: 'Autre',
};
const STATUTS: Record<string, string> = {
  A_QUALIFIER: 'À qualifier',
  OUVERT: 'Ouvert',
  PLANIFIE: 'Planifié',
  EN_COURS: 'En cours',
  EN_ATTENTE_CLIENT: 'En attente client',
  RESOLU: 'Résolu',
  CLOTURE: 'Clôturé',
  REJETE: 'Rejeté',
};
const PRIORITES: Record<string, string> = {
  BASSE: 'Basse',
  NORMALE: 'Normale',
  HAUTE: 'Haute',
  URGENTE: 'Urgente',
};

const nom = (p: { nom: string; prenom: string | null } | null) =>
  p ? [p.prenom, p.nom].filter(Boolean).join(' ') : '';

/** Tickets of the list (same filters and role scope) as a CSV file for Excel. */
@Injectable()
export class SavExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sav: SavService,
  ) {}

  async ticketsCsv(user: AuthUser, query: QuerySavDto, now: Date = new Date()): Promise<string> {
    const where = this.sav.where(user, query);
    const total = await this.prisma.savTicket.count({ where });
    if (total > EXPORT_MAX)
      throw new BusinessException(
        'EXPORT_TROP_GRAND',
        `${total} tickets correspondent : affinez les filtres (${EXPORT_MAX} au maximum).`,
      );
    const rows = await this.prisma.savTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        reference: true,
        titre: true,
        statut: true,
        priorite: true,
        categorie: true,
        origine: true,
        createdAt: true,
        dateEcheance: true,
        dateResolution: true,
        client: { select: { nom: true, prenom: true } },
        chantier: { select: { reference: true } },
        facture: { select: { reference: true } },
        assignedTo: { select: { nom: true, prenom: true } },
        sousTraitant: { select: { nom: true } },
        _count: { select: { interventions: { where: { statut: 'REALISEE' } } } },
        enquete: { select: { note: true, commentaire: true } },
      },
    });
    // Same rule as the screen: the chef de chantier never sees invoices
    const voitFactures = user.role !== Role.CHEF_CHANTIER;
    const headers = [
      'Référence',
      'Titre',
      'Client',
      'Chantier',
      ...(voitFactures ? ['Facture'] : []),
      'Catégorie',
      'Priorité',
      'Statut',
      'Origine',
      'Assigné à',
      'Sous-traitant',
      'Ouvert le',
      'Échéance',
      'Résolu le',
      'Jours de retard',
      'Délai de résolution (j)',
      'Interventions réalisées',
      'Note satisfaction',
      'Commentaire client',
    ];
    const data = rows.map((t) => [
      t.reference,
      t.titre,
      nom(t.client),
      t.chantier?.reference ?? '',
      ...(voitFactures ? [t.facture?.reference ?? ''] : []),
      CATEGORIES[t.categorie] ?? t.categorie,
      PRIORITES[t.priorite] ?? t.priorite,
      STATUTS[t.statut] ?? t.statut,
      t.origine === 'ESPACE_CLIENT' ? 'Espace client' : 'Interne',
      nom(t.assignedTo),
      t.sousTraitant?.nom ?? '',
      dateFr(t.createdAt),
      dateFr(t.dateEcheance),
      dateFr(t.dateResolution),
      joursDeRetard(t, now) || '',
      t.dateResolution
        ? nombreFr(
            Math.round(((t.dateResolution.getTime() - t.createdAt.getTime()) / 86_400_000) * 10) /
              10,
          )
        : '',
      t._count.interventions,
      t.enquete?.note ?? '',
      t.enquete?.commentaire ?? '',
    ]);
    return toCsv(headers, data);
  }
}
