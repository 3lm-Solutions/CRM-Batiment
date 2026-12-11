import { Module } from '@nestjs/common';
import { TachesPlanifieesController } from './taches-planifiees.controller';

/** Vercel Cron entry point (see taches-planifiees.ts). The jobs live in their own modules. */
@Module({ controllers: [TachesPlanifieesController] })
export class TachesPlanifieesModule {}
