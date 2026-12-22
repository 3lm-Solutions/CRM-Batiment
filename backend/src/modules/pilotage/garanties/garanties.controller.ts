import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, BUREAU, CurrentUser, Roles, SAV_ACCES, SAV_EQUIPE } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import type { UploadedBinary } from '../../core/storage/upload.config';
import {
  CreateGarantieDto,
  CreateReserveDto,
  DecisionGarantieDto,
  GenererGarantiesDto,
  LeverReserveDto,
  QueryGarantiesDto,
  QueryReservesDto,
  UpdateGarantieDto,
  UpdateReserveDto,
} from './garanties.dto';
import { GarantiesService, MAX_PREUVES_RESERVE } from './garanties.service';

/** Who records the warranties: the office and the SAV team (agents included). */
const GARANTIES_ECRITURE = [...BUREAU, ...SAV_EQUIPE];
/** The warranty decision on a ticket: the responsable SAV (and the admin). CDC 3 and 4.4. */
const DECISION = [Role.ADMIN, Role.RESPONSABLE_SAV];

@ApiTags('Garanties et réserves')
@ApiBearerAuth()
@Controller()
export class GarantiesController {
  constructor(private readonly service: GarantiesService) {}

  @Roles(...SAV_ACCES)
  @Get('garanties/resume')
  resume(@CurrentUser() user: AuthUser) {
    return this.service.resume(user);
  }

  @Roles(...SAV_ACCES)
  @Get('garanties')
  listGaranties(@CurrentUser() user: AuthUser, @Query() q: QueryGarantiesDto) {
    return this.service.listGaranties(user, q);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Post('garanties')
  createGarantie(@CurrentUser() user: AuthUser, @Body() dto: CreateGarantieDto) {
    return this.service.createGarantie(user, dto);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Post('chantiers/:id/garanties/legales')
  @ApiOperation({
    summary: 'Crée parfait achèvement, biennale et décennale à partir de la réception',
  })
  genererLegales(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GenererGarantiesDto,
  ) {
    return this.service.genererLegales(user, id, dto);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Patch('garanties/:id')
  updateGarantie(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateGarantieDto,
  ) {
    return this.service.updateGarantie(user, id, dto);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Delete('garanties/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeGarantie(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.removeGarantie(user, id);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Post('garanties/:id/documents')
  @UseInterceptors(FilesInterceptor('fichiers', 5))
  @ApiConsumes('multipart/form-data')
  ajouterDocuments(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() fichiers: UploadedBinary[] | undefined,
  ) {
    return this.service.ajouterDocuments(user, id, fichiers);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Delete('garanties/:id/documents/:fid')
  supprimerDocument(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('fid', ParseIntPipe) fid: number,
  ) {
    return this.service.supprimerDocument(user, id, fid);
  }

  // ── réserves: the whole SAV access list (a chef on his own job sites) ──

  @Roles(...SAV_ACCES)
  @Get('reserves/options')
  reserveOptions(@CurrentUser() user: AuthUser) {
    return this.service.reserveOptions(user);
  }

  @Roles(...SAV_ACCES)
  @Get('reserves')
  listReserves(@CurrentUser() user: AuthUser, @Query() q: QueryReservesDto) {
    return this.service.listReserves(user, q);
  }

  @Roles(...SAV_ACCES)
  @Post('reserves')
  createReserve(@CurrentUser() user: AuthUser, @Body() dto: CreateReserveDto) {
    return this.service.createReserve(user, dto);
  }

  @Roles(...SAV_ACCES)
  @Patch('reserves/:id')
  updateReserve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReserveDto,
  ) {
    return this.service.updateReserve(user, id, dto);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Delete('reserves/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeReserve(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.removeReserve(user, id);
  }

  @Roles(...SAV_ACCES)
  @Post('reserves/:id/preuves')
  @UseInterceptors(FilesInterceptor('photos', MAX_PREUVES_RESERVE))
  @ApiConsumes('multipart/form-data')
  ajouterPreuves(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() photos: UploadedBinary[] | undefined,
  ) {
    return this.service.ajouterPreuves(user, id, photos);
  }

  @Roles(...SAV_ACCES)
  @Delete('reserves/:id/preuves/:fid')
  supprimerPreuve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('fid', ParseIntPipe) fid: number,
  ) {
    return this.service.supprimerPreuve(user, id, fid);
  }

  @Roles(...SAV_ACCES)
  @Post('reserves/:id/lever')
  @HttpCode(HttpStatus.OK)
  lever(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LeverReserveDto,
  ) {
    return this.service.lever(user, id, dto);
  }

  @Roles(...GARANTIES_ECRITURE)
  @Post('reserves/:id/rouvrir')
  @HttpCode(HttpStatus.OK)
  rouvrir(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.rouvrir(user, id);
  }

  // ── a ticket's warranty check ────────────────────────────────────────────

  @Roles(...SAV_ACCES)
  @Get('sav/:id/garantie')
  pourTicket(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.pourTicket(user, id);
  }

  @Roles(...DECISION)
  @Post('sav/:id/garantie')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Décision du responsable SAV : couvert ou hors garantie, avec justification',
  })
  decider(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DecisionGarantieDto,
  ) {
    return this.service.decider(user, id, dto);
  }
}
