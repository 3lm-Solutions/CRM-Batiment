import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import {
  IsSignaturePng,
  PaginationQueryDto,
  ToBoolean,
  ToStringArray,
  Trim,
  TrimOrNull,
} from '../../../common';
import {
  SavTicketCategorie,
  SavTicketPriorite,
  SavTicketStatut,
} from '../../../generated/prisma/client';

export class CreateSavTicketDto {
  @ApiProperty({ description: 'Ignoré pour le chef de chantier : client du chantier choisi' })
  @IsInt()
  @Min(1)
  clientId: number;

  @ApiPropertyOptional({
    description: 'Produit du client concerné : produit d’un sous-traitant → ticket confié à lui',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  clientProduitId?: number;

  @ApiPropertyOptional({ description: 'Devis, facture ou chantier concerné (du même client)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  devisId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  factureId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  chantierId?: number;

  @ApiProperty({ example: 'Fissure sur la chape du salon' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titre: string;

  @ApiProperty()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description: string;

  @ApiPropertyOptional({ enum: SavTicketPriorite })
  @IsOptional()
  @IsEnum(SavTicketPriorite)
  priorite?: SavTicketPriorite;

  @ApiPropertyOptional({ enum: SavTicketCategorie })
  @IsOptional()
  @IsEnum(SavTicketCategorie)
  categorie?: SavTicketCategorie;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  assignedToId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateEcheance?: string;

  @ApiPropertyOptional({ description: 'Logement / lot du chantier (CDC 4.3)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  logementId?: number;

  @ApiPropertyOptional({ description: 'Équipement concerné (CDC 15.6)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  equipementId?: number;

  @ApiPropertyOptional({ description: 'Compétence requise pour intervenir (CDC 4.6)' })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  competenceRequise?: string;
}

export class UpdateSavTicketDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titre?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ enum: SavTicketPriorite })
  @IsOptional()
  @IsEnum(SavTicketPriorite)
  priorite?: SavTicketPriorite;

  @ApiPropertyOptional({ enum: SavTicketCategorie })
  @IsOptional()
  @IsEnum(SavTicketCategorie)
  categorie?: SavTicketCategorie;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  assignedToId?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  logementId?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  competenceRequise?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateEcheance?: string | null;
}

export class QuerySavDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SavTicketStatut, isArray: true })
  @IsOptional()
  @ToStringArray()
  @IsArray()
  @IsEnum(SavTicketStatut, { each: true })
  statuts?: SavTicketStatut[];

  @ApiPropertyOptional({ enum: SavTicketPriorite })
  @IsOptional()
  @IsEnum(SavTicketPriorite)
  priorite?: SavTicketPriorite;

  @ApiPropertyOptional({ enum: SavTicketCategorie })
  @IsOptional()
  @IsEnum(SavTicketCategorie)
  categorie?: SavTicketCategorie;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  assignedToId?: number;

  @ApiPropertyOptional({ description: 'Tickets encore ouverts dont l’échéance est dépassée' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  enRetard?: boolean;

  @ApiPropertyOptional({ description: 'Tickets confiés à ce sous-traitant' })
  @IsOptional()
  @IsInt()
  @Min(1)
  sousTraitantId?: number;
}

export class SavNoteDto {
  @ApiProperty()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  contenu: string;

  @ApiPropertyOptional({
    description:
      'Réponse visible par le client dans son espace (et envoyée par email). Défaut : note interne.',
  })
  @IsOptional()
  @IsBoolean()
  visibleClient?: boolean;
}

/** Rejecting a ticket needs a reason, sent to the client (CDC 4.4: human decision, justified). */
export class RejeterSavDto {
  @ApiProperty({ description: 'Motif du rejet (envoyé au client)' })
  @TrimOrNull()
  @IsString()
  @IsNotEmpty({ message: 'Le motif du rejet est obligatoire.' })
  @MaxLength(5000)
  motif: string;
}

export class ResoudreSavDto {
  @ApiPropertyOptional({ description: 'Note de résolution (ajoutée au fil)' })
  @IsOptional()
  @TrimOrNull()
  @IsString()
  @MaxLength(5000)
  note?: string | null;

  @ApiPropertyOptional({
    description: 'La note est aussi un message au client (espace client + email)',
  })
  @IsOptional()
  @IsBoolean()
  visibleClient?: boolean;
}

export class SavChantiersQueryDto {
  @ApiPropertyOptional({
    description:
      'Obligatoire pour le bureau ; le chef de chantier reçoit ses chantiers sans client',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;
}

export class SavDoublonsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  chantierId?: number;

  @ApiPropertyOptional({ description: 'Logement (CDC 4.3) : doublons du même logement en premier' })
  @IsOptional()
  @IsInt()
  @Min(1)
  logementId?: number;
}

// -- interventions (CDC SAV 4.5 / 11) --

export class PlanifierInterventionDto {
  @ApiPropertyOptional({ description: 'Technicien (membre actif de l’équipe)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  technicienId?: number;

  @ApiProperty({ description: 'Début du créneau (ISO)' })
  @IsDateString()
  debut: string;

  @ApiProperty({ description: 'Fin du créneau (ISO)' })
  @IsDateString()
  fin: string;

  @ApiPropertyOptional({ description: 'Consignes : accès, matériel à prévoir' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @TrimOrNull()
  consignes?: string | null;
}

export class ReplanifierInterventionDto extends PlanifierInterventionDto {
  @ApiProperty({ description: 'Motif du report (envoyé au client)' })
  @IsString()
  @Trim()
  @IsNotEmpty({ message: 'Le motif est obligatoire.' })
  @MaxLength(1000)
  motif: string;
}

export class TerminerInterventionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  @TrimOrNull()
  diagnostic?: string | null;

  @ApiProperty({ description: 'Travaux réalisés (compte rendu obligatoire)' })
  @IsString()
  @Trim()
  @IsNotEmpty({ message: 'Décrivez les travaux réalisés.' })
  @MaxLength(5000)
  travaux: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @TrimOrNull()
  piecesUtilisees?: string | null;
}

export class AnnulerInterventionDto {
  @ApiProperty()
  @IsString()
  @Trim()
  @IsNotEmpty({ message: 'Le motif est obligatoire.' })
  @MaxLength(1000)
  motif: string;
}

export class SignerInterventionDto {
  @ApiProperty({ description: 'Nom de la personne qui signe' })
  @IsString()
  @Trim()
  @IsNotEmpty({ message: 'Le nom du signataire est obligatoire.' })
  @MaxLength(150)
  signataireNom: string;

  @IsSignaturePng()
  signatureBase64: string;

  @ApiProperty({ description: 'false = le client signe avec des réserves' })
  @IsBoolean()
  accepte: boolean;

  @ApiPropertyOptional({ description: 'Obligatoire si le client n’accepte pas' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @TrimOrNull()
  reserves?: string | null;
}

export const PHASES_PHOTO = ['AVANT', 'PENDANT', 'APRES'] as const;
export type PhasePhoto = (typeof PHASES_PHOTO)[number];

/** Multipart fields sent with the photos of a visit (CDC SAV 4.7) */
export class PhotosInterventionDto {
  @ApiProperty({ enum: PHASES_PHOTO })
  @IsIn(PHASES_PHOTO, { message: 'Phase : AVANT, PENDANT ou APRES.' })
  phase: PhasePhoto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @TrimOrNull()
  legende?: string | null;
}
