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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { type AuthUser, CurrentUser, Roles, SAV_ACCES } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { SavPlanningService } from './sav-planning.service';

export class PlanningQueryDto {
  @ApiProperty() @Type(() => Date) @IsDate() debut: Date;
  @ApiProperty() @Type(() => Date) @IsDate() fin: Date;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() technicienId?: number;
}
export class ProfilTechnicienDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  competences?: string[];
  @ApiPropertyOptional({ type: [String], description: 'Départements : 75, 92, 974…' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(3, { each: true })
  zones?: string[];
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  habilitations?: string[];
}
export class AbsenceDto {
  @ApiProperty() @IsInt() @Min(1) userId: number;
  @ApiProperty() @Type(() => Date) @IsDate() debut: Date;
  @ApiProperty() @Type(() => Date) @IsDate() fin: Date;
  @ApiPropertyOptional({ enum: ['CONGE', 'ABSENCE', 'FORMATION', 'AUTRE'] })
  @IsOptional()
  @IsIn(['CONGE', 'ABSENCE', 'FORMATION', 'AUTRE'])
  type?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) motif?: string;
}
export class SuggestionQueryDto {
  @ApiProperty() @Type(() => Date) @IsDate() debut: Date;
  @ApiProperty() @Type(() => Date) @IsDate() fin: Date;
}

/** Planner (CDC 3): the responsable SAV and the office manage the team's skills and absences. */
const PLANIFICATEUR = [Role.ADMIN, Role.TECHNICO, Role.ASSISTANTE, Role.RESPONSABLE_SAV];

@ApiTags('SAV — planning')
@ApiBearerAuth()
@Controller()
export class SavPlanningController {
  constructor(private readonly planning: SavPlanningService) {}

  @Roles(...SAV_ACCES)
  @Get('sav-planning')
  @ApiOperation({
    summary: 'Interventions, absences et surcharges sur une période (jour, semaine, mois)',
  })
  get(@CurrentUser() user: AuthUser, @Query() q: PlanningQueryDto) {
    return this.planning.planning(user, q);
  }

  @Roles(...SAV_ACCES)
  @Get('sav-planning/equipe')
  equipe(@CurrentUser() user: AuthUser) {
    return this.planning.equipe(user);
  }

  @Roles(...PLANIFICATEUR)
  @Patch('sav-planning/equipe/:userId')
  profil(
    @CurrentUser() user: AuthUser,
    @Param('userId', ParseIntPipe) userId: number,
    @Body() dto: ProfilTechnicienDto,
  ) {
    return this.planning.profil(user, userId, dto);
  }

  @Roles(...PLANIFICATEUR)
  @Post('sav-planning/absences')
  absence(@CurrentUser() user: AuthUser, @Body() dto: AbsenceDto) {
    return this.planning.ajouterAbsence(user, dto);
  }

  @Roles(...PLANIFICATEUR)
  @Delete('sav-planning/absences/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  supprimerAbsence(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.planning.supprimerAbsence(user, id);
  }

  @Roles(...SAV_ACCES)
  @Get('sav/:id/suggestions')
  @ApiOperation({
    summary: 'Techniciens proposés pour ce créneau (compétence, disponibilité, zone, charge)',
  })
  suggestions(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() q: SuggestionQueryDto,
  ) {
    return this.planning.suggestions(user, id, q.debut, q.fin);
  }
}
