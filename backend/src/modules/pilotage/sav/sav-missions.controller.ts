import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { type AuthUser, CurrentUser, Roles, SAV_ACCES, STAFF } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { SavMissionsService } from './sav-missions.service';
import { SavService } from './sav.service';

export class ConfierMissionDto {
  @ApiProperty() @IsInt() @Min(1) sousTraitantId: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) instructions?: string;
}
export class TransmettreMissionDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) instructions?: string;
}
export class MotifMissionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Le motif est obligatoire.' })
  @MaxLength(2000)
  motif: string;
}
export class MotifOptionnelDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) motif?: string;
}
export class CommentaireDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) commentaire?: string;
}
export class InfosMissionDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) message: string;
}
export class ProposerRdvDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Indiquez le technicien.' })
  @MaxLength(120)
  technicienNom: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30) technicienTelephone?: string;
  @ApiProperty() @Type(() => Date) @IsDate() debut: Date;
  @ApiProperty() @Type(() => Date) @IsDate() fin: Date;
}

/** Who drives a mission on the company side (CDC 14.3): the responsable SAV and the office. */
const PILOTE = [...STAFF, Role.RESPONSABLE_SAV];

@ApiTags('SAV — missions sous-traitées')
@ApiBearerAuth()
@Controller()
export class SavMissionsController {
  constructor(
    private readonly missions: SavMissionsService,
    private readonly sav: SavService,
  ) {}

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Get('sav-missions/a-traiter')
  @ApiOperation({ summary: 'Missions qui attendent une action de l’utilisateur' })
  aTraiter(@CurrentUser() user: AuthUser) {
    return this.missions.aTraiter(user);
  }

  @Roles(...SAV_ACCES, Role.SOUS_TRAITANT)
  @Get('sav-missions/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.missions.mission(user, id);
  }

  // ── company side ──

  @Roles(...PILOTE)
  @Post('sav/:id/missions')
  @ApiOperation({
    summary: 'Confier le ticket (ou une partie) à un sous-traitant, et le lui transmettre',
  })
  confier(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConfierMissionDto,
  ) {
    return this.missions.confier(user, id, dto);
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/transmettre')
  @HttpCode(HttpStatus.OK)
  transmettre(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransmettreMissionDto,
  ) {
    return this.missions.transmettre(user, id, dto);
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/valider-rdv')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Valider le créneau proposé : l’intervention est planifiée, le client informé',
  })
  async validerRdv(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    const r = await this.missions.validerRdv(user, id);
    await this.sav.planifieParMission(user, r.mission.ticketId, r.debut, r.fin);
    return r.mission;
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/refuser-rdv')
  @HttpCode(HttpStatus.OK)
  refuserRdv(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifMissionDto,
  ) {
    return this.missions.refuserRdv(user, id, dto);
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/valider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Valider le compte rendu du sous-traitant' })
  valider(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CommentaireDto,
  ) {
    return this.missions.valider(user, id, dto);
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/reprise')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Demander une correction ou une reprise (motif obligatoire)' })
  reprise(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifMissionDto,
  ) {
    return this.missions.demanderReprise(user, id, dto);
  }

  @Roles(...PILOTE)
  @Post('sav-missions/:id/annuler')
  @HttpCode(HttpStatus.OK)
  annuler(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifOptionnelDto,
  ) {
    return this.missions.annuler(user, id, dto);
  }

  // ── subcontractor side ──

  @Roles(Role.SOUS_TRAITANT)
  @Post('sav-missions/:id/accepter')
  @HttpCode(HttpStatus.OK)
  accepter(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.missions.accepter(user, id);
  }

  @Roles(Role.SOUS_TRAITANT)
  @Post('sav-missions/:id/refuser')
  @HttpCode(HttpStatus.OK)
  refuser(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotifMissionDto,
  ) {
    return this.missions.refuser(user, id, dto);
  }

  @Roles(Role.SOUS_TRAITANT)
  @Post('sav-missions/:id/infos')
  @HttpCode(HttpStatus.OK)
  infos(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: InfosMissionDto,
  ) {
    return this.missions.demanderInfos(user, id, dto);
  }

  @Roles(Role.SOUS_TRAITANT)
  @Post('sav-missions/:id/proposer-rdv')
  @HttpCode(HttpStatus.OK)
  proposerRdv(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ProposerRdvDto,
  ) {
    return this.missions.proposerRdv(user, id, dto);
  }
}
