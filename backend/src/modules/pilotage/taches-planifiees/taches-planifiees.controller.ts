import {
  Controller,
  Get,
  Headers,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../../../common';
import type { Env } from '../../../config/env.validation';
import { VisitesService } from '../../commercial/visites/visites.service';
import { AssurancesAlertService } from '../../execution/sous-traitants/assurances-alert.service';
import { EnvoisService } from '../envois/envois.module';
import { GarantiesAlertesService } from '../garanties/garanties-alertes.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { RelancesService } from '../relances/relances.service';
import { SavMissionsService } from '../sav/sav-missions.service';
import { SavRetardsService } from '../sav/sav-retards.service';
import { executerTaches, secretValide } from './taches-planifiees';

/**
 * Once a day, Vercel Cron runs here every job that @Cron runs alone on a normal server
 * (on Vercel the API sleeps between requests). Same methods, nothing duplicated.
 */
@ApiExcludeController()
@Public()
@Controller('taches-planifiees')
export class TachesPlanifieesController {
  private readonly logger = new Logger('TachesPlanifiees');

  constructor(
    private readonly moduleRef: ModuleRef,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get('quotidiennes')
  async quotidiennes(@Headers('authorization') authorization?: string) {
    const secret = this.config.get('CRON_SECRET', { infer: true });
    if (!secret) throw new NotFoundException();
    if (!secretValide(authorization, secret)) throw new UnauthorizedException();

    const get = <T>(classe: new (...args: never[]) => T) =>
      this.moduleRef.get(classe, { strict: false });
    const resultats = await executerTaches([
      { nom: 'assurances sous-traitants', lancer: () => get(AssurancesAlertService).run() },
      { nom: 'maintenance', lancer: () => get(MaintenanceService).quotidien() },
      { nom: 'relances devis / factures', lancer: () => get(RelancesService).cron() },
      { nom: 'garanties et réserves', lancer: () => get(GarantiesAlertesService).alerter() },
      { nom: 'SAV en retard', lancer: () => get(SavRetardsService).alerter() },
      { nom: 'missions SAV sans réponse', lancer: () => get(SavMissionsService).relancer() },
      { nom: 'emails / WhatsApp échoués', lancer: () => get(EnvoisService).relancer() },
      { nom: 'rappels des visites', lancer: () => get(VisitesService).rappels() },
    ]);
    for (const r of resultats.filter((x) => !x.ok)) this.logger.error(`${r.tache} : ${r.erreur}`);
    return { ok: resultats.every((r) => r.ok), resultats };
  }
}
