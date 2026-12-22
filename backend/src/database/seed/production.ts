import { hash } from 'bcryptjs';
import { PrismaClient, Role } from '../../generated/prisma/client';
import { isSiret } from '../../common/validators/entreprise.validator';
import { PASSWORD_POLICY } from '../../shared';
import { seedConnaissances } from './assistant';

/**
 * Clean start for a real client (`pnpm db:seed:prod`):
 * the company, ONE admin account and the assistant's knowledge base. Nothing else —
 * no demo accounts, no known passwords, no catalogue, no clients: the client enters his own data.
 *
 * Everything comes from the environment, never from the code.
 */
export interface ConfigSeedProduction {
  entreprise: {
    nom: string;
    siret: string;
    email: string;
    telephone: string | null;
    adresse: string | null;
  };
  admin: { email: string; password: string; prenom: string; nom: string };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reads and checks the SEED_* variables. Returns the list of what is wrong instead of throwing. */
export function lireConfigSeedProduction(
  env: Record<string, string | undefined>,
): { config: ConfigSeedProduction; erreurs: [] } | { config: null; erreurs: string[] } {
  const v = (cle: string) => env[cle]?.trim() || '';
  const erreurs: string[] = [];

  const nom = v('SEED_ENTREPRISE_NOM');
  const siret = v('SEED_ENTREPRISE_SIRET').replace(/\s/g, '');
  const emailEntreprise = v('SEED_ENTREPRISE_EMAIL').toLowerCase();
  const email = v('SEED_ADMIN_EMAIL').toLowerCase();
  const password = env.SEED_ADMIN_PASSWORD ?? '';

  if (!nom) erreurs.push('SEED_ENTREPRISE_NOM manquant (raison sociale de l’entreprise).');
  if (!isSiret(siret)) erreurs.push('SEED_ENTREPRISE_SIRET invalide (14 chiffres).');
  if (!EMAIL.test(emailEntreprise)) erreurs.push('SEED_ENTREPRISE_EMAIL invalide.');
  if (!EMAIL.test(email)) erreurs.push('SEED_ADMIN_EMAIL invalide.');
  if (!motDePasseSolide(password))
    erreurs.push(`SEED_ADMIN_PASSWORD trop faible. ${PASSWORD_POLICY.description}`);

  if (erreurs.length) return { config: null, erreurs };
  return {
    config: {
      entreprise: {
        nom,
        siret,
        email: emailEntreprise,
        telephone: v('SEED_ENTREPRISE_TELEPHONE') || null,
        adresse: v('SEED_ENTREPRISE_ADRESSE') || null,
      },
      admin: {
        email,
        password,
        prenom: v('SEED_ADMIN_PRENOM') || 'Administrateur',
        nom: v('SEED_ADMIN_NOM') || nom,
      },
    },
    erreurs: [],
  };
}

/** Same rule as the API (IsAppPassword): 10+ characters, an upper case, a lower case, a digit. */
export function motDePasseSolide(p: string): boolean {
  return (
    p.length >= PASSWORD_POLICY.minLength &&
    p.length <= 72 &&
    /[a-z]/.test(p) &&
    /[A-Z]/.test(p) &&
    /\d/.test(p)
  );
}

/**
 * Creates the company + admin + knowledge base. Refuses if the database already holds a
 * company or a user: it never touches existing data.
 */
export async function seedProduction(prisma: PrismaClient, config: ConfigSeedProduction) {
  const [entreprises, utilisateurs] = await Promise.all([
    prisma.company.count(),
    prisma.user.count(),
  ]);
  if (entreprises || utilisateurs) {
    throw new Error(
      `La base n’est pas vide (${entreprises} entreprise(s), ${utilisateurs} compte(s)). ` +
        'Le seed de production ne s’applique qu’à une base neuve : rien n’a été modifié.',
    );
  }

  return prisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        nom: config.entreprise.nom,
        siret: config.entreprise.siret,
        email: config.entreprise.email,
        telephone: config.entreprise.telephone,
        adresse: config.entreprise.adresse,
        tvaDefaut: 20,
        devise: 'EUR',
      },
    });
    const admin = await tx.user.create({
      data: {
        companyId: company.id,
        email: config.admin.email,
        password: await hash(config.admin.password, 12),
        role: Role.ADMIN,
        prenom: config.admin.prenom,
        nom: config.admin.nom,
        mustChangePassword: true, // the password from .env must be replaced at first login
      },
      select: { id: true, email: true },
    });
    const documents = await seedConnaissances(tx as unknown as PrismaClient, company.id);
    return { company, admin, documents };
  });
}
