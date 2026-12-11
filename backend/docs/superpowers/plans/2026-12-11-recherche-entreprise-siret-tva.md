# Recherche d'entreprise par SIRET ou TVA — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dans le formulaire client professionnel (web et mobile), le SIRET ou la TVA montre les clients qui existent déjà et les établissements de l'annuaire officiel ; un clic remplit la fiche.

**Architecture:** une adresse du backend (`GET /clients/recherche-entreprise`) lit le numéro, cherche les clients de l'entreprise et interroge l'annuaire officiel (5 s max) ; le web (React Query) et le mobile (hook) l'appellent et affichent la même liste. Le contrôle de doublons du serveur ajoute le SIRET.

**Tech Stack:** NestJS 11 + Prisma 7 (backend), React + react-hook-form + React Query (web), Expo / React Native (mobile), Jest (backend), `node --test` (mobile).

**Spec:** `backend/docs/superpowers/specs/2026-12-11-recherche-entreprise-siret-tva-design.md`

Dépôts : CRM `/home/claude/3lm-solutions/integ-sav` (branche `integration-sav`) ; mobile `/home/claude/gara12rayen/crm-batiment-mobile` (branche `sav-complet`).

## Global Constraints
- Annuaire : `https://recherche-entreprises.api.gouv.fr/search?q=<numéro>&page=1&per_page=1`, délai 5 s (`AbortSignal.timeout(5000)`), en échec → `annuaire: "INDISPONIBLE"` et `etablissements: []`, jamais d'erreur 500.
- Numéros acceptés : SIREN 9 chiffres, SIRET 14 chiffres, TVA `FR` + 2 chiffres de clé + SIREN avec la clé exacte `(12 + 3 × (SIREN mod 97)) mod 97` ; espaces, points et tirets ignorés ; autre chose → 400 `NUMERO_INVALIDE`.
- Rôles de l'adresse : ceux de `POST /clients` (`BUREAU` + `SAV_EQUIPE`).
- Même SIRET = doublon (409 `CLIENT_EXISTANT`, correspondance `SIRET`) ; même TVA ou même SIREN avec un autre SIRET = information seulement.
- Clic sur un établissement : SIRET et TVA toujours mis ; raison sociale et adresse seulement si vides, sauf « Remplacer » ; l'origine (`source`) jamais touchée.
- Liste dès 9 chiffres (SIRET) ou une TVA complète ; requête 500 ms après la dernière frappe.
- Ne pas changer les migrations ; pas de nouvelle dépendance ; textes de l'interface en français simple.

## Review Focus
- SIRET enregistré avec des espaces (`732 829 320 00074`) : doit être trouvé comme le même établissement.
- Modification d'un client : sa propre fiche ne doit pas apparaître comme « Déjà client » (`excludeId`).
- TVA tapée en minuscules ou avec espaces (`fr 44 732 829 320`) : même résultat que la forme propre.
- Établissement fermé : affiché « fermé », choisissable, jamais en tête quand un établissement ouvert existe.
- Annuaire lent : la liste des clients s'affiche quand même au bout de 5 s.

---

### Task 1: Lecture du numéro et de l'annuaire (backend, fonctions pures)

**Files:**
- Create: `backend/src/modules/referentiel/clients/recherche-entreprise.ts`
- Test: `backend/src/modules/referentiel/clients/recherche-entreprise.spec.ts`

**Interfaces:**
- Produces:
  - `type NumeroEntreprise = { siren: string; siret: string | null; tva: string }`
  - `lireNumero(texte: string): NumeroEntreprise | null`
  - `tvaDepuisSiren(siren: string): string`
  - `type EtablissementTrouve = { raisonSociale: string; siret: string; adresse: string | null; tvaIntracom: string; actif: boolean; siege: boolean }`
  - `lireAnnuaire(json: unknown, n: NumeroEntreprise): EtablissementTrouve[]`

