# BÂTLIA — Ajouter un client (une base et un déploiement par client)

Chaque client a **sa base PostgreSQL, son stockage Supabase, sa branche Git et ses deux projets
Vercel** (API + web). Les données ne peuvent pas se mélanger : l'API d'un client n'a accès qu'à sa base.
Aucune modification du code n'est nécessaire.

Exemple utilisé ci-dessous : **client2** (remplacer par le nom du client).

---

## 1. Ce qu'il faut créer

| Élément | Nom conseillé |
|---|---|
| Branche Git | `client2` |
| Base PostgreSQL (avec sauvegardes automatiques), chez le même hébergeur que client1 | `batlia-client2` |
| Projet Supabase (stockage des fichiers) | `batlia-client2`, bucket privé `crm-fichiers` |
| Compte Gmail d'envoi | ex. `batlia.client2@gmail.com` + mot de passe d'application |
| Clé Groq (IA) | clé dédiée à client2 |
| Projet Vercel API | `batlia-api-client2` (Root Directory `backend`, branche `client2`) |
| Projet Vercel web | `batlia-client2` (Root Directory `frontend`, branche `client2`) |

---

## 2. Étapes

### 2.1 Branche Git
```bash
git checkout gara            # branche de développement, à jour et testée
git pull
git checkout -b client2
git push -u origin client2
```

### 2.2 Base de données
- Créer la base chez l'hébergeur de client1, sauvegardes automatiques activées.
- Noter les deux URL :
  - **URL avec pool** (souvent port 6543, `?pgbouncer=true`) → variable Vercel `DATABASE_URL` ;
  - **URL directe** (port 5432) → migrations et seed depuis le PC.

### 2.3 Stockage (Supabase)
- Nouveau projet Supabase → Storage → bucket **privé** `crm-fichiers`.
- Project Settings → API : noter `Project URL` et la clé `service_role` (secrète).

### 2.4 Email et IMAP (Gmail)
- Nouveau compte Gmail pour client2, validation en deux étapes activée.
- Compte Google → Sécurité → Mots de passe des applications : en créer un (16 lettres), idéalement
  un pour l'envoi (SMTP) et un pour la lecture (IMAP).
- Gmail → Paramètres → Transfert et POP/IMAP → activer IMAP.

### 2.5 Clé Groq
- console.groq.com → API Keys → nouvelle clé pour client2 (`gsk_...`).

### 2.6 Nouveaux secrets
Générer deux clés (une par commande) :
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
- une pour `JWT_SECRET` ;
- une pour `CRON_SECRET`.

> `JWT_SECRET` doit être **différent** de celui de client1 : les deux bases ont un administrateur
> n° 1, et avec la même clé un jeton de client1 serait accepté par l'API de client2.

### 2.7 Projet Vercel API (`batlia-api-client2`)
- Add New → Project → `3lm-Solutions/CRM-Batiment` → Root Directory `backend`.
- Settings → Git → Production Branch : `client2`.
- Variables : voir section 3.1, puis déployer. Noter l'adresse (ex. `https://batlia-api-client2.vercel.app`).

### 2.8 Projet Vercel web (`batlia-client2`)
- Add New → Project → même dépôt → Root Directory `frontend`.
- Settings → Git → Production Branch : `client2`.
- Variables : voir section 3.2, puis déployer. Noter l'adresse (ex. `https://batlia-client2.vercel.app`).
- Revenir sur le projet API : vérifier que `APP_URL` et `CORS_ORIGINS` contiennent cette adresse,
  puis redéployer l'API.

### 2.9 Base : migrations et seed (depuis le PC, dans `backend`)
```powershell
$env:DATABASE_URL = "URL DIRECTE de la base client2"
$env:SEED_ENTREPRISE_NOM = "Nom du client 2"
$env:SEED_ENTREPRISE_SIRET = "SIRET réel (14 chiffres)"
$env:SEED_ENTREPRISE_EMAIL = "contact du client 2"
$env:SEED_ADMIN_EMAIL = "adresse lisible de l'administrateur"
$env:SEED_ADMIN_PASSWORD = "mot de passe temporaire"
pnpm install
pnpm db:deploy
pnpm db:seed:prod
```
- `db:deploy`, pas `migrate reset` : la base est neuve.
- Fermer le terminal ensuite (les valeurs disparaissent).
- Ajouter la ligne de client2 dans `backend/clients.local.txt` (section 5).

### 2.10 Vérifications (≈ 15 min)
- [ ] Connexion admin sur `https://batlia-client2.vercel.app`, changement du mot de passe.
- [ ] Paramètres : logo, IBAN, adresse, téléphone, mentions légales.
- [ ] Aucune donnée de client1 visible.
- [ ] Photo envoyée → présente dans le bucket Supabase de client2, toujours là le lendemain.
- [ ] « Mot de passe oublié » → le code arrive, expéditeur = Gmail de client2.
- [ ] Devis créé et envoyé → lien client ouvert, PDF avec le logo de client2.
- [ ] Assistant IA : une question obtient une réponse (clé Groq de client2).
- [ ] Lendemain : projet API client2 → Logs → tâche quotidienne passée à 5 h UTC.
- [ ] client1 inchangé (connexion, données).

---

## 3. Variables

### 3.1 Projet API (`batlia-api-client2`)

