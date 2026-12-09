import { Module } from '@nestjs/common';
import { LogementsController } from './logements.controller';
import { LogementsService } from './logements.service';

/** CDC SAV 4.3: housing units / lots / common areas of the job sites. */
@Module({
  controllers: [LogementsController],
  providers: [LogementsService],
})
export class LogementsModule {}