- [ ] **Step 1: tests**
```ts
expect(tvaDepuisSiren('732829320')).toBe('FR44732829320');
expect(lireNumero('732 829 320')).toEqual({ siren: '732829320', siret: null, tva: 'FR44732829320' });
expect(lireNumero('732.829.320-00074')).toEqual({ siren: '732829320', siret: '73282932000074', tva: 'FR44732829320' });
expect(lireNumero('fr 44 732 829 320')).toEqual({ siren: '732829320', siret: null, tva: 'FR44732829320' });
expect(lireNumero('FR00732829320')).toBeNull();   // mauvaise clé
expect(lireNumero('DE123456789')).toBeNull();
expect(lireNumero('12345')).toBeNull();
```
`lireAnnuaire` avec une réponse simulée `{ results: [{ siren, nom_complet, etat_administratif: 'A', siege: { siret: S1, adresse, etat_administratif: 'A' }, matching_etablissements: [{ siret: S2, etat_administratif: 'F' }, { siret: S1 }] }] }` :
- SIRET tapé = S2 → `[S2, S1]` (l'établissement tapé d'abord, puis le siège), S2 `actif: false`, S1 `siege: true`, pas de doublon de S1 ;
- SIREN seul → siège d'abord, puis les autres ; établissements fermés après les ouverts ;
- entreprise fermée (`etat_administratif: 'C'`) → tous `actif: false` ;
- `results` vide, autre SIREN ou JSON invalide → `[]` ;
- `raisonSociale` = `nom_complet`, sinon `nom_raison_sociale`.

- [ ] **Step 2:** `pnpm jest src/modules/referentiel/clients/recherche-entreprise.spec.ts` → FAIL (module absent).
- [ ] **Step 3:** écrire les 3 fonctions. Ordre : SIRET tapé, siège, établissements ouverts, fermés.
- [ ] **Step 4:** même commande → PASS.
- [ ] **Step 5:** commit `feat(clients): lecture d'un SIRET / TVA et de l'annuaire officiel`.

### Task 2: Adresse `GET /clients/recherche-entreprise` + doublon par SIRET (backend)

**Files:**
- Modify: `backend/src/modules/referentiel/clients/clients.controller.ts` (route avant `:id`)
- Modify: `backend/src/modules/referentiel/clients/clients.service.ts` (`rechercherEntreprise`, `chercherDoublons`, `assertPasDeDoublon`)
- Modify: `backend/src/modules/referentiel/clients/dto/clients.dto.ts` (`RechercheEntrepriseQueryDto`, `DoublonsClientQueryDto.siret`)
- Modify: `backend/src/modules/referentiel/clients/doublons.ts` (`Correspondance` + `'SIRET'`, `cleSiret`)
- Test: `backend/test/recherche-entreprise.e2e-spec.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: `GET /api/v1/clients/recherche-entreprise?q=&excludeId=` →
  `{ numero: NumeroEntreprise; annuaire: 'OK' | 'INDISPONIBLE'; clients: { id: number; nom: string; prenom: string | null; siret: string | null; tvaIntracom: string | null; adresseClient: string | null; source: LeadSource; correspondance: 'ETABLISSEMENT' | 'ENTREPRISE' }[]; etablissements: EtablissementTrouve[] }`.
  Doublons : `chercherDoublons(companyId, { telephone?, email?, siret?, excludeId? })` ; correspondance `'SIRET'`.

- [ ] **Step 1: e2e** (fetch de l'annuaire simulé avec `jest.spyOn(globalThis, 'fetch')` seulement pour l'URL de l'annuaire) :
  - `q=abc` → 400 `NUMERO_INVALIDE` ;
  - client créé avec `siret: '732 829 320 00074'`, `tvaIntracom: 'FR44732829320'` : `q=73282932000074` → ce client avec `ETABLISSEMENT` ; `q=73282932000082` → `ENTREPRISE` ; `q=FR44732829320` → `ENTREPRISE` ; `&excludeId=<son id>` → absent ;
  - annuaire simulé → `etablissements` non vide, `annuaire: 'OK'` ; fetch qui échoue → `annuaire: 'INDISPONIBLE'`, `etablissements: []`, clients toujours là, statut 200 ;
  - `agent.sav` 200, `fournisseur` 403 ;
  - `POST /clients?verifierDoublons=true` même SIRET (autre téléphone et email) → 409 `CLIENT_EXISTANT`, `details.doublons[0].correspondances` contient `SIRET` ; même TVA avec un autre SIRET → 201 ;
  - nettoyer les clients créés (préfixe unique).
- [ ] **Step 2:** `pnpm test:e2e -- test/recherche-entreprise.e2e-spec.ts` (base de test) → FAIL (404).
- [ ] **Step 3:** service : clients par SQL paramétré (`regexp_replace(coalesce(siret,''),'\D','','g')` qui commence par le SIREN, ou TVA normalisée `upper(regexp_replace(coalesce("tvaIntracom",''),'[\s.-]','','g'))` égale), 10 au plus, `companyId` obligatoire ; annuaire par `fetch` (5 s) puis `lireAnnuaire`. Message 409 : « Un client avec ce téléphone, cet email ou ce SIRET existe déjà. Ouvrez sa fiche, ou créez quand même. »
- [ ] **Step 4:** e2e → PASS ; `pnpm test` (unitaires) et `pnpm typecheck` → OK.
- [ ] **Step 5:** commit `feat(clients): recherche d'entreprise par SIRET ou TVA et doublon par SIRET`.

