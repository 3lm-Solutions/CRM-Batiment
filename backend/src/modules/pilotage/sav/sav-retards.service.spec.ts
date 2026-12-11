import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { PrismaService } from '../../../prisma/prisma.service';
import { SavRetardsService } from './sav-retards.service';
import { SavEvents } from './sav.events';

describe('SavRetardsService.alerter', () => {
  const now = new Date('2026-12-05T10:00:00Z');
  const ticket = {
    id: 7,
    companyId: 1,
    reference: 'SAV-2026-0007',
    titre: 'Fuite',
    priorite: 'HAUTE',
    assignedToId: 3,
    dateEcheance: new Date('2026-12-04T10:00:00Z'),
  };

  const setup = (rows: unknown[], updated: number) => {
    const prisma = {
      savTicket: {
        findMany: jest.fn().mockResolvedValue(rows),
        updateMany: jest.fn().mockResolvedValue({ count: updated }),
      },
    };
    const events = { emit: jest.fn() };
    const service = new SavRetardsService(
      prisma as unknown as PrismaService,
      events as unknown as EventEmitter2,
    );
    return { prisma, events, service };
  };

  it('cherche les tickets ouverts, échus et pas encore signalés', async () => {
    const { prisma, service } = setup([], 0);
    await service.alerter(now);
    expect(prisma.savTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          statut: { notIn: ['RESOLU', 'CLOTURE', 'REJETE'] },
          dateEcheance: { lt: now },
          retardNotifieAt: null,
        },
      }),
    );
    expect(prisma.savTicket.updateMany).not.toHaveBeenCalled();
  });

  it('marque le ticket puis émet une alerte', async () => {
    const { prisma, events, service } = setup([ticket], 1);
    expect(await service.alerter(now)).toBe(1);
    expect(prisma.savTicket.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [7] }, retardNotifieAt: null },
      data: { retardNotifieAt: now },
    });
    expect(events.emit).toHaveBeenCalledWith(
      SavEvents.RETARD,
      expect.objectContaining({ ticketId: 7, reference: 'SAV-2026-0007', assignedToId: 3 }),
    );
  });

  it('n’alerte pas si une autre instance a déjà marqué les tickets', async () => {
    const { events, service } = setup([ticket], 0);
    expect(await service.alerter(now)).toBe(0);
    expect(events.emit).not.toHaveBeenCalled();
  });
});
