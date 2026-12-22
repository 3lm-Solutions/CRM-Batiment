# Audit sécurité, structure et messages — 22/12/2026

Relecture du code de la branche `gara` (commit `fc9a707`), backend + web + mobile.

## Ce qui était déjà solide (vérifié, rien à changer)

- **Droits** : chaque route doit déclarer `@Roles()` ou `@Public()`, sinon elle est refusée à tout le monde (refus par défaut). Un test (`rbac-coverage`) le vérifie sur toutes les routes.
- **Session** : à chaque requête, le compte est relu en base (actif, rôle, entreprise, version du jeton). Un rôle modifié dans un jeton ne sert à rien ; un compte désactivé ou un mot de passe changé coupe l’accès tout de suite.
- **Données envoyées** : champs inconnus refusés (`forbidNonWhitelisted`), tailles limitées, messages en français.
- **Mots de passe** : bcrypt, règle unique (10 caractères, majuscule, minuscule, chiffre), essais limités (5 par minute sur la connexion).
- **Liens publics** (devis, factures, enquête SAV, espace client) : jetons aléatoires de 24 à 48 octets (`crypto.randomBytes`), stockés hachés pour la plupart, nombre d’appels limité.
- **Fichiers** : type reconnu par les premiers octets du fichier (pas par l’extension), noms nettoyés, clés de stockage aléatoires.
- **Emails** : toutes les valeurs saisies sont échappées (`escapeHtml`) dans les gabarits HTML.
- **En-têtes HTTP** : helmet (anti-sniffing, anti-clickjacking…), CORS limité à la liste `CORS_ORIGINS`.
- **SQL** : Prisma partout ; une seule requête brute (`TRUNCATE` du bac à sable), qui n’utilise aucune valeur saisie et ne tourne que sur une base nommée « demo ».
- **Erreurs** : aucune trace technique renvoyée ; erreurs de base traduites (doublon, élément utilisé ailleurs, introuvable).
- **Seed de démonstration** : refusé en production.

## Corrigé dans cette livraison

| # | Constat | Gravité | Correction | Test |
|---|---|---|---|---|
| 1 | `PATCH /commandes-fournisseur/:id` avec une date sans heure (« 2026-12-30 ») → erreur 500 | Moyenne | Date convertie avant la base (`toDates`) | e2e `securite` : « date sans heure sur une commande » |
| 2 | Un prospect « NOUVEAU » pouvait être « rouvert » | Faible | Seul un prospect rejeté se rouvre (code `PROSPECT_NON_REJETE`) | e2e `securite` : « corrections du 22/12 » |
| 3 | Une valeur refusée par la base (date, type) donnait une 500 | Moyenne | Devient une 400 « Une valeur envoyée n’a pas le bon format… », et est notée dans les logs comme bug à corriger | unitaire `all-exceptions.filter.spec` |
| 4 | Doublon : le message affichait des noms de colonnes (« companyId, siret ») | Faible | Message en français par champ : « Ce SIRET est déjà utilisé. » | unitaire |
| 5 | En production, « base pas à jour » demandait à l’utilisateur de lancer `pnpm db:deploy` | Faible | 503 « Service momentanément indisponible » en production (message technique gardé en développement) | unitaire |
| 6 | Erreur inconnue : « Erreur interne du serveur » sans piste | Faible | Message clair + référence de la requête affichée sur le web pour le support | unitaire + web |
| 7 | Dépendances avec failles connues (backend : `semver`, `effect`, `mysql2` ; web : `ws`) | Moyenne | Versions corrigées imposées (`overrides` dans `pnpm-workspace.yaml`) ; `pnpm audit` backend : 0 faille | `pnpm audit --prod` |
| 8 | Aucun test web | — | Vitest + Testing Library : 40 tests | `pnpm test` (frontend) |
| 9 | Trois noms dans l’application (BÂTLIA, BATILIA, CRM Bâtiment) | — | **BÂTLIA** partout où l’utilisateur le voit : emails, PDF, messages QR, mobile (nom de l’app, menu, connexion, autorisations) | — |
| 11 | Un compte FOURNISSEUR ou SOUS_TRAITANT pouvait exister sans sa fiche (création, changement de rôle) : portail vide | Moyenne | Fiche obligatoire à la création et quand un compte reçoit ce rôle (compte + lien ensemble, ou rien) ; un compte lié garde son rôle ; liste d’alerte des comptes sans fiche sur la page Utilisateurs | e2e `comptes-portail` + web `UsersPage.test` |
| 10 | Pas de mise en service propre pour un vrai client | — | `pnpm db:seed:prod` : entreprise + 1 admin + base de connaissances IA, depuis `.env`, base vide uniquement | unitaire `production.spec` |

Les formats de QR `BATIFLOW:DEV:` et `BATIFLOW:PV:` ne changent pas (devis et PV déjà imprimés).

## Nouveau : tests d’attaque (`test/securite.e2e-spec.ts`)

- **Isolation entre entreprises** : l’admin d’une entreprise B essaie de lire, modifier, supprimer ou réutiliser les fiches de l’entreprise A (clients, chantiers, devis, fournisseurs, sous-traitants, commandes) avec les vrais identifiants → refus, rien ne fuit, rien ne change.
- **Jetons** : absent, signé avec une autre clé, « alg: none », expiré, déchet, rôle bricolé, compte désactivé.
- **Champs interdits** : `companyId`, `id`, `createdAt`, changer son propre rôle ou son entreprise.
- **Injection** : 8 motifs SQL / NoSQL / gabarit dans les recherches, HTML et script dans un nom.
- **Requêtes mal formées** : JSON cassé, identifiants absurdes, mauvais types, corps de 6 Mo, mauvaise date.
- **Fichiers** : exécutable renommé `.jpg`, nom de fichier `../../etc/passwd.jpg`.
- **Liens publics** : jetons inventés ou piégés sur les 4 liens publics, réponse à une enquête et acceptation de devis avec un faux jeton.

## Risques acceptés (à connaître)

- **Web, `zod` 3** : faille de consommation mémoire signalée sur la version 3. Elle ne concerne que la validation dans le navigateur de l’utilisateur (ses propres saisies) : pas de risque pour le serveur. Passer à zod 4 demande de revoir les formulaires : à planifier plus tard.
- **Factures : jeton de lien public stocké en clair** (les autres liens sont hachés). Jeton long et aléatoire, lecture seule : risque faible. À aligner sur les autres liens lors d’une prochaine évolution.
- **Limites d’essais non testées en e2e** : elles sont désactivées en mode test (pour ne pas bloquer les tests). Elles sont déclarées sur la connexion, les codes et les liens publics.

## Structure du dépôt : fichiers inutiles

Aucun n’est utilisé par le code (vérifié). À supprimer si vous le souhaitez (commandes dans le LISEZMOI) :

- `ENDPOINTS-API-BATIFLOW.txt`, `prix-de-marche.csv` (racine)
- `backend/facture.pdf` (facture de test avec un faux client)
- `backend/prestations_compositions_full.csv`
- `backend/docs/test_export.csv`, `backend/docs/prestations_compositions_.csv` (doublon)
- `backend/package-lock.json` (le projet utilise pnpm)

## Messages d’erreur

Liste complète générée depuis le code : `backend/docs/MESSAGES-ERREUR.md` (460 messages métier + messages communs). Tous en français ; aucun message anglais ni vide n’a été trouvé dans le code.
