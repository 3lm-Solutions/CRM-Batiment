================================================================================
  BÂTLIA — Le CRM des entreprises du bâtiment (API + application web)
  3LM Solutions
================================================================================

BÂTLIA suit une affaire de bâtiment de bout en bout : prospect, devis, signature,
chantier, achats, heures, factures, réception, garanties, SAV et maintenance.
Le bureau, les sous-traitants, les fournisseurs et le client final travaillent
sur les mêmes données, depuis un navigateur.

Documentation complète : rapport-batlia (PDF / Overleaf).


--------------------------------------------------------------------------------
1. CONTENU DU DÉPÔT
--------------------------------------------------------------------------------

  backend/                 API (NestJS 11, Prisma 7, PostgreSQL)
    src/modules/           un module par métier (commercial, execution, finance,
                           pilotage, portails, referentiel, ia, core)
    src/common/            rôles, validation, erreurs, pagination, cycles de vie
    prisma/schema.prisma   schéma de la base (85 tables)
    prisma/migrations/     0_init (base complète) puis une migration par évolution
    prisma/seed/           seed de démonstration et seed de production
    test/                  tests de bout en bout (e2e)
    docs/                  messages d'erreur, audit de sécurité
    RBAC.md                droits par rôle
    .env.example           modèle de configuration (à copier en .env)
    vercel.json            déploiement Vercel + tâche quotidienne

  frontend/                Application web (React 19, Vite 7, React Query,
                           React Hook Form, Zod, Tailwind CSS 4)
    src/features/          une rubrique par métier
    src/app/               menu et accès aux pages selon le rôle
    vercel.json            déploiement Vercel, /api redirigé vers l'API


--------------------------------------------------------------------------------
2. PRÉREQUIS
--------------------------------------------------------------------------------

  - Node.js 22 ou plus
  - pnpm (toujours pnpm dans backend et frontend, jamais npm)
  - PostgreSQL 16
  - Git


--------------------------------------------------------------------------------
3. INSTALLATION LOCALE
--------------------------------------------------------------------------------

  API
    cd backend
    copy .env.example .env        # renseigner les valeurs marquées ***
    pnpm install
    pnpm db:deploy                # crée la base (migrations)
    pnpm db:seed                  # comptes et catalogue de démonstration
    pnpm dev                      # http://localhost:3000/api/v1
                                  # doc interactive : http://localhost:3000/api/docs

  Application web
    cd frontend
    pnpm install
    pnpm dev                      # http://localhost:5173


--------------------------------------------------------------------------------
4. CONFIGURATION (backend/.env)
--------------------------------------------------------------------------------

  Les secrets vont uniquement dans backend/.env (poste local) ou dans les
  variables d'environnement Vercel. Jamais dans Git.

  DATABASE_URL            base PostgreSQL
  JWT_SECRET              clé des sessions (32 caractères minimum)
  JWT_EXPIRES_IN          durée d'une session (1 jour par défaut)
  APP_URL                 adresse du site web (liens dans les emails)
  CORS_ORIGINS            adresses autorisées à appeler l'API
  NODE_ENV                production en ligne
  CRON_SECRET             clé de la tâche quotidienne
  MAIL_*, RESEND_*        envoi des emails et expéditeur affiché
  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET
                          stockage des photos et documents (obligatoire en ligne)
  UPLOAD_MAX_MB           taille maximale d'un fichier
  OPENAI_*                intelligence artificielle (compatible Groq)
  IMAP_*                  prospects reçus par email
  WHATSAPP_*              messages WhatsApp du SAV
  SEED_*                  mise en service d'un client (section 5)


--------------------------------------------------------------------------------
5. BASE DE DONNÉES ET SEEDS
--------------------------------------------------------------------------------

  pnpm db:deploy          applique les migrations
  pnpm db:migrate         crée une migration après modification du schéma
  pnpm db:studio          consulte la base dans le navigateur

  Deux seeds :
  pnpm db:seed            démonstration : entreprise, comptes (admin, technico,
                          chef, SAV, sous-traitant, fournisseur), catalogue.
                          Développement et base de test crm_e2e uniquement.
  pnpm db:seed:prod       client : UNE entreprise, UN administrateur, base de
                          connaissances de l'assistant. Rien d'autre.

  Mise en service d'un client
  1. Variables dans backend/.env :
       DATABASE_URL=postgresql://postgres:***@hote:5432/nom_de_la_base
       SEED_ENTREPRISE_NOM=Bâtiment Pro SARL
       SEED_ENTREPRISE_SIRET=73282932000074      # 14 chiffres, SIRET valide
       SEED_ENTREPRISE_EMAIL=contact@batiment-pro.fr
       SEED_ENTREPRISE_TELEPHONE=                # facultatif
       SEED_ENTREPRISE_ADRESSE=                  # facultatif
       SEED_ADMIN_EMAIL=admin@batiment-pro.fr
       SEED_ADMIN_PASSWORD=***                   # temporaire
       SEED_ADMIN_PRENOM=                        # facultatif
       SEED_ADMIN_NOM=                           # facultatif

  2. Nouvelle base, vide :
       pnpm db:deploy
       pnpm db:seed:prod

     Ou, sans mot de passe dans un fichier (PowerShell) :
       $env:DATABASE_URL = "postgresql://postgres:***@localhost:5432/crm_batiment"
       $env:SEED_ENTREPRISE_NOM = "Bâtiment Pro SARL"
       $env:SEED_ENTREPRISE_SIRET = "73282932000074"
       $env:SEED_ENTREPRISE_EMAIL = "contact@batiment-pro.fr"
       $env:SEED_ADMIN_EMAIL = "admin@batiment-pro.fr"
       $env:SEED_ADMIN_PASSWORD = "***"
       pnpm prisma migrate reset --force; pnpm db:seed:prod

  3. L'administrateur se connecte et choisit son mot de passe.
     Retirer ensuite SEED_ADMIN_PASSWORD du .env.

  Règles
  - Mot de passe admin : 10 à 72 caractères, majuscule, minuscule et chiffre.
  - db:seed:prod refuse une base qui contient déjà des données.
  - "migrate reset" efface TOUT : jamais sur la base d'un client en activité.
  - Une migration déjà appliquée ne se modifie jamais : modifier schema.prisma
    puis "pnpm db:migrate", qui en crée une nouvelle.

  Base de production créée avec les anciennes migrations (avant 0_init) :
    sauvegarde, puis dans l'éditeur SQL :  DELETE FROM "_prisma_migrations";
    puis dans backend :  pnpm prisma migrate resolve --applied 0_init
    La base n'est pas modifiée ; seul l'historique des migrations change.


