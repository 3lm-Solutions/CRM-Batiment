import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { type AuthUser, BusinessException, CurrentUser, Roles } from '../../../common';
import { Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { MailService, MAX_TENTATIVES_ENVOI } from '../../core/mail/mail.service';
import { WHATSAPP_MODELES, WhatsappService } from '../../core/mail/whatsapp.service';

export class EnvoisQueryDto {
  @ApiPropertyOptional({ enum: ['EMAIL', 'WHATSAPP'] })
  @IsOptional()
  @IsIn(['EMAIL', 'WHATSAPP'])
  canal?: string;
  @ApiPropertyOptional({ enum: ['ENVOYE', 'ECHEC', 'NON_CONFIGURE', 'SANS_CONSENTEMENT'] })
  @IsOptional()
  @IsIn(['ENVOYE', 'ECHEC', 'NON_CONFIGURE', 'SANS_CONSENTEMENT'])
  statut?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() ticketId?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) search?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}
export class ModeleDto {
  @ApiPropertyOptional({ description: 'WhatsApp : nom du modèle approuvé par Meta' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sujet?: string | null;
  @ApiProperty({ description: 'WhatsApp : code langue (fr, fr_FR…)' })
  @IsString()
  @MaxLength(5000)
  corps: string;
}

export class ModeleEmailDto {
  @ApiProperty({ description: 'Objet ; {{1}}, {{2}}… = variables' })
  @IsString()
  @MaxLength(200)
  sujet: string;
  @ApiProperty({
    description: 'Texte ; {{1}}, {{2}}… = variables ; une ligne vide = nouveau paragraphe',
  })
  @IsString()
  @MaxLength(5000)
  corps: string;
}

/** Every logged send (email, WhatsApp), the retries of the failed ones, the message templates. */
@Injectable()
export class EnvoisService {
  private readonly logger = new Logger(EnvoisService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly whatsapp: WhatsappService,
  ) {}

  async list(user: AuthUser, q: EnvoisQueryDto) {
    const where = {
      companyId: user.companyId,
      canal: q.canal,
      statut: q.statut,
      ticketId: q.ticketId,
      ...(q.search && {
        OR: [
          { destinataire: { contains: q.search, mode: 'insensitive' as const } },
          { sujet: { contains: q.search, mode: 'insensitive' as const } },
          { evenement: { contains: q.search, mode: 'insensitive' as const } },
        ],
      }),
    };
    const page = q.page ?? 1;
    const [data, total, parStatut] = await Promise.all([
      this.prisma.envoiNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * 50,
        take: 50,
        select: {
          id: true,
          canal: true,
          destinataire: true,
          evenement: true,
          sujet: true,
          statut: true,
          erreur: true,
          tentatives: true,
          ticketId: true,
          createdAt: true,
        },
      }),
      this.prisma.envoiNotification.count({ where }),
      this.prisma.envoiNotification.groupBy({
        by: ['statut'],
        where: { companyId: user.companyId },
        _count: { _all: true },
      }),
    ]);
    return {
      data,
      meta: { total, page, limit: 50, totalPages: Math.max(1, Math.ceil(total / 50)) },
      parStatut: Object.fromEntries(parStatut.map((s) => [s.statut, s._count._all])),
      whatsappConfigure: this.whatsapp.configure,
    };
  }

  async renvoyer(user: AuthUser, id: number) {
    const e = await this.prisma.envoiNotification.findFirst({
      where: { id, companyId: user.companyId },
    });
    if (!e) throw new NotFoundException(`Envoi #${id} introuvable`);
    const ok =
      e.canal === 'EMAIL' ? await this.mail.renvoyer(id) : await this.whatsapp.renvoyer(id);
    return { ok };
  }

  /** Every 30 min: failed sends of the last 24 h are retried (3 times at most). */
  @Cron('*/30 * * * *')
  async relancer() {
    const echecs = await this.prisma.envoiNotification.findMany({
      where: {
        statut: 'ECHEC',
        tentatives: { lt: MAX_TENTATIVES_ENVOI },
        createdAt: { gte: new Date(Date.now() - 86_400_000) },
      },
      select: { id: true, canal: true },
      take: 100,
    });
    let ok = 0;
    for (const e of echecs)
      if (await (e.canal === 'EMAIL' ? this.mail.renvoyer(e.id) : this.whatsapp.renvoyer(e.id)))
        ok++;
    if (echecs.length) this.logger.log(`Envois relancés : ${ok}/${echecs.length} réussis`);
    return { relances: echecs.length, ok };
  }

  async modeles(user: AuthUser) {
    const perso = await this.prisma.modeleMessage.findMany({
      where: { companyId: user.companyId },
    });
    return Object.entries(WHATSAPP_MODELES).map(([evenement, d]) => {
      const p = perso.find((x) => x.code === `WA_${evenement}`);
      return {
        code: `WA_${evenement}`,
        evenement,
        canal: 'WHATSAPP',
        variables: d.variables,
        templateParDefaut: d.template,
        template: p?.sujet || d.template,
        langue: p?.corps || 'fr',
        personnalise: !!p,
      };
    });
  }

