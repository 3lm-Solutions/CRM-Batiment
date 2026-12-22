import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto, ToBoolean } from '../../../common';
import { GarantieType, ReserveStatut } from '../../../generated/prisma/client';

export const ETATS_GARANTIE = ['A_VENIR', 'ACTIVE', 'BIENTOT', 'EXPIREE'] as const;

export class CreateGarantieDto {
  @ApiProperty() @IsInt() @Min(1) chantierId: number;
  @ApiProperty({ enum: GarantieType }) @IsEnum(GarantieType) type: GarantieType;
  @ApiPropertyOptional({ description: 'Périmètre : lot, équipement…' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  libelle?: string | null;
  @ApiProperty() @Type(() => Date) @IsDate() dateDebut: Date;
  @ApiProperty() @Type(() => Date) @IsDate() dateFin: Date;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) conditions?: string | null;
}

export class UpdateGarantieDto {
  @ApiPropertyOptional({ enum: GarantieType })
  @IsOptional()
  @IsEnum(GarantieType)
  type?: GarantieType;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) libelle?: string | null;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() dateDebut?: Date;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() dateFin?: Date;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) conditions?: string | null;
}

export class GenererGarantiesDto {
  @ApiPropertyOptional({ description: 'Date de réception (défaut : fin du chantier)' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dateReception?: Date;
}

export class QueryGarantiesDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() chantierId?: number;
  @ApiPropertyOptional({ enum: ETATS_GARANTIE })
  @IsOptional()
  @IsIn(ETATS_GARANTIE)
  etat?: (typeof ETATS_GARANTIE)[number];
}

export class CreateReserveDto {
  @ApiProperty() @IsInt() @Min(1) chantierId: number;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) description: string;
  @ApiPropertyOptional({ description: 'Pièce, étage, façade…' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  localisation?: string | null;
  @ApiPropertyOptional({ enum: ['RECEPTION', 'PARFAIT_ACHEVEMENT', 'AUTRE'] })
  @IsOptional()
  @IsIn(['RECEPTION', 'PARFAIT_ACHEVEMENT', 'AUTRE'])
  origine?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() dateConstat?: Date;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() dateEcheance?: Date | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) responsableId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) sousTraitantId?: number | null;
}

export class UpdateReserveDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) localisation?: string | null;
  @ApiPropertyOptional() @IsOptional() @Type(() => Date) @IsDate() dateEcheance?: Date | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) responsableId?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) sousTraitantId?: number | null;
  @ApiPropertyOptional({ enum: ['OUVERTE', 'EN_COURS'] })
  @IsOptional()
  @IsIn(['OUVERTE', 'EN_COURS'])
  statut?: ReserveStatut;
}

export class LeverReserveDto {
  @ApiProperty({ description: 'Ce qui a été fait (preuve de levée, avec les photos)' })
  @IsString()
  @IsNotEmpty({ message: 'Décrivez ce qui a été fait pour lever la réserve.' })
  @MaxLength(2000)
  commentaire: string;
}

export class QueryReservesDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() chantierId?: number;
  @ApiPropertyOptional({ enum: ReserveStatut })
  @IsOptional()
  @IsEnum(ReserveStatut)
  statut?: ReserveStatut;
  @ApiPropertyOptional() @IsOptional() @ToBoolean() @IsBoolean() enRetard?: boolean;
}

export class DecisionGarantieDto {
  @ApiProperty({ enum: ['COUVERT', 'NON_COUVERT'] }) @IsIn(['COUVERT', 'NON_COUVERT']) decision:
    'COUVERT' | 'NON_COUVERT';
  @ApiPropertyOptional({ description: 'Garantie qui couvre la demande' })
  @IsOptional()
  @IsInt()
  @Min(1)
  garantieId?: number | null;
  @ApiProperty({ description: 'Justification (obligatoire)' })
  @IsString()
  @IsNotEmpty({ message: 'La justification est obligatoire.' })
  @MaxLength(2000)
  motif: string;
}
