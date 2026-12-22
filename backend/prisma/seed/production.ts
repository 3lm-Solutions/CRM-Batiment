/**
 * Production seed — `pnpm db:seed:prod`.
 * Creates the company, ONE admin (password to change at first login) and the assistant's
 * knowledge base, from the SEED_* variables of .env. Refuses a database that is not empty.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { lireConfigSeedProduction, seedProduction } from '../../src/database/seed/production';

const lu = lireConfigSeedProduction(process.env);
if (!lu.config) {
  console.error('❌ Configuration incomplète dans backend/.env :');
  for (const e of lu.erreurs) console.error(`   - ${e}`);
  process.exit(1);
}
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('❌ DATABASE_URL manquant (.env).');
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

seedProduction(prisma, lu.config)
  .then(({ company, admin, documents }) => {
    console.log(`✅ Entreprise : ${company.nom}`);
    console.log(
      `✅ Administrateur : ${admin.email} (mot de passe à changer à la première connexion)`,
    );
    console.log(`✅ ${documents} documents dans la base de connaissances de l’assistant`);
    console.log('\nℹ️  Retirez maintenant SEED_ADMIN_PASSWORD de .env : il ne sert plus.');
  })
  .catch((error: unknown) => {
    console.error('❌', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