  /** CDC SAV 6: email texts the company rewrote (otherwise the standard email is sent). */
  async modelesEmail(user: AuthUser) {
    const perso = await this.prisma.modeleMessage.findMany({
      where: { companyId: user.companyId, code: { startsWith: 'MAIL_' } },
    });
    return Object.entries(WHATSAPP_MODELES).map(([evenement, d]) => {
      const p = perso.find((x) => x.code === `MAIL_${evenement}`);
      return {
        evenement,
        variables: d.variables,
        sujet: p?.sujet ?? '',
        corps: p?.corps ?? '',
        personnalise: !!p,
      };
    });
  }

  async enregistrerModeleEmail(user: AuthUser, evenement: string, dto: ModeleEmailDto) {
    if (!WHATSAPP_MODELES[evenement]) throw new NotFoundException(`Événement ${evenement} inconnu`);
    const sujet = dto.sujet.trim();
    const corps = dto.corps.trim();
    if (!sujet || !corps)
      throw new BusinessException(
        'MODELE_VIDE',
        'Objet et texte sont obligatoires (ou revenez au texte standard).',
      );
    const code = `MAIL_${evenement}`;
    await this.prisma.modeleMessage.upsert({
      where: { companyId_code: { companyId: user.companyId, code } },
      create: { companyId: user.companyId, code, sujet, corps },
      update: { sujet, corps },
    });
    return this.modelesEmail(user);
  }

  async reinitialiserModeleEmail(user: AuthUser, evenement: string) {
    await this.prisma.modeleMessage.deleteMany({
      where: { companyId: user.companyId, code: `MAIL_${evenement}` },
    });
    return this.modelesEmail(user);
  }

  async enregistrerModele(user: AuthUser, code: string, dto: ModeleDto) {
    if (!Object.keys(WHATSAPP_MODELES).some((e) => `WA_${e}` === code))
      throw new NotFoundException(`Modèle ${code} inconnu`);
    await this.prisma.modeleMessage.upsert({
      where: { companyId_code: { companyId: user.companyId, code } },
      create: {
        companyId: user.companyId,
        code,
        sujet: dto.sujet?.trim() || null,
        corps: dto.corps.trim() || 'fr',
      },
      update: { sujet: dto.sujet?.trim() || null, corps: dto.corps.trim() || 'fr' },
    });
    return this.modeles(user);
  }
}

@ApiTags('Envois (email, WhatsApp)')
@ApiBearerAuth()
@Controller('envois')
export class EnvoisController {
  constructor(private readonly service: EnvoisService) {}

  @Roles(Role.ADMIN, Role.RESPONSABLE_SAV)
  @Get()
  @ApiOperation({ summary: 'Historique des envois aux clients (statut, erreurs, relances)' })
  list(@CurrentUser() user: AuthUser, @Query() q: EnvoisQueryDto) {
    return this.service.list(user, q);
  }

  @Roles(Role.ADMIN, Role.RESPONSABLE_SAV)
  @Post(':id/renvoyer')
  renvoyer(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.service.renvoyer(user, id);
  }

  @Roles(Role.ADMIN, Role.RESPONSABLE_SAV)
  @Get('modeles')
  modeles(@CurrentUser() user: AuthUser) {
    return this.service.modeles(user);
  }

  @Roles(Role.ADMIN, Role.RESPONSABLE_SAV)
  @Get('modeles-email')
  modelesEmail(@CurrentUser() user: AuthUser) {
    return this.service.modelesEmail(user);
  }

  @Roles(Role.ADMIN)
  @Put('modeles-email/:evenement')
  @ApiOperation({
    summary: 'Texte personnalisé de l’email d’un événement ({{1}}, {{2}}… = variables)',
  })
  enregistrerEmail(
    @CurrentUser() user: AuthUser,
    @Param('evenement') evenement: string,
    @Body() dto: ModeleEmailDto,
  ) {
    return this.service.enregistrerModeleEmail(user, evenement, dto);
  }

  @Roles(Role.ADMIN)
  @Delete('modeles-email/:evenement')
  @ApiOperation({ summary: 'Revenir à l’email standard' })
  reinitialiserEmail(@CurrentUser() user: AuthUser, @Param('evenement') evenement: string) {
    return this.service.reinitialiserModeleEmail(user, evenement);
  }

  @Roles(Role.ADMIN)
  @Put('modeles/:code')
  enregistrer(@CurrentUser() user: AuthUser, @Param('code') code: string, @Body() dto: ModeleDto) {
    return this.service.enregistrerModele(user, code, dto);
  }
}

/** CDC SAV 4.9 / 6: send log, retries, WhatsApp template names. */
@Module({ controllers: [EnvoisController], providers: [EnvoisService] })
export class EnvoisModule {}