| Variable | Valeur pour client2 |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URL **avec pool** de la base client2 |
| `DB_POOL_MAX` | vide (ou la valeur de client1) |
| `JWT_SECRET` | **nouvelle** clé (2.6) |
| `JWT_EXPIRES_IN` | `1d` |
| `APP_URL` | `https://batlia-client2.vercel.app` |
| `CORS_ORIGINS` | `https://batlia-client2.vercel.app` |
| `BODY_LIMIT` | `5mb` |
| `CRON_SECRET` | **nouvelle** clé (2.6) |
| `MAIL_HOST` | `smtp.gmail.com` |
| `MAIL_PORT` | `465` |
| `MAIL_SECURE` | `true` |
| `MAIL_USER` | Gmail de client2 |
| `MAIL_PASS` | mot de passe d'application (envoi) |
| `MAIL_FROM` | `"BÂTLIA <Gmail de client2>"` |
| `SUPABASE_URL` | Project URL du Supabase de client2 |
| `SUPABASE_SERVICE_ROLE_KEY` | clé `service_role` du Supabase de client2 |
| `SUPABASE_BUCKET` | `crm-fichiers` |
| `UPLOAD_MAX_MB` | `10` |
| `OPENAI_API_KEY` | clé Groq de client2 |
| `OPENAI_MODEL` | `openai/gpt-oss-20b` |
| `OPENAI_BASE_URL` | `https://api.groq.com/openai/v1` |
| `OPENAI_TIMEOUT_MS` | `30000` |
| `OPENAI_VISION_MODEL` | même modèle que client1 (vérifier la liste Groq) |
| `OPENAI_VISION_API_KEY`, `OPENAI_VISION_BASE_URL`, `OPENAI_TRANSCRIPTION_MODEL` | vides (reprennent la clé et l'adresse Groq) |
| `IMAP_HOST` | `imap.gmail.com` |
| `IMAP_PORT` | `993` |
| `IMAP_SECURE` | `true` |
| `IMAP_USER` | Gmail de client2 |
| `IMAP_PASS` | mot de passe d'application (lecture) |
| `IMAP_FOLDER` | `INBOX` |
| `IMAP_POLL_MINUTES` | `5` |
| `IMAP_SUBJECTS` | `devis,demande` |
| `IMAP_COMPANY_ID` | vide (une seule entreprise dans la base) |
| `WHATSAPP_TOKEN` | jeton WhatsApp Business de client2 |
| `WHATSAPP_PHONE_NUMBER_ID` | identifiant du numéro WhatsApp de client2 |
| `WHATSAPP_API_VERSION` | `v21.0` |
| `PUSH_ACTIF` | `false` (pas d'application mobile) |
| `EXPO_ACCESS_TOKEN` | vide |
| `DEMO_MODE` | `false` |

> Les variables `SEED_*` ne vont **pas** sur Vercel : elles servent seulement au seed depuis le PC.

### 3.2 Projet web (`batlia-client2`)

| Variable | Valeur |
|---|---|
| `VITE_API_URL` | `https://batlia-api-client2.vercel.app/api/v1` |
| `VITE_CHATBOT_COMPANY_ID` | `1` |

Les variables `VITE_*` sont figées au build : après une modification, **redéployer** le projet web.

---

## 4. Valeurs qui doivent être différentes de client1

| Variable | Pourquoi |
|---|---|
| `DATABASE_URL` | une base par client |
| `JWT_SECRET` | sinon un jeton de client1 serait accepté par l'API de client2 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | sinon les fichiers des deux clients se chevauchent (même entreprise n° 1) |
| `IMAP_USER`, `IMAP_PASS` | deux API ne doivent jamais lire la même boîte (prospects en double) |
| `APP_URL`, `CORS_ORIGINS` | liens des emails et sécurité du navigateur propres à chaque site |
| `CRON_SECRET`, `OPENAI_API_KEY`, `MAIL_*`, `WHATSAPP_*` | séparés par choix (suivi et coupure indépendants) |

---

## 5. Mises à jour

Chaque client a sa branche : on met à jour un client à la fois, quand on le décide.

### 5.1 Code
```bash
# gara = développement, testé (typecheck, lint, test, test:e2e, web)
git checkout client2
git pull
git merge gara
git push            # Vercel redéploie les deux projets de client2
```
Même chose pour `client1` quand on veut le mettre à jour.

### 5.2 Base (si la mise à jour contient une nouvelle migration)
Liste des bases : `backend/clients.local.txt` (**jamais dans Git**, il contient les mots de passe).
Modèle : `backend/clients.example.txt`.
```text
client1  postgresql://...URL DIRECTE client1...
client2  postgresql://...URL DIRECTE client2...
```
Commandes (dans `backend`) :
```bash
pnpm db:deploy:clients -- --essai              # montre ce qui serait fait
pnpm db:deploy:clients -- --statut             # état des migrations de chaque base
pnpm db:deploy:clients -- --client=client2     # migre seulement client2
pnpm db:deploy:clients                         # migre tous les clients, un par un
```
- Le script s'arrête au premier échec (ajouter `--continuer` pour tenter les suivants).
- Les mots de passe ne sont jamais affichés.
- Toujours : sauvegarde de la base avant une migration.

---

## 6. Limites

- Chaque client ajoute une base et deux projets Vercel (coût) ; usage commercial = offre Vercel Pro.
- Sur Vercel, l'IMAP n'est pas relevé automatiquement (rien ne tourne en continu) : même
  comportement que pour client1.
- Au-delà d'environ 5 clients, prévoir plus de temps pour les mises à jour (une branche et une base par client).
