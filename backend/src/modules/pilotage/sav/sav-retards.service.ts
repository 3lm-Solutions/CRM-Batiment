import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { type AuthUser } from '../../../common';
import { Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { joursDeRetard, SAV_TERMINE } from './sav-delais';
import { type SavRetardEvent, SavEvents } from './sav.events';

/**
 * Due dates and delays of after-sales tickets: hourly overdue alert (once per due date,
 * urgent tickets have a 1-day deadline), and the delay figures of the SAV page.
 */
@Injectable()
export class SavRetardsService {
  private readonly logger = new Logger(SavRetardsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, { timeZone: 'Europe/Paris' })
  async alerter(now: Date = new Date()): Promise<number> {
    const tickets = await this.prisma.savTicket.findMany({
      where: {
        statut: { notIn: SAV_TERMINE },
        dateEcheance: { lt: now },
        retardNotifieAt: null,
      },
      select: {
        id: true,
        companyId: true,
        reference: true,
        titre: true,
        priorite: true,
        assignedToId: true,
        dateEcheance: true,
      },
    });
    if (!tickets.length) return 0;
    // Mark first (conditional): two app instances never alert twice for the same ticket
    const { count } = await this.prisma.savTicket.updateMany({
      where: { id: { in: tickets.map((t) => t.id) }, retardNotifieAt: null },
      data: { retardNotifieAt: now },
    });
    if (count !== tickets.length) return 0;
    for (const t of tickets) {
      this.events.emit(SavEvents.RETARD, {
        companyId: t.companyId,
        ticketId: t.id,
        reference: t.reference,
        titre: t.titre,
        priorite: t.priorite,
        assignedToId: t.assignedToId,
        dateEcheance: t.dateEcheance!,
      } satisfies SavRetardEvent);
    }
    this.logger.log(`SAV : ${tickets.length} ticket(s) passé(s) en retard`);
    return tickets.length;
  }

  /**
   * Overdue tickets now, and over the last `jours` days (by resolution date): share solved on time
   * and average delay of the late ones. The chef de chantier sees only his own tickets.
   */
  async stats(user: AuthUser, jours = 90, now: Date = new Date()) {
    const scope: Prisma.SavTicketWhereInput =
      user.role === Role.CHEF_CHANTIER
        ? {
            companyId: user.companyId,
            OR: [{ assignedToId: user.id }, { chantier: { chefChantierId: user.id } }],
          }
        : { companyId: user.companyId };
    const depuis = new Date(now.getTime() - jours * 86_400_000);

    const [enRetard, resolus] = await Promise.all([
      this.prisma.savTicket.findMany({
        where: { ...scope, statut: { notIn: SAV_TERMINE }, dateEcheance: { lt: now } },
        orderBy: { dateEcheance: 'asc' },
        select: {
          id: true,
          reference: true,
          titre: true,
          statut: true,
          priorite: true,
          dateEcheance: true,
          client: { select: { id: true, nom: true } },
          assignedTo: { select: { id: true, nom: true, prenom: true } },
        },
      }),
      this.prisma.savTicket.findMany({
        where: {
          ...scope,
          statut: { in: ['RESOLU', 'CLOTURE'] },
          dateResolution: { gte: depuis },
          dateEcheance: { not: null },
        },
        select: { statut: true, dateEcheance: true, dateResolution: true },
      }),
    ]);

    const retards = resolus.map((t) => joursDeRetard(t, now));
    const enRetardResolus = retards.filter((j) => j > 0);
    return {
      jours,
      enRetard: enRetard.length,
      tickets: enRetard.slice(0, 10).map((t) => ({ ...t, joursDeRetard: joursDeRetard(t, now) })),
      resolus: resolus.length,
      tauxDansLesDelais: resolus.length
        ? Math.round(((resolus.length - enRetardResolus.length) / resolus.length) * 100)
        : null,
      retardMoyenJours: enRetardResolus.length
        ? Math.round((enRetardResolus.reduce((a, b) => a + b, 0) / enRetardResolus.length) * 10) /
          10
        : null,
    };
  }
}
