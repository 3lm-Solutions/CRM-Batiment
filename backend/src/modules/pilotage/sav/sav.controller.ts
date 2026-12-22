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
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser, Roles, SAV_ACCES, STAFF } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import type { UploadedBinary } from '../../core/storage/upload.config';
import {
  AnnulerInterventionDto,
  CreateSavTicketDto,
  PhotosInterventionDto,
  PlanifierInterventionDto,
  ReplanifierInterventionDto,
  SignerInterventionDto,
  TerminerInterventionDto,
  QuerySavDto,
  RejeterSavDto,
  ResoudreSavDto,
  SavChantiersQueryDto,
  SavDoublonsQueryDto,
  SavNoteDto,
  UpdateSavTicketDto,
} from './sav.dto';
import { SavEnquetesService } from './sav-enquetes.service';
import { SavRetardsService } from './sav-retards.service';
import { SavDashboardService } from './sav-dashboard.service';
import { SavExportService } from './sav-export.service';
import { MAX_PHOTOS_PAR_INTERVENTION, MAX_PHOTOS_PAR_TICKET, SavService } from './sav.service';

@ApiTags('SAV')
@ApiBearerAuth()
@Roles(...SAV_ACCES)
@Controller('sav')
export class SavController {
  constructor(
    private readonly sav: SavService,
    private readonly enquetes: SavEnquetesService,
    private readonly retards: SavRetardsService,
    private readonly dashboard: SavDashboardService,
    private readonly exports: SavExportService,
  ) {}

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: QuerySavDto) {
    return this.sav.findAll(user, query);
  }

  /** Before ':id'. Étape 2 (26/10): which job sites of the client can receive a ticket. */
  @Get('chantiers')
  @ApiOperation({
    summary: 'Chantiers du client et possibilité d’ouvrir un SAV (chantier terminé, dans le délai)',
  })
  chantiers(@CurrentUser() user: AuthUser, @Query() query: SavChantiersQueryDto) {
    return this.sav.chantiersEligibles(user, query.clientId);
  }

  /** Before ':id'. Volumes, delays, satisfaction and workload over the period (scoped like the list). */
  @Get('tableau-de-bord')
  @ApiOperation({ summary: 'Tableau de bord SAV' })
  tableauDeBord(@CurrentUser() user: AuthUser, @Query('jours') jours?: string) {
    const n = Number(jours);
    return this.dashboard.dashboard(user, Number.isInteger(n) && n > 0 && n <= 730 ? n : 90);
  }

  /** Before ':id'. The tickets of the list (same filters) as a CSV file for Excel. */
  @Get('export')
  @ApiOperation({ summary: 'Export CSV des tickets (mêmes filtres que la liste)' })
  async exporter(
    @CurrentUser() user: AuthUser,
    @Query() query: QuerySavDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const csv = await this.exports.ticketsCsv(user, query);
    const jour = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="tickets-sav-${jour}.csv"`);
    return csv;
  }

  /** Before ':id'. Overdue tickets, share solved on time, average delay (scoped like the list). */
  @Get('retards/stats')
  @ApiOperation({
    summary: 'Échéances et retards : tickets en retard, taux dans les délais, retard moyen',
  })
  retardsStats(@CurrentUser() user: AuthUser, @Query('jours') jours?: string) {
    const n = Number(jours);
    return this.retards.stats(user, Number.isInteger(n) && n > 0 && n <= 730 ? n : 90);
  }

  /** Before ':id'. Satisfaction surveys: average, response rate, unhappy clients. */
  @Get('enquetes/stats')
  // Company-wide figures: office and SAV manager, not the chef de chantier
  @Roles(Role.ADMIN, Role.TECHNICO, Role.ASSISTANTE, Role.RESPONSABLE_SAV)
  @ApiOperation({ summary: 'Satisfaction SAV : moyenne, taux de réponse, clients mécontents' })
  enquetesStats(@CurrentUser() user: AuthUser, @Query('jours') jours?: string) {
    const n = Number(jours);
    return this.enquetes.stats(user, Number.isInteger(n) && n > 0 && n <= 730 ? n : 90);
  }

  /** Before ':id'. Open tickets of the same client / job site (duplicate warning). */
  @Get('doublons')
  @ApiOperation({
    summary: 'Tickets encore ouverts pour ce client / chantier (détection des doublons)',
  })
  doublons(@CurrentUser() user: AuthUser, @Query() query: SavDoublonsQueryDto) {
    return this.sav.doublons(user, query.clientId, query.chantierId, query.logementId);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.findOne(user, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSavTicketDto) {
    return this.sav.create(user, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSavTicketDto,
  ) {
    return this.sav.update(user, id, dto);
  }

  // ── interventions (CDC SAV 4.5 / 11) ──
  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post(':id/interventions')
  @ApiOperation({
    summary: 'Planifier une intervention (technicien, créneau) — le client reçoit la date',
  })
  planifierIntervention(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PlanifierInterventionDto,
  ) {
    return this.sav.planifierIntervention(user, id, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/replanifier')
  @HttpCode(HttpStatus.OK)
  replanifierIntervention(
    @CurrentUser() user: AuthUser,
    @Param('iid', ParseIntPipe) iid: number,
    @Body() dto: ReplanifierInterventionDto,
  ) {
    return this.sav.replanifierIntervention(user, iid, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/demarrer')
  @HttpCode(HttpStatus.OK)
  demarrerIntervention(@CurrentUser() user: AuthUser, @Param('iid', ParseIntPipe) iid: number) {
    return this.sav.demarrerIntervention(user, iid);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/terminer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Terminer une intervention avec son compte rendu' })
  terminerIntervention(
    @CurrentUser() user: AuthUser,
    @Param('iid', ParseIntPipe) iid: number,
    @Body() dto: TerminerInterventionDto,
  ) {
    return this.sav.terminerIntervention(user, iid, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/signer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Signature du client sur le compte rendu (ou avec réserves)' })
  signerIntervention(
    @CurrentUser() user: AuthUser,
    @Param('iid', ParseIntPipe) iid: number,
    @Body() dto: SignerInterventionDto,
  ) {
    return this.sav.signerIntervention(user, iid, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/photos')
  @UseInterceptors(FilesInterceptor('photos', MAX_PHOTOS_PAR_INTERVENTION))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        photos: { type: 'array', items: { type: 'string', format: 'binary' } },
        phase: { type: 'string', enum: ['AVANT', 'PENDANT', 'APRES'] },
        legende: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: 'Photos avant / pendant / après d’une intervention' })
  photosIntervention(
    @CurrentUser() user: AuthUser,
    @Param('iid', ParseIntPipe) iid: number,
    @UploadedFiles() photos: UploadedBinary[] | undefined,
    @Body() dto: PhotosInterventionDto,
  ) {
    return this.sav.photosIntervention(user, iid, photos, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post('interventions/:iid/annuler')
  @HttpCode(HttpStatus.OK)
  annulerIntervention(
    @CurrentUser() user: AuthUser,
    @Param('iid', ParseIntPipe) iid: number,
    @Body() dto: AnnulerInterventionDto,
  ) {
    return this.sav.annulerIntervention(user, iid, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post(':id/notes')
  addNote(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SavNoteDto,
  ) {
    return this.sav.addNote(user, id, dto);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Post(':id/photos')
  @UseInterceptors(FilesInterceptor('photos', MAX_PHOTOS_PAR_TICKET))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { photos: { type: 'array', items: { type: 'string', format: 'binary' } } },
    },
  })
  @ApiOperation({ summary: 'Ajouter des photos au ticket (JPEG, PNG, WebP)' })
  ajouterPhotos(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() photos: UploadedBinary[] | undefined,
  ) {
    return this.sav.ajouterPhotos(user, id, photos);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Delete(':id/photos/:fichierId')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimerPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('fichierId', ParseIntPipe) fichierId: number,
  ) {
    return this.sav.supprimerPhoto(user, id, fichierId);
  }

  @Post(':id/qualifier')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ticket du client vérifié : À qualifier → Ouvert' })
  qualifier(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.transition(user, id, 'OUVERT');
  }

  @Post(':id/planifier')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Intervention prévue : → Planifié (note facultative)' })
  planifier(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResoudreSavDto,
  ) {
    return this.sav.transition(user, id, 'PLANIFIE', dto);
  }

  // A rejection is a decision of a responsable, not of the AGENT_SAV (CDC 3 and 4.4)
  @Roles(...STAFF, Role.RESPONSABLE_SAV)
  @Post(':id/rejeter')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rejeter le ticket, avec un motif envoyé au client' })
  rejeter(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejeterSavDto,
  ) {
    return this.sav.transition(user, id, 'REJETE', { note: dto.motif, visibleClient: true });
  }

  @Post(':id/prendre-en-charge')
  @HttpCode(HttpStatus.OK)
  prendre(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.transition(user, id, 'EN_COURS');
  }

  @Post(':id/attente-client')
  @HttpCode(HttpStatus.OK)
  attente(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.transition(user, id, 'EN_ATTENTE_CLIENT');
  }

  @Post(':id/resoudre')
  @HttpCode(HttpStatus.OK)
  resoudre(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResoudreSavDto,
  ) {
    return this.sav.transition(user, id, 'RESOLU', dto);
  }

  // The AGENT_SAV may resolve; closing / reopening is checked by a responsable (CDC 3)
  @Roles(...STAFF, Role.RESPONSABLE_SAV)
  @Post(':id/rouvrir')
  @HttpCode(HttpStatus.OK)
  rouvrir(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.transition(user, id, 'EN_COURS');
  }

  /** Ticket handled by a subcontractor: the company takes it back (assigned to nobody, then to an agent). */
  @Roles(...STAFF, Role.RESPONSABLE_SAV)
  @Post(':id/reprendre')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reprendre en interne un ticket confié au sous-traitant' })
  reprendre(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.reprendre(user, id);
  }

  @Roles(...STAFF, Role.RESPONSABLE_SAV)
  @Post(':id/cloturer')
  @HttpCode(HttpStatus.OK)
  cloturer(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sav.transition(user, id, 'CLOTURE');
  }
}
