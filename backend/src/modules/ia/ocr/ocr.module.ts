import { Module } from '@nestjs/common';
import { UploadMulterModule } from '../../core/storage/upload.config';
import { CommandesModule } from '../../finance/commandes-fournisseur/commandes.module';
import { AssistantModule } from '../assistant/assistant.module';
import { OcrController } from './ocr.controller';
import { OcrService } from './ocr.service';

/**
 * 24/11 (mobile partie 3) — reading a supplier invoice or a delivery note on a photo with the
 * vision model (same one as the photo quote). Without OPENAI_VISION_MODEL: 422 IA_NON_CONFIGUREE
 * and the phone switches to manual entry.
 */
@Module({
  imports: [AssistantModule, CommandesModule, UploadMulterModule],
  controllers: [OcrController],
  providers: [OcrService],
})
export class OcrModule {}
