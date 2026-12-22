import { Module } from '@nestjs/common';
import { UploadMulterModule } from '../../core/storage/upload.config';
import { SavController } from './sav.controller';
import { SavService } from './sav.service';
import { SavEnquetesService } from './sav-enquetes.service';
import { SavRetardsService } from './sav-retards.service';
import { SavDashboardService } from './sav-dashboard.service';
import { SavExportService } from './sav-export.service';
import { SavMissionsService } from './sav-missions.service';
import { SavMissionsController } from './sav-missions.controller';
import { SavPlanningService } from './sav-planning.service';
import { SavPlanningController } from './sav-planning.controller';
import { SavIndicateursController, SavIndicateursService } from './sav-indicateurs.service';
import { PublicSavEnqueteController } from './public-sav-enquete.controller';

/**
 * Exports SavService for the client online space (Step 11), which opens tickets for the client.
 * UploadMulterModule: size / count limits of the ticket photos (C42 of 21/10).
 */
@Module({
  imports: [UploadMulterModule],
  controllers: [
    SavController,
    SavMissionsController,
    SavPlanningController,
    SavIndicateursController,
    PublicSavEnqueteController,
  ],
  providers: [
    SavService,
    SavEnquetesService,
    SavRetardsService,
    SavDashboardService,
    SavExportService,
    SavMissionsService,
    SavPlanningService,
    SavIndicateursService,
  ],
  exports: [SavService, SavMissionsService],
})
export class SavModule {}
