#!/usr/bin/env node
/**
 * Applique les migrations Prisma sur la base de CHAQUE client (option 2 : une base par client).
 *
 * Liste des bases : backend/clients.local.txt (jamais dans Git), une ligne par client :
 *   client1  postgresql://user:motdepasse@hote:5432/postgres
 *   client2  postgresql://user:motdepasse@hote:5432/postgres
 * Lignes vides et lignes commençant par # ignorées. Utiliser l'URL DIRECTE (port 5432), pas le pool.
 *
 * Usage (dans backend) :
 *   pnpm db:deploy:clients              applique les migrations, client par client
 *   pnpm db:deploy:clients -- --statut  affiche seulement l'état des migrations
 *   pnpm db:deploy:clients -- --essai   montre ce qui serait fait, sans rien lancer
 *   pnpm db:deploy:clients -- --continuer   ne s'arrête pas au premier échec
 *   pnpm db:deploy:clients -- --client=client2   un seul client (branche client2 mise à jour)
 *   pnpm db:deploy:clients -- --fichier=autre.txt
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (nom) => args.includes(`--${nom}`);
const fichierArg = args.find((a) => a.startsWith('--fichier='));
const clientArg = args.find((a) => a.startsWith('--client='))?.slice('--client='.length);
const fichier = resolve(
  racine,
  fichierArg ? fichierArg.slice('--fichier='.length) : 'clients.local.txt',
);

/** URL lisible dans le terminal : le mot de passe n'est jamais affiché. */
export function masquer(url) {
  try {
    const u = new URL(url);
    if (u.password) u.password = '***';
    return `${u.protocol}//${u.username ? `${u.username}@` : ''}${u.host}${u.pathname}`;
  } catch {
    return '(URL invalide)';
  }
}

/** Lit « nom url » par ligne ; renvoie aussi les erreurs de format avec leur numéro de ligne. */
export function lireClients(texte) {
  const clients = [];
  const erreurs = [];
  const noms = new Set();
  texte.split(/\r?\n/).forEach((brute, i) => {
    const ligne = brute.trim();
    if (!ligne || ligne.startsWith('#')) return;
    const [nom, url, ...reste] = ligne.split(/\s+/);
    if (!url || reste.length) {
      erreurs.push(`ligne ${i + 1} : attendu « nom URL » (deux éléments séparés par un espace)`);
      return;
    }
    if (!/^postgres(ql)?:\/\//.test(url)) {
      erreurs.push(`ligne ${i + 1} : « ${nom} » n'a pas une URL PostgreSQL (postgresql://...)`);
      return;
    }
    if (noms.has(nom)) {
      erreurs.push(`ligne ${i + 1} : le nom « ${nom} » est déjà utilisé`);
      return;
    }
    noms.add(nom);
    clients.push({ nom, url });
  });
  return { clients, erreurs };
}

function principal() {
  if (!existsSync(fichier)) {
    console.error(`❌ Fichier introuvable : ${fichier}`);
    console.error(
      '   Copiez clients.example.txt en clients.local.txt et renseignez une ligne par client.',
    );
    process.exit(1);
  }
  const lus = lireClients(readFileSync(fichier, 'utf8'));
  const erreurs = lus.erreurs;
  const clients = clientArg ? lus.clients.filter((c) => c.nom === clientArg) : lus.clients;
  if (clientArg && !clients.length && !erreurs.length) {
    console.error(`❌ Client « ${clientArg} » absent de ${fichier}.`);
    process.exit(1);
  }
  if (erreurs.length) {
    console.error(`❌ ${fichier} :`);
    for (const e of erreurs) console.error(`   - ${e}`);
    process.exit(1);
  }
  if (!clients.length) {
    console.error(`❌ Aucun client dans ${fichier}.`);
    process.exit(1);
  }

  const commande = option('statut') ? 'status' : 'deploy';
  console.log(
    `${clients.length} client(s) — prisma migrate ${commande}${option('essai') ? ' (essai, rien n’est lancé)' : ''}\n`,
  );

  const echecs = [];
  for (const { nom, url } of clients) {
    console.log(`── ${nom} : ${masquer(url)}`);
    if (option('essai')) continue;
    const r = spawnSync('pnpm', ['exec', 'prisma', 'migrate', commande], {
      cwd: racine,
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (r.status === 0) {
      console.log(`✅ ${nom}\n`);
      continue;
    }
    console.error(`❌ ${nom} : échec (code ${r.status ?? 'inconnu'})\n`);
    echecs.push(nom);
    if (!option('continuer')) break;
  }

  if (option('essai')) return;
  if (echecs.length) {
    console.error(`Échec pour : ${echecs.join(', ')}.`);
    if (!option('continuer'))
      console.error(
        'Les clients suivants n’ont pas été traités (ajoutez --continuer pour tout tenter).',
      );
    process.exit(1);
  }
  console.log(`Terminé : ${clients.length} client(s) à jour.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
