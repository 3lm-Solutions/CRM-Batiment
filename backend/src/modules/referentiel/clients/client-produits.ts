import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, Min } from 'class-validator';
import {
  type AuthUser,
  BUREAU,
  BusinessException,
  CurrentUser,
  Roles,
  SAV_EQUIPE,
} from '../../../common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export class CreateClientProduitDto {
  @ApiProperty({ description: 'Prestation du catalogue' })
  @IsInt()
  @Min(1)
  prestationId: number;

  @ApiPropertyOptional({ description: 'Producteur : un sous-traitant (vide = notre entreprise)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  sousTraitantId?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  chantierId?: number | null;
}

export const CLIENT_PRODUIT_SELECT = {
  id: true,
  createdAt: true,
  prestation: { select: { id: true, nom: true } },
  sousTraitant: { select: { id: true, nom: true } },
  chantier: { select: { id: true, reference: true, adresse: true } },
} satisfies Prisma.ClientProduitSelect;

/** Products a client has (catalogue prestations), each made by us or by a subcontractor. */
@Injectable()
export class ClientProduitsService {
  constructor(private readonly prisma: PrismaService) {}

  private async client(user: AuthUser, clientId: number) {
    const ok = await this.prisma.client.count({
      where: { id: clientId, companyId: user.companyId },
    });
    if (!ok) throw new NotFoundException(`Client #${clientId} introuvable`);
  }

  /** Choices of the form: active catalogue prestations and subcontractors (lists closed to SAV staff). */
  async options(user: AuthUser) {
    const [prestations, sousTraitants] = await Promise.all([
      this.prisma.prestation.findMany({
        where: { companyId: user.companyId, actif: true },
        select: { id: true, nom: true },
        orderBy: { nom: 'asc' },
      }),
      this.prisma.sousTraitant.findMany({
        where: { companyId: user.companyId },
        select: { id: true, nom: true, userId: true },
        orderBy: { nom: 'asc' },
      }),
    ]);
    return {
      prestations,
      sousTraitants: sousTraitants.map(({ userId, ...s }) => ({ ...s, avecPortail: !!userId })),
    };
  }

  async list(user: AuthUser, clientId: number) {
    await this.client(user, clientId);
    return this.prisma.clientProduit.findMany({
      where: { clientId, companyId: user.companyId },
      select: CLIENT_PRODUIT_SELECT,
      orderBy: { id: 'asc' },
    });
  }

  async create(user: AuthUser, clientId: number, dto: CreateClientProduitDto) {
    await this.client(user, clientId);
    const companyId = user.companyId;
    const [prestation, st, chantier] = await Promise.all([
      this.prisma.prestation.count({ where: { id: dto.prestationId, companyId } }),
      dto.sousTraitantId
        ? this.prisma.sousTraitant.count({ where: { id: dto.sousTraitantId, companyId } })
        : 1,
      dto.chantierId
        ? this.prisma.chantier.count({ where: { id: dto.chantierId, companyId, clientId } })
        : 1,
    ]);
    if (!prestation || !st || !chantier)
      throw new BusinessException(
        'LIEN_INVALIDE',
        'Prestation, sous-traitant ou chantier invalide.',
      );
    return this.prisma.clientProduit.create({
      data: {
        companyId,
        clientId,
        prestationId: dto.prestationId,
        sousTraitantId: dto.sousTraitantId ?? null,
        chantierId: dto.chantierId ?? null,
      },
      select: CLIENT_PRODUIT_SELECT,
    });
  }

  async remove(user: AuthUser, clientId: number, id: number) {
    const { count } = await this.prisma.clientProduit.deleteMany({
      where: { id, clientId, companyId: user.companyId },
    });
    if (!count) throw new NotFoundException('Produit introuvable');
  }
}

@ApiTags('Clients')
@ApiBearerAuth()
@Roles(...BUREAU, ...SAV_EQUIPE)
@Controller('clients/:clientId/produits')
export class ClientProduitsController {
  constructor(private readonly produits: ClientProduitsService) {}

  /** Choices for the product form. */
  @Get('options')
  options(@CurrentUser() user: AuthUser) {
    return this.produits.options(user);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('clientId', ParseIntPipe) clientId: number) {
    return this.produits.list(user, clientId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Param('clientId', ParseIntPipe) clientId: number,
    @Body() dto: CreateClientProduitDto,
  ) {
    return this.produits.create(user, clientId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('clientId', ParseIntPipe) clientId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.produits.remove(user, clientId, id);
  }
}
