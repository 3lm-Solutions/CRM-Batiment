import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { Public } from '../../../common';
import { SavEnquetesService } from './sav-enquetes.service';

export class RepondreEnqueteDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  note!: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  commentaire?: string;
}

/** Page opened from the survey email. No authentication: the token is the credential. */
@ApiTags('SAV — enquête de satisfaction (public)')
@Public()
@Controller('public/sav/enquete')
export class PublicSavEnqueteController {
  constructor(private readonly enquetes: SavEnquetesService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  @ApiOperation({ summary: 'Enquête vue par le client' })
  view(@Param('token') token: string) {
    return this.enquetes.view(token);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post(':token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Répondre (une seule fois) : note de 1 à 5 et commentaire' })
  repondre(@Param('token') token: string, @Body() dto: RepondreEnqueteDto) {
    return this.enquetes.repondre(token, dto.note, dto.commentaire);
  }
}
