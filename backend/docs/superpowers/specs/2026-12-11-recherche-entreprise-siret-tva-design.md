# Recherche d'entreprise par SIRET ou TVA — conception

Statut : validée par Gara.

## Pourquoi
- Remplir plus vite une fiche **client professionnel** à partir du SIRET ou du numéro de TVA.
- Ne jamais créer deux fois le même établissement.
- Aujourd'hui : le mobile cherche seulement avec un SIRET complet (client existant, sinon annuaire
  officiel) ; le web n'a rien ; le serveur ne contrôle les doublons que sur le téléphone et l'email.

## Approches
- **Retenue — 1. Le serveur cherche** : une adresse du backend interroge l'annuaire officiel
  (recherche-entreprises.api.gouv.fr) et les clients de l'entreprise ; web et mobile l'appellent.
  Mêmes résultats partout, doublons contrôlés aussi par le serveur.
- Écartée — 2. Chaque application interroge l'annuaire : logique écrite deux fois, navigateur
  peut-être bloqué par l'annuaire, doublons contrôlés seulement à l'écran.

## Serveur
- `GET /clients/recherche-entreprise?q=` — mêmes rôles que `POST /clients`.
  - `q` : SIREN (9 chiffres), SIRET (14 chiffres) ou TVA française (FR + 2 chiffres + SIREN),
    espaces / points / tirets ignorés. Autre chose → 400.
  - Réponse :
    - `clients[]` : clients de l'entreprise avec ce SIRET (`correspondance: "ETABLISSEMENT"`) ou le
      même SIREN / la même TVA (`correspondance: "ENTREPRISE"`) ; id, nom, siret, tvaIntracom,
      adresseClient, source.
    - `etablissements[]` : raison sociale, SIRET, adresse, TVA calculée, `actif`, `siege` ; siège
      en premier.
    - `annuaire: "OK" | "INDISPONIBLE"` : l'annuaire ne répond pas en 5 s → clients seuls.
- Création (`POST /clients?verifierDoublons=true`) : un **même SIRET** donne le même 409
  `CLIENT_EXISTANT` que le téléphone ou l'email (« ouvrir la fiche ou créer quand même ») ;
  une même TVA ne bloque pas (autre établissement possible).

## Web et mobile (même comportement)
- Liste sous les champs SIRET et TVA, dès 9 chiffres (SIRET) ou une TVA complète ; recherche
  0,5 s après la dernière touche.
- En haut : « Déjà client » + « Ouvrir la fiche ». Même établissement → enregistrement bloqué
  (comme le mobile aujourd'hui) ; même entreprise → simple information.
- Clic sur un établissement : remplit raison sociale, adresse, SIRET, TVA. Champs déjà tapés
  gardés, sauf « Remplacer ». L'origine n'est pas touchée.
- Établissements fermés : en gris, « fermé ». Sans résultat : « Aucune entreprise trouvée,
  remplissez à la main ».

## Hors sujet
- Recherche par nom ; entreprises étrangères ; modification en masse de clients existants.

## Laissé à celui qui code
- L'annuaire renvoie un nombre limité d'établissements pour un SIREN : afficher ceux renvoyés,
  plus le siège.
- L'annuaire n'est pas joignable depuis l'environnement de développement de Claude : tests avec
  réponses simulées ; vrai test sur le PC de Gara.

## Tests
- Serveur : unitaires (lecture de `q`, lecture de l'annuaire, délai) et e2e (rôles, clients
  trouvés, 409 sur même SIRET, annuaire indisponible).
- Mobile : tests de la logique. Web : build et lint.
