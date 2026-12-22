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
  PartialType,
} from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { type AuthUser, BUREAU, CurrentUser, Roles, SAV_ACCES, SAV_EQUIPE } from '../../../common';
import { LogementsService } from './logements.service';

export class LogementDto {
  @ApiPropertyOptional({ description: 'Bâtiment / bloc ; vide pour un seul bâtiment' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  batiment?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(20) etage?: string | null;
  @ApiProperty({ description: 'N° de lot / appartement, ou nom de la partie commune' })
  @IsString()
  @MaxLength(40)
  numero: string;
  @ApiPropertyOptional({ description: 'T1…T5, maison, local…' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  type?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) surface?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() partieCommune?: boolean;
  @ApiPropertyOptional({ description: 'Propriétaire / occupant' })
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) notes?: string | null;
}
export class UpdateLogementDto extends PartialType(LogementDto) {}
export class ImportCsvDto {
  @ApiProperty({
    description: 'Contenu du fichier CSV (séparateur ; ou ,), 95 000 caractères au plus',
  })
  @IsString()
  @MaxLength(95_000)
  csv: string;
}

const ECRITURE = [...BUREAU, ...SAV_EQUIPE];

@ApiTags('Logements')
@ApiBearerAuth()
@Controller()
export class LogementsController {
  constructor(private readonly service: LogementsService) {}

  @Roles(...SAV_ACCES)
  @Get('chantiers/:id/logements')
  list(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.list(user, id);
  }

  @Roles(...SAV_ACCES)
  @Get('chantiers/:id/logements/options')
  options(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.options(user, id);
  }

  @Roles(...ECRITURE)
  @Post('chantiers/:id/logements')
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LogementDto,
  ) {
    return this.service.create(user, id, dto);
  }

  @Roles(...ECRITURE)
  @Post('chantiers/:id/logements/import')
  @ApiOperation({ summary: 'Import CSV des logements (?simulation=1 : aperçu sans rien écrire)' })
  importer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ImportCsvDto,
    @Query('simulation') simulation?: string,
  ) {
    return this.service.importer(user, id, dto.csv, simulation === '1' || simulation === 'true');
  }

  @Roles(...ECRITURE)
  @Patch('logements/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLogementDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Roles(...ECRITURE)
  @Delete('logements/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.remove(user, id);
  }
}