--------------------------------------------------------------------------------
6. TESTS
--------------------------------------------------------------------------------

  API (backend)
    pnpm typecheck
    pnpm lint --quiet
    pnpm test                     # 321 tests unitaires
    pnpm test:e2e                 # 356 tests de bout en bout

  Les tests e2e tournent UNIQUEMENT sur la base de test crm_e2e :
    $env:DATABASE_URL = "postgresql://postgres:***@localhost:5432/crm_e2e"
    pnpm prisma migrate reset --force; pnpm db:seed
    pnpm test:e2e

  Application web (frontend)
    pnpm lint
    pnpm test                     # 43 tests
    pnpm build

  Avant chaque envoi sur GitHub : tout doit passer, et "pnpm lint --quiet"
  ne doit rien afficher.


--------------------------------------------------------------------------------
7. DÉPLOIEMENT (VERCEL)
--------------------------------------------------------------------------------

  - Deux projets Vercel sur ce dépôt : API (racine backend) et web (racine
    frontend). Chaque envoi sur la branche déployée publie une nouvelle version.
  - Le web transmet les appels /api à l'API.
  - Tâche quotidienne à 5 h UTC (backend/vercel.json) : alertes d'assurances et
    de garanties, maintenance, relances, SAV en retard, rappels de visites.
  - Le build Vercel ne touche pas la base. Après une évolution du schéma :
    "pnpm db:deploy" sur la base de production.
  - Sans SUPABASE_*, les fichiers sont perdus sur Vercel.


--------------------------------------------------------------------------------
8. RÔLES
--------------------------------------------------------------------------------

  Administrateur    tout le CRM, comptes, audit, paramètres
  Technico          prospects, clients, devis, catalogue, assistant IA
  Assistante        demandes de devis, clients, factures, commandes
  Chef de chantier  chantiers, planning, tâches, validation des heures
  Responsable SAV   tickets, planning SAV, garanties, maintenance, envois
  Agent SAV         interventions, entretiens, comptes rendus, signature
  Sous-traitant     portail : chantiers, heures, missions (sans prix)
  Fournisseur       portail : commandes, confirmation, expédition

  Un compte sous-traitant ou fournisseur est toujours lié à sa fiche :
  créer d'abord la fiche (Sous-traitants / Fournisseurs), puis le compte
  dans Utilisateurs. Le client final n'a pas de compte : il reçoit des liens
  sécurisés par email.


--------------------------------------------------------------------------------
9. SÉCURITÉ
--------------------------------------------------------------------------------

  - Chaque route déclare ses rôles ; sans déclaration, elle est refusée.
  - Le compte est relu à chaque requête (désactivation immédiate).
  - Chaque entreprise ne voit que ses données.
  - Champs inconnus refusés, tailles limitées, fichiers contrôlés par contenu.
  - Mots de passe chiffrés (bcrypt), tentatives limitées.
  - Erreurs en français, sans détail technique, avec une référence support.
  - Jamais de .env, de clé ou de mot de passe dans Git.


--------------------------------------------------------------------------------
10. DÉPANNAGE
--------------------------------------------------------------------------------

  Base pas à jour                 pnpm db:deploy, puis redémarrer l'API
  Erreur CORS                     ajouter l'adresse du site à CORS_ORIGINS
  Trop de demandes (429)          patienter une minute
  Emails non reçus en local       normal sans MAIL_HOST (affichés dans la console)
  Compte de portail sans contenu  signalé sur Utilisateurs : lier la fiche
  Erreur avec "référence : ..."   transmettre la référence : elle retrouve la
                                  requête dans les journaux de l'API


--------------------------------------------------------------------------------
11. DOCUMENTS
--------------------------------------------------------------------------------

  backend/RBAC.md                         droits par rôle
  backend/docs/MESSAGES-ERREUR.md         tous les messages d'erreur
  backend/docs/AUDIT-SECURITE-22-12.md    audit de sécurité
  API-ENDPOINTS-BATLIA.txt                liste des routes de l'API
  rapport-batlia (PDF / Overleaf)         rapport technique et guide

================================================================================
