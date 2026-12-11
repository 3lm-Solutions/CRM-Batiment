import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { VisitesService } from '../../commercial/visites/visites.service';
import { AssurancesAlertService } from '../../execution/sous-traitants/assurances-alert.service';
import { EnvoisService } from '../envois/envois.module';
import { GarantiesAlertesService } from '../garanties/garanties-alertes.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { RelancesService } from '../relances/relances.service';
import { SavMissionsService } from '../sav/sav-missions.service';
import { SavRetardsService } from '../sav/sav-retards.service';
import { TachesPlanifieesController } from './taches-planifiees.controller';

const SECRET = 'un-secret-de-test-assez-long';

async function controleur(secret: string | undefined) {
  const appels: string[] = [];
  const faux = (nom: string, methode: string) => ({
    [methode]: () => {
      appels.push(nom);
      return Promise.resolve(
        nom === 'retards' ? Promise.reject(new Error('base indisponible')) : 1,
      );
    },
  });
  const module = await Test.createTestingModule({
    controllers: [TachesPlanifieesController],
    providers: [
      { provide: ConfigService, useValue: { get: () => secret } },
      { provide: AssurancesAlertService, useValue: faux('assurances', 'run') },
      { provide: MaintenanceService, useValue: faux('maintenance', 'quotidien') },
      { provide: RelancesService, useValue: faux('relances', 'cron') },
      { provide: GarantiesAlertesService, useValue: faux('garanties', 'alerter') },
      { provide: SavRetardsService, useValue: faux('retards', 'alerter') },
      { provide: SavMissionsService, useValue: faux('missions', 'relancer') },
      { provide: EnvoisService, useValue: faux('envois', 'relancer') },
      { provide: VisitesService, useValue: faux('visites', 'rappels') },
    ],
  }).compile();
  return { c: module.get(TachesPlanifieesController), appels };
}

describe('GET /taches-planifiees/quotidiennes (Vercel Cron)', () => {
  it('sans CRON_SECRET configuré : la route n’existe pas (404)', async () => {
    const { c, appels } = await controleur(undefined);
    await expect(c.quotidiennes(`Bearer ${SECRET}`)).rejects.toBeInstanceOf(NotFoundException);
    expect(appels).toEqual([]);
  });

  it('mauvais secret : 401 et aucune tâche lancée', async () => {
    const { c, appels } = await controleur(SECRET);
    await expect(c.quotidiennes('Bearer faux')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(appels).toEqual([]);
  });

  it('bon secret : les 8 tâches tournent, une panne n’arrête pas les autres', async () => {
    const { c, appels } = await controleur(SECRET);
    const r = await c.quotidiennes(`Bearer ${SECRET}`);
    expect(appels).toHaveLength(8);
    expect(r.ok).toBe(false);
    expect(r.resultats.filter((x) => !x.ok).map((x) => x.tache)).toEqual(['SAV en retard']);
  });
});
