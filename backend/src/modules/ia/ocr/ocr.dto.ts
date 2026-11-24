import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

/** Multipart field next to the photo: the order the delivery note belongs to. */
export class LireBonLivraisonDto {
  @ApiProperty({ example: 12, description: 'Commande fournisseur livrée' })
  @IsInt()
  @Min(1)
  commandeId: number;
}
