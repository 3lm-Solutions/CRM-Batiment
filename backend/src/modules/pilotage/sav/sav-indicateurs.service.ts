import { Controller, Get, Header, Injectable, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { type AuthUser, BUREAU, CurrentUser, Roles } from '../../../common';
import { Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  aEteRouvert,
  classeurXml,
  delaiPriseEnChargeHeures,
  moyenne,
  pct,
  round1,
  statsSousTraitants,
} from './sav-indicateurs';
import { savScope } from './sav-scope';

export class IndicateursQueryDto {
  @ApiPropertyOptional({ default: 90 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(7)
  @Max(730)
  jours?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() chantierId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() technicienId?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) categorie?: string;
}

/** CDC SAV 7: the remaining indicators, with filters, and their Excel export. */
@Injectable()
export class SavIndicateursService {
  constructor(private readonly prisma: PrismaService) {}

  async indicateurs(user: AuthUser, q: IndicateursQueryDto, now = new Date()) {
    const jours = q.jours ?? 90;
    const depuis = new Date(now.getTime() - jours * 86_400_000);
    const filtre: Prisma.SavTicketWhereInput = {
      AND: [
        savScope(user),
        {
          chantierId: q.chantierId,
          categorie: q.categorie
            ? (q.categorie as Prisma.SavTicketWhereInput['categorie'])
            : undefined,
          ...(q.technicienId && {
            OR: [
              { assignedToId: q.technicienId },
              { interventions: { some: { technicienId: q.technicienId } } },
            ],
          }),
        },
      ],
    };
    const [tickets, interventions, enquetes, missions] = await Promise.all([
      this.prisma.savTicket.findMany({
        where: { ...filtre, createdAt: { gte: depuis } },
        select: {
          id: true,
          createdAt: true,
          statut: true,
          historique: { select: { statut: true, createdAt: true } },
        },
      }),
      this.prisma.savIntervention.findMany({
        where: { ticket: filtre, debut: { gte: depuis }, technicienId: q.technicienId },
        select: {
          statut: true,
          nbReports: true,
          debut: true,
          fin: true,
          technicien: { select: { id: true, nom: true, prenom: true } },
        },
      }),
      this.prisma.savEnquete.findMany({
        where: { ticket: filtre, envoyeeAt: { gte: depuis } },
        select: {
          reponduAt: true,
          note: true,
          ticket: { select: { chantier: { select: { id: true, reference: true } } } },
        },
      }),
      this.prisma.missionSousTraitance.findMany({
        where: { ticket: filtre, createdAt: { gte: depuis } },
        select: {
          statut: true,
          transmiseAt: true,
          accepteeAt: true,
          nbReprises: true,
          valideeAt: true,
          sousTraitant: { select: { id: true, nom: true } },
        },
      }),
    ]);

    const delais = tickets
      .map((t) => delaiPriseEnChargeHeures(t.createdAt, t.historique))
      .filter((x): x is number => x !== null);
    const resolus = tickets.filter((t) => t.statut === 'RESOLU' || t.statut === 'CLOTURE');
    const rouverts = tickets.filter((t) => aEteRouvert(t.historique));
    const fermees = interventions.filter((i) => i.statut === 'REALISEE');
    const passees = interventions.filter((i) => i.statut !== 'ANNULEE' && i.debut < now);

    const parChantier = new Map<number, { id: number; reference: string; notes: number[] }>();
    for (const e of enquetes) {
      const c = e.ticket.chantier;
      if (!c || e.note === null) continue;
      const x = parChantier.get(c.id) ?? { id: c.id, reference: c.reference, notes: [] };
      x.notes.push(e.note);
      parChantier.set(c.id, x);
    }
    const parTechnicien = new Map<
      number,
      { id: number; nom: string; realisees: number; reportees: number; annulees: number }
    >();
    for (const i of interventions) {
      if (!i.technicien) continue;
      const x = parTechnicien.get(i.technicien.id) ?? {
        id: i.technicien.id,
        nom: [i.technicien.prenom, i.technicien.nom].filter(Boolean).join(' '),
        realisees: 0,
        reportees: 0,
        annulees: 0,
      };
      if (i.statut === 'REALISEE') x.realisees++;
      if (i.statut === 'ANNULEE') x.annulees++;
      if (i.nbReports > 0) x.reportees++;
      parTechnicien.set(i.technicien.id, x);
    }

    return {
      periode: { jours, depuis },
      kpis: {
        tickets: tickets.length,
        delaiPriseEnChargeHeures: moyenne(delais),
        tauxResolution: pct(resolus.length, tickets.length),
        tauxReouverture: pct(rouverts.length, resolus.length || tickets.length),
        tauxRespectRdv: pct(fermees.filter((i) => i.nbReports === 0).length, passees.length),
        tauxReponseEnquete: pct(enquetes.filter((e) => e.reponduAt).length, enquetes.length),
        satisfactionMoyenne: moyenne(enquetes.filter((e) => e.note !== null).map((e) => e.note!)),
      },
      interventions: {
        planifiees: interventions.filter((i) => i.statut === 'PLANIFIEE').length,
        enCours: interventions.filter((i) => i.statut === 'EN_COURS').length,
        realisees: fermees.length,
        annulees: interventions.filter((i) => i.statut === 'ANNULEE').length,
        reportees: interventions.filter((i) => i.nbReports > 0).length,
        dureeMoyenneHeures: moyenne(
          fermees
            .filter((i) => i.fin)
            .map((i) => round1((i.fin.getTime() - i.debut.getTime()) / 3_600_000)),
        ),
      },
      satisfactionParChantier: [...parChantier.values()]
        .map((c) => ({
          id: c.id,
          reference: c.reference,
          reponses: c.notes.length,
          moyenne: moyenne(c.notes),
        }))
        .sort((a, b) => (a.moyenne ?? 0) - (b.moyenne ?? 0)),
      parTechnicien: [...parTechnicien.values()].sort((a, b) => b.realisees - a.realisees),
      sousTraitants: statsSousTraitants(missions),
    };
  }

  async exportXls(user: AuthUser, q: IndicateursQueryDto) {
    const r = await this.indicateurs(user, q);
    const v = (n: number | null) => (n === null ? null : n);
    return classeurXml([
      {
        nom: 'Indicateurs',
        lignes: [
          ['Indicateur', 'Valeur'],
          ['Période (jours)', r.periode.jours],
          ['Tickets créés', r.kpis.tickets],
          ['Délai moyen de prise en charge (h)', v(r.kpis.delaiPriseEnChargeHeures)],
          ['Taux de résolution (%)', v(r.kpis.tauxResolution)],
          ['Taux de réouverture (%)', v(r.kpis.tauxReouverture)],
          ['Respect des rendez-vous (%)', v(r.kpis.tauxRespectRdv)],
          ['Taux de réponse aux enquêtes (%)', v(r.kpis.tauxReponseEnquete)],
          ['Satisfaction moyenne (/5)', v(r.kpis.satisfactionMoyenne)],
          ['Interventions planifiées', r.interventions.planifiees],
          ['Interventions réalisées', r.interventions.realisees],
          ['Interventions annulées', r.interventions.annulees],
          ['Interventions reportées', r.interventions.reportees],
          ['Durée moyenne d’intervention (h)', v(r.interventions.dureeMoyenneHeures)],
        ],
      },
      {
        nom: 'Techniciens',
        lignes: [
          ['Technicien', 'Réalisées', 'Reportées', 'Annulées'],
          ...r.parTechnicien.map((t) => [t.nom, t.realisees, t.reportees, t.annulees]),
        ],
      },
      {
        nom: 'Sous-traitants',
        lignes: [
          [
            'Sous-traitant',
            'Missions',
            'Délai d’acceptation (h)',
            'Refus (%)',
            'Reprises (%)',
            'Validées du 1er coup (%)',
          ],
          ...r.sousTraitants.map((s) => [
            s.nom,
            s.missions,
            v(s.delaiAcceptationHeures),
            v(s.tauxRefus),
            v(s.tauxReprise),
            v(s.tauxPremierPassage),
          ]),
        ],
      },
      {
        nom: 'Satisfaction par chantier',
        lignes: [
          ['Chantier', 'Réponses', 'Moyenne /5'],
          ...r.satisfactionParChantier.map((c) => [c.reference, c.reponses, v(c.moyenne)]),
        ],
      },
    ]);
  }
}

const LECTURE = [...BUREAU, Role.RESPONSABLE_SAV];

@ApiTags('SAV')
@ApiBearerAuth()
@Controller('sav-indicateurs')
export class SavIndicateursController {
  constructor(private readonly service: SavIndicateursService) {}

  @Roles(...LECTURE)
  @Get()
  @ApiOperation({ summary: 'Indicateurs SAV complémentaires (CDC 7), filtrables' })
  get(@CurrentUser() user: AuthUser, @Query() q: IndicateursQueryDto) {
    return this.service.indicateurs(user, q);
  }

  @Roles(...LECTURE)
  @Get('export.xls')
  @Header('Content-Type', 'application/vnd.ms-excel; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="indicateurs-sav.xls"')
  async export(@CurrentUser() user: AuthUser, @Query() q: IndicateursQueryDto) {
    return new StreamableFile(Buffer.from(await this.service.exportXls(user, q), 'utf8'));
  }
}
