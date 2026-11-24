import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '../../../generated/prisma/client';
import { type AuthUser, CurrentUser, Roles, STAFF } from '../../../common';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { LireBonLivraisonDto } from './ocr.dto';
import { OcrService } from './ocr.service';

/** Image reading costs like the photo quote: 10 per minute. */
@ApiTags('IA — lecture de documents (OCR)')
@ApiBearerAuth()
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller('ocr')
export class OcrController {
  constructor(private readonly ocr: OcrService) {}

  @Roles(...STAFF, Role.SOUS_TRAITANT)
  @Post('bon-livraison')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo', 'commandeId'],
      properties: {
        photo: { type: 'string', format: 'binary' },
        commandeId: { type: 'integer' },
      },
    },
  })
  @ApiOperation({
    summary:
      'Lire la photo d’un bon de livraison : articles, quantités, ligne de commande correspondante (rien n’est enregistré)',
  })
  bonLivraison(
    @CurrentUser() user: AuthUser,
    @Body() dto: LireBonLivraisonDto,
    @UploadedFile() photo: UploadedBinary | undefined,
  ) {
    return this.ocr.lireBonLivraison(user, dto.commandeId, photo);
  }

  @Roles(...STAFF)
  @Post('facture-fournisseur')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: { photo: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({
    summary:
      'Lire la photo d’une facture fournisseur : fournisseur, numéro, date, HT / TVA / TTC, champs douteux (rien n’est enregistré)',
  })
  facture(@UploadedFile() photo: UploadedBinary | undefined) {
    return this.ocr.lireFacture(photo);
  }
}
