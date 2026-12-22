import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { UploadedBinary } from '../../core/storage/upload.config';
import { PhotosInterventionDto } from '../sav/sav.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { type AuthUser, BUREAU, CurrentUser, Roles, SAV_ACCES, SAV_EQUIPE } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { ImportCsvDto } from '../logements/logements.controller';
import { MAX_PHOTOS_ORDRE, MaintenanceService } from './maintenance.service';

export class EquipementDto {
  @ApiProperty() @IsInt() @Min(1) chantierId: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) logementId?: number | null;
  @ApiProperty({ description: 'Climatisation, chaudière, VMC, ascenseur…' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  categorie: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) marque?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) modele?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) numeroSerie?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) reference?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) localisation?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateInstallation?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) fournisseur?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) installateurId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) mainteneurId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() garantieDebut?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() garantieFin?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) dureeVieAnnees?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) conditionsEntretien?:
    string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() actif?: boolean;
}
export class UpdateEquipementDto extends PartialType(EquipementDto) {}

export class PlanDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120) libelle: string;
  @ApiProperty({ description: 'Mois entre deux passages' })
  @IsInt()
  @Min(1)
  periodiciteMois: number;
  @ApiProperty() @IsDateString() prochaineEcheance: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(5) dureeEstimeeMinutes?: number;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  checklist?: string[];
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) sousTraitantId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) technicienId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) contratReference?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() contratFin?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) delaiPrevenanceJours?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(0) toleranceJours?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() validationRequise?: boolean;
}
export class UpdatePlanDto extends PartialType(PlanDto) {
  @ApiPropertyOptional({ enum: ['ACTIF', 'SUSPENDU', 'RESILIE', 'TERMINE'] })
  @IsOptional()
  @IsIn(['ACTIF', 'SUSPENDU', 'RESILIE', 'TERMINE'])
  statut?: 'ACTIF' | 'SUSPENDU' | 'RESILIE' | 'TERMINE';
}

export class PlanifierOrdreDto {
  @ApiProperty() @IsDateString() debut: string;
  @ApiProperty() @IsDateString() fin: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) technicienId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) sousTraitantId?: number | null;
}
export class PointDto {
  @ApiProperty() @IsString() @MaxLength(200) libelle: string;
  @ApiProperty() @IsBoolean() fait: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) commentaire?: string | null;
}
export class CloturerOrdreDto {
  @ApiProperty({ type: [PointDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PointDto)
  checklist: PointDto[];
  @ApiProperty() @IsString() @MaxLength(5000) rapport: string;
  @ApiPropertyOptional({ description: 'Relevés : pressions, températures…' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  releves?: string | null;
}
export class MotifDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(500) motif: string;
}
export class CorrectifDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(200) titre: string;
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(5000) description: string;
  @ApiPropertyOptional({ enum: ['BASSE', 'NORMALE', 'HAUTE', 'URGENTE'] })
  @IsOptional()
  @IsIn(['BASSE', 'NORMALE', 'HAUTE', 'URGENTE'])
  priorite?: 'BASSE' | 'NORMALE' | 'HAUTE' | 'URGENTE';
}
export class OrdresQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() statut?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() equipementId?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() chantierId?: number;
  @ApiPropertyOptional() @IsOptional() @IsIn(['1', 'true']) retard?: string;
}
export class EquipementsQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() chantierId?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60) categorie?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) search?: string;
}

/** Equipment and plans: the office and the SAV management. */
const GESTION = [...BUREAU, Role.RESPONSABLE_SAV];
/** Field work on an order: the SAV team, the subcontractor (his own orders only, filtered in the service). */
const TERRAIN = [...SAV_ACCES, Role.SOUS_TRAITANT];

@ApiTags('Maintenance préventive')
@ApiBearerAuth()
@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly service: MaintenanceService) {}

  @Roles(...SAV_ACCES)
  @Get('tableau-de-bord')
  tableau(@CurrentUser() user: AuthUser) {
    return this.service.tableauDeBord(user);
  }

  @Roles(...SAV_ACCES)
  @Get('equipements')
  equipements(@CurrentUser() user: AuthUser, @Query() q: EquipementsQueryDto) {
    return this.service.equipements(user, q);
  }

  @Roles(...SAV_ACCES)
  @Get('equipements/:id')
  equipement(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.equipement(user, id);
  }

  @Roles(...GESTION, ...SAV_EQUIPE)
  @Post('equipements')
  createEquipement(@CurrentUser() user: AuthUser, @Body() dto: EquipementDto) {
    return this.service.createEquipement(user, dto as never);
  }

  @Roles(...GESTION, ...SAV_EQUIPE)
  @Patch('equipements/:id')
  updateEquipement(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEquipementDto,
  ) {
    return this.service.updateEquipement(user, id, dto as never);
  }

  @Roles(...GESTION, ...SAV_EQUIPE)
  @Post('chantiers/:id/equipements/import')
  @ApiOperation({ summary: 'Import CSV des équipements d’un chantier (?simulation=1 : aperçu)' })
  importer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ImportCsvDto,
    @Query('simulation') simulation?: string,
  ) {
    return this.service.importerEquipements(
      user,
      id,
      dto.csv,
      simulation === '1' || simulation === 'true',
    );
  }

  @Roles(...GESTION)
  @Post('equipements/:id/plans')
  createPlan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PlanDto,
  ) {
    return this.service.createPlan(user, id, dto);
  }

  @Roles(...GESTION)
  @Patch('plans/:id')
  updatePlan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.service.updatePlan(user, id, dto);
  }

  @Roles(...TERRAIN)
  @Get('ordres')
  ordres(@CurrentUser() user: AuthUser, @Query() q: OrdresQueryDto) {
    return this.service.ordres(user, { ...q, retard: !!q.retard });
  }

  @Roles(...TERRAIN)
  @Get('ordres/:id')
  ordre(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.ordre(user, id);
  }

  @Roles(...GESTION)
  @Post('ordres/:id/valider')
  valider(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.valider(user, id);
  }

  @Roles(...GESTION)
  @Post('ordres/:id/planifier')
  planifier(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PlanifierOrdreDto,
  ) {
    return this.service.planifier(user, id, dto);
  }

  @Roles(...TERRAIN)
  @Post('ordres/:id/demarrer')
  demarrer(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.demarrer(user, id);
  }

  @Roles(...TERRAIN)
  @Post('ordres/:id/cloturer')
  cloturer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CloturerOrdreDto,
  ) {
    return this.service.cloturer(user, id, dto);
  }

  @Roles(...GESTION)
  @Post('ordres/:id/reporter')
  reporter(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifDto,
  ) {
    return this.service.reporter(user, id, dto.motif);
  }

  @Roles(...GESTION)
  @Post('ordres/:id/annuler')
  annuler(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifDto,
  ) {
    return this.service.annuler(user, id, dto.motif);
  }

  @Roles(...TERRAIN)
  @Post('ordres/:id/photos')
  @UseInterceptors(FilesInterceptor('photos', MAX_PHOTOS_ORDRE))
  @ApiOperation({
    summary:
      'Photos avant / pendant / après d’une maintenance (multipart : photos[], phase, legende)',
  })
  photos(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFiles() files: UploadedBinary[] | undefined,
    @Body() dto: PhotosInterventionDto,
  ) {
    return this.service.photos(user, id, files, dto);
  }

  @Roles(...TERRAIN)
  @Post('ordres/:id/correctif')
  @ApiOperation({ summary: 'Anomalie constatée : ouvre un ticket SAV correctif lié à l’ordre' })
  correctif(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CorrectifDto,
  ) {
    return this.service.correctif(user, id, dto);
  }
}
