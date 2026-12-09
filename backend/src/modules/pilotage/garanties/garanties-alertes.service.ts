import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../../prisma/prisma.service';
import { filtreEtat } from './garanties-rules';
import {
  GarantieEvents,
  type GarantieExpireEvent,
  type ReserveRetardEvent,
} from './garanties.events';

/**
 * CDC SAV 4.4: every morning, alert the responsable SAV of the warranties ending within 30 days
 * and of the reservations past their due date. Once each (reset when the date changes).
 */
@Injectable()
export class GarantiesAlertesService {
  private readonly logger = new Logger(GarantiesAlertesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  @Cron('0 8 * * *', { timeZone: 'Europe/Paris' })
  async alerter(now: Date = new Date()) {
    return { garanties: await this.garanties(now), reserves: await this.reserves(now) };
  }

  async garanties(now: Date) {
    const rows = await this.prisma.garantie.findMany({
      where: { ...filtreEtat('BIENTOT', now), alerteNotifieeAt: null },
      select: {
        id: true,
        companyId: true,
        type: true,
        libelle: true,
        dateFin: true,
        chantier: { select: { id: true, reference: true } },
      },
    });
    if (!rows.length) return 0;
    // Mark first (conditional): two app instances never alert twice
    const { count } = await this.prisma.garantie.updateMany({
      where: { id: { in: rows.map((r) => r.id) }, alerteNotifieeAt: null },
      data: { alerteNotifieeAt: now },
    });
    if (count !== rows.length) return 0;
    for (const g of rows)
      this.events.emit(GarantieEvents.EXPIRE_BIENTOT, {
        companyId: g.companyId,
        garantieId: g.id,
        type: g.type,
        libelle: g.libelle,
        dateFin: g.dateFin,
        chantierId: g.chantier.id,
        chantierReference: g.chantier.reference,
      } satisfies GarantieExpireEvent);
    this.logger.log(`${rows.length} garantie(s) proche(s) de l’échéance`);
    return rows.length;
  }

  async reserves(now: Date) {
    const rows = await this.prisma.reserve.findMany({
      where: { statut: { not: 'LEVEE' }, dateEcheance: { lt: now }, retardNotifieAt: null },
      select: {
        id: true,
        companyId: true,
        description: true,
        dateEcheance: true,
        responsableId: true,
        chantier: { select: { id: true, reference: true } },
      },
    });
    if (!rows.length) return 0;
    const { count } = await this.prisma.reserve.updateMany({
      where: { id: { in: rows.map((r) => r.id) }, retardNotifieAt: null },
      data: { retardNotifieAt: now },
    });
    if (count !== rows.length) return 0;
    for (const r of rows)
      this.events.emit(GarantieEvents.RESERVE_RETARD, {
        companyId: r.companyId,
        reserveId: r.id,
        description: r.description,
        dateEcheance: r.dateEcheance!,
        responsableId: r.responsableId,
        chantierId: r.chantier.id,
        chantierReference: r.chantier.reference,
      } satisfies ReserveRetardEvent);
    this.logger.log(`${rows.length} réserve(s) en retard`);
    return rows.length;
  }
}
