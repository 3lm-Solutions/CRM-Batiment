import { Module } from '@nestjs/common';
import { UploadMulterModule } from '../../core/storage/upload.config';
import { GarantiesAlertesService } from './garanties-alertes.service';
import { GarantiesController } from './garanties.controller';
import { GarantiesService } from './garanties.service';

/** CDC SAV 4.4: warranties and reservations of the job sites. */
@Module({
  imports: [UploadMulterModule],
  controllers: [GarantiesController],
  providers: [GarantiesService, GarantiesAlertesService],
})
export class GarantiesModule {}
