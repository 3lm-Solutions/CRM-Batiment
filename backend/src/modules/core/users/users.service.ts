import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AuthUser,
  BusinessException,
  paginate,
  parseSort,
  STAFF,
  toSkipTake,
} from '../../../common';
import type { Env } from '../../../config/env.validation';
import { Prisma, Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { MailService } from '../mail/mail.service';
import { accountCreatedMail, temporaryPasswordResetMail } from '../mail/templates/auth.templates';
import { CreateUserDto, QueryUsersDto, UpdateUserDto, UserOptionsQueryDto } from './dto/users.dto';
import { type LienPortail, lienPortailDemande } from './portail-lien';

export const USER_SELECT = {
  id: true,
  email: true,
  nom: true,
  prenom: true,
  role: true,
  telephone: true,
  actif: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const SORTABLE = ['nom', 'email', 'role', 'createdAt', 'lastLoginAt'] as const;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async findAll(admin: AuthUser, query: QueryUsersDto) {
    const where: Prisma.UserWhereInput = {
      companyId: admin.companyId,
      role: query.role,
      actif: query.actif,
      ...(query.search && {
        OR: [
          { nom: { contains: query.search, mode: 'insensitive' } },
          { prenom: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: parseSort(query.sort, SORTABLE, { nom: 'asc' }),
        ...toSkipTake(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginate(data, total, query);
  }

  /**
   * Lightweight list for dropdowns: name + role of active accounts. Without `roles`: internal staff.
   * Asked roles are honoured — before, only staff roles were kept, so SOUS_TRAITANT accounts never
   * appeared when assigning a task or opening a job site, and FOURNISSEUR accounts could not be
   * linked to a supplier. Supplier accounts are listed for the admin only (only he links them).
   */
  options(user: AuthUser, query: UserOptionsQueryDto) {
    const allowed = (Object.values(Role) as Role[]).filter(
      (r) => r !== Role.FOURNISSEUR || user.role === Role.ADMIN,
    );
    const roles = query.roles?.length ? query.roles.filter((r) => allowed.includes(r)) : STAFF;
    return this.prisma.user.findMany({
      where: { companyId: user.companyId, actif: true, role: { in: roles } },
      select: { id: true, nom: true, prenom: true, role: true },
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
  }

  async findOne(admin: AuthUser, id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, companyId: admin.companyId },
      select: USER_SELECT,
    });
    if (!user) throw new NotFoundException(`Utilisateur #${id} introuvable`);
    return user;
  }

  async create(admin: AuthUser, dto: CreateUserDto) {
    const { fournisseurId, sousTraitantId, ...data } = dto;
    const lien = await this.lienPortail(admin.companyId, dto.role, {
      fournisseurId,
      sousTraitantId,
    });
    const temporaryPassword = this.passwords.generateTemporaryPassword();
    const password = await this.passwords.hash(temporaryPassword);

    // Account and link together, or nothing: never a portal account without its record.
    // Email already used -> P2002 -> 409 DUPLICATE (global filter)
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { ...data, companyId: admin.companyId, password, mustChangePassword: true },
        select: USER_SELECT,
      });
      await this.appliquerLien(tx, lien, created.id);
      return created;
    });

    const emailSent = await this.mail.send(
      user.email,
      accountCreatedMail({ ...user, temporaryPassword, appUrl: this.appUrl() }),
    );

    this.logger.log(`Utilisateur #${user.id} (${user.role}) créé par #${admin.id}`);
    return { user, emailSent, ...this.exposeInDev(temporaryPassword) };
  }

  async update(admin: AuthUser, id: number, dto: UpdateUserDto) {
    const target = await this.findOne(admin, id);
    const { fournisseurId, sousTraitantId, ...data } = dto;
    const changeDeRole = !!dto.role && dto.role !== target.role;
    let lien: LienPortail = null;

    if (!changeDeRole && (fournisseurId || sousTraitantId)) {
      throw new BusinessException(
        'LIEN_PORTAIL_INVALIDE',
        'Pour changer la fiche liée à ce compte, passez par la page Fournisseurs ou Sous-traitants.',
      );
    }

    if (changeDeRole) {
      if (target.id === admin.id) {
        throw new BusinessException(
          'PROPRE_ROLE',
          'Vous ne pouvez pas modifier votre propre rôle.',
        );
      }
      if (target.role === Role.ADMIN)
        await this.ensureAnotherActiveAdmin(admin.companyId, target.id);
    }

    if (changeDeRole) {
      // A linked portal account keeps its role: otherwise the supplier / subcontractor would stay
      // linked to an office account and its portal would be lost without any warning.
      const lie = await this.ficheLiee(id);
      if (lie) {
        throw new BusinessException(
          'COMPTE_PORTAIL_LIE',
          `Ce compte est lié au ${lie.type} « ${lie.nom} ». Déliez-le d’abord depuis la page ${lie.page}, puis changez son rôle.`,
        );
      }
      lien = await this.lienPortail(admin.companyId, dto.role!, { fournisseurId, sousTraitantId });
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id }, data, select: USER_SELECT });
      await this.appliquerLien(tx, lien, id);
      return updated;
    });
  }

  /**
   * Active portal accounts without their supplier / subcontractor record: they open an empty
   * portal. Shown to the admin so he can link them (or deactivate them).
   */
  sansPortail(admin: AuthUser) {
    return this.prisma.user.findMany({
      where: {
        companyId: admin.companyId,
        actif: true,
        OR: [
          { role: Role.FOURNISSEUR, profilFournisseur: null },
          { role: Role.SOUS_TRAITANT, profilSousTraitant: null },
        ],
      },
      select: USER_SELECT,
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
    });
  }

  async deactivate(admin: AuthUser, id: number) {
    const target = await this.findOne(admin, id);
    if (target.id === admin.id) {
      throw new BusinessException(
        'PROPRE_COMPTE',
        'Vous ne pouvez pas désactiver votre propre compte.',
      );
    }
    if (target.role === Role.ADMIN) await this.ensureAnotherActiveAdmin(admin.companyId, target.id);

    // Takes effect on the user's very next request (JwtAuthGuard checks `actif`)
    return this.prisma.user.update({ where: { id }, data: { actif: false }, select: USER_SELECT });
  }

  async activate(admin: AuthUser, id: number) {
    await this.findOne(admin, id);
    return this.prisma.user.update({ where: { id }, data: { actif: true }, select: USER_SELECT });
  }

  async resetPassword(admin: AuthUser, id: number) {
    const target = await this.findOne(admin, id);
    const temporaryPassword = this.passwords.generateTemporaryPassword();

    await this.prisma.user.update({
      where: { id },
      data: {
        password: await this.passwords.hash(temporaryPassword),
        mustChangePassword: true,
        tokenVersion: { increment: 1 }, // closes the user's open sessions
        resetCodeHash: null,
        resetCodeExpiresAt: null,
      },
    });

    const emailSent = await this.mail.send(
      target.email,
      temporaryPasswordResetMail({
        prenom: target.prenom,
        temporaryPassword,
        appUrl: this.appUrl(),
      }),
    );

    this.logger.log(`Mot de passe de #${id} réinitialisé par #${admin.id}`);
    return { emailSent, ...this.exposeInDev(temporaryPassword) };
  }

  /**
   * Hard delete. If the user is referenced (quotes, tickets…) PostgreSQL refuses ->
   * 409 RESOURCE_IN_USE: deactivation is the normal path.
   */
  async remove(admin: AuthUser, id: number): Promise<void> {
    const target = await this.findOne(admin, id);
    if (target.id === admin.id) {
      throw new BusinessException(
        'PROPRE_COMPTE',
        'Vous ne pouvez pas supprimer votre propre compte.',
      );
    }
    if (target.role === Role.ADMIN) {
      throw new BusinessException(
        'SUPPRESSION_ADMIN',
        'Un compte administrateur ne peut pas être supprimé.',
      );
    }
    await this.prisma.user.delete({ where: { id } });
  }

  // ── helpers ─────────────────────────────────────────────────────────────

  /** Link required by the role, checked against the company's records (exists, still free). */
  private async lienPortail(
    companyId: number,
    role: Role,
    ids: { fournisseurId?: number; sousTraitantId?: number },
  ): Promise<LienPortail> {
    const r = lienPortailDemande(role, ids);
    if (r.erreur) throw new BusinessException(r.erreur.code, r.erreur.message);
    const lien = r.lien ?? null;
    if (!lien) return null;

    const fiche =
      lien.type === 'fournisseur'
        ? await this.prisma.fournisseur.findFirst({
            where: { id: lien.id, companyId },
            select: { nom: true, userId: true },
          })
        : await this.prisma.sousTraitant.findFirst({
            where: { id: lien.id, companyId },
            select: { nom: true, userId: true },
          });
    const libelle = lien.type === 'fournisseur' ? 'fournisseur' : 'sous-traitant';
    if (!fiche) throw new NotFoundException(`Ce ${libelle} est introuvable.`);
    if (fiche.userId) {
      throw new BusinessException(
        'COMPTE_DEJA_LIE',
        `Le ${libelle} « ${fiche.nom} » a déjà un compte de portail. Déliez-le d’abord, ou choisissez un autre ${libelle}.`,
      );
    }
    return lien;
  }

  private async appliquerLien(tx: Prisma.TransactionClient, lien: LienPortail, userId: number) {
    if (!lien) return;
    // Conditional (userId still null): two admins linking the same record at once → one wins
    const { count } =
      lien.type === 'fournisseur'
        ? await tx.fournisseur.updateMany({
            where: { id: lien.id, userId: null },
            data: { userId },
          })
        : await tx.sousTraitant.updateMany({
            where: { id: lien.id, userId: null },
            data: { userId },
          });
    if (!count) {
      throw new BusinessException(
        'COMPTE_DEJA_LIE',
        'Cette fiche vient d’être liée à un autre compte. Rechargez et choisissez-en une autre.',
      );
    }
  }

  /** Supplier / subcontractor record this account is linked to, if any. */
  private async ficheLiee(userId: number) {
    const [f, st] = await Promise.all([
      this.prisma.fournisseur.findFirst({ where: { userId }, select: { nom: true } }),
      this.prisma.sousTraitant.findFirst({ where: { userId }, select: { nom: true } }),
    ]);
    if (f) return { type: 'fournisseur', nom: f.nom, page: 'Fournisseurs' };
    if (st) return { type: 'sous-traitant', nom: st.nom, page: 'Sous-traitants' };
    return null;
  }

  private async ensureAnotherActiveAdmin(companyId: number, excludedId: number): Promise<void> {
    const others = await this.prisma.user.count({
      where: { companyId, role: Role.ADMIN, actif: true, id: { not: excludedId } },
    });
    if (others === 0) {
      throw new BusinessException(
        'DERNIER_ADMIN',
        "Impossible : c'est le dernier administrateur actif de l'entreprise.",
      );
    }
  }

  private appUrl(): string {
    return this.config.get('APP_URL', { infer: true });
  }

  /** The temporary password is returned in the API response only outside production. */
  private exposeInDev(temporaryPassword: string): { temporaryPassword?: string } {
    return this.config.get('NODE_ENV', { infer: true }) === 'production'
      ? {}
      : { temporaryPassword };
  }
}