### Task 3: Web — liste sous le SIRET / la TVA

**Files:**
- Modify: `frontend/src/features/clients/api.ts` (`useRechercheEntreprise`, types)
- Create: `frontend/src/features/clients/recherche-entreprise.ts` (`numeroCherchable`, `remplissage`)
- Create: `frontend/src/features/clients/RechercheEntrepriseListe.tsx`
- Modify: `frontend/src/features/clients/ClientFormModal.tsx`

**Interfaces:**
- Consumes: réponse de Task 2.
- Produces: `numeroCherchable(texte: string): boolean` ; `remplissage(actuels: { nom: string; adresseClient: string }, e: EtablissementTrouve, remplacer: boolean): { nom?: string; adresseClient?: string; siret: string; tvaIntracom: string }` ; `useRechercheEntreprise(q: string, excludeId?: number)`.

- [ ] **Step 1:** dans le formulaire pro : valeur cherchée = dernier champ modifié entre SIRET et TVA, retardée de 500 ms, requête seulement si `numeroCherchable`.
- [ ] **Step 2:** liste : « Déjà client » (nom + « Ouvrir la fiche » → `/clients/:id`, ferme la fenêtre) ; établissements (raison sociale, SIRET, adresse, « fermé » en gris) cliquables → `form.setValue` selon `remplissage` ; « Remplacer » si nom ou adresse diffèrent ; « Annuaire indisponible » ; « Aucune entreprise trouvée, remplissez à la main ».
- [ ] **Step 3:** enregistrement refusé si un client `ETABLISSEMENT` est affiché (message sous le SIRET) ; création avec `?verifierDoublons=true` et 409 affiché comme le message de doublon.
- [ ] **Step 4:** `pnpm lint` (0 problème) et `pnpm build` → OK ; essai dans le navigateur avec l'annuaire simulé côté API.
- [ ] **Step 5:** commit `feat(web): recherche d'entreprise dans la fiche client professionnel`.

### Task 4: Mobile — même liste, via l'API

**Files:**
- Modify: `src/features/clients/models/Entreprise.ts` (`numeroCherchable`, `remplissage`, types de la réponse ; garder `tvaDepuisSiren`)
- Test: `src/features/clients/models/Entreprise.test.ts`
- Modify: `src/features/clients/services/clients.service.ts` (`rechercherEntreprise(q, excludeId?)` ; retirer `chercherClientParSiret`)
- Delete: `src/features/clients/services/entreprises.service.ts`
- Modify: `src/features/clients/viewmodels/useRechercheSiret.ts` → `useRechercheEntreprise(siret, tva, actuels, remplir, { excludeId })`
- Modify: `src/features/clients/components/AideSiret.tsx` (liste cliquable)
- Modify: `app/clients/create.tsx`

**Interfaces:**
- Consumes: réponse de Task 2 ; mêmes signatures `numeroCherchable` / `remplissage` que Task 3 (champs mobile : `nom`, `adresse`, `siret`, `tva`).
- Produces: le hook renvoie `{ etat, message, clients, etablissements, existant, choisir(e), remplacer(), reessayer() }` ; `existant` = client `ETABLISSEMENT` (bloque l'enregistrement comme aujourd'hui).

- [ ] **Step 1: tests** `numeroCherchable` (`'73282932'` false, `'732 829 320'` true, `'FR44732829320'` true, `'FR4473282932'` false) et `remplissage` (champs vides remplis, tapés gardés, `remplacer` écrase, SIRET et TVA toujours mis).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** code ; la liste s'affiche sous le champ modifié en dernier.
- [ ] **Step 4:** `npm test` → PASS ; `npx tsc --noEmit` → aucune erreur.
- [ ] **Step 5:** commit `feat(clients): recherche d'entreprise par SIRET ou TVA via l'API`.

### Task 5: Vérifier et livrer
- [ ] Backend : `pnpm test`, `pnpm typecheck`, `pnpm build`, e2e complets (base de test).
- [ ] Web : `pnpm lint`, `pnpm build`. Mobile : `npm test`, `npx tsc --noEmit`.
- [ ] Mettre à jour `BATILIA-actions-de-l-application.txt` (nouvelle action, partie Clients).
- [ ] Zips (changements + complet) et LISEZMOI ; rappeler les essais réels de l'annuaire sur le PC de Gara.
