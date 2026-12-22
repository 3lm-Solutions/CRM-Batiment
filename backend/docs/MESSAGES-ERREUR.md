# Messages d’erreur de BÂTLIA

Liste de tous les messages que l’API peut renvoyer, générée à partir du code (22/12).
Chaque message est en français, dit ce qui bloque et, quand c’est utile, quoi faire.

## Comment un message arrive à l’utilisateur

- **API** : toute erreur suit le même format `{ statusCode, message, code, requestId }`.
- **Erreur inconnue (500)** : jamais de détail technique ; le web ajoute « (référence : xxxxxxxx) » pour le support, qui retrouve l’erreur dans les logs Vercel avec ce numéro.
- **Web** : message du serveur s’il existe, sinon le message par statut ci-dessous. Formulaires : erreur sous le champ.
- **Mobile** : message du serveur pour les règles (400 à 422), message fixe pour 413, 429, 5xx et réseau.

## Messages communs (toute l’application)

| Situation | Statut | Message |
|---|---|---|
| Pas connecté / jeton invalide | 401 | Authentification requise. |
| Session expirée (web) | 401 | Votre session a expiré. Reconnectez-vous. |
| Rôle non autorisé | 403 | Vous n’avez pas les droits pour cette action. |
| Élément introuvable (ou d’une autre entreprise) | 404 | Ressource introuvable. |
| Champ inconnu envoyé | 400 | Le champ « … » n’est pas attendu. |
| Paramètre d’adresse invalide | 400 | Identifiant ou paramètre invalide dans l’adresse. |
| JSON illisible | 400 | Données envoyées illisibles (format JSON invalide). |
| Valeur refusée par la base (date, nombre…) | 400 | Une valeur envoyée n’a pas le bon format (date, nombre…). Vérifiez le formulaire. |
| Doublon (email, SIRET, référence…) | 409 | Cet email est déjà utilisé. / Ce SIRET est déjà utilisé. / … |
| Élément utilisé ailleurs | 409 | Opération impossible : cet élément est utilisé ailleurs. Désactivez-le plutôt que de le supprimer. |
| Envoi trop lourd | 413 | Fichier ou données trop volumineux. |
| Trop de demandes | 429 | Trop de demandes en peu de temps. Patientez une minute puis réessayez. |
| Base pas à jour (production) | 503 | Service momentanément indisponible (mise à jour en cours). Réessayez dans quelques minutes. |
| Erreur inattendue | 500 | Une erreur inattendue s’est produite. Réessayez ; si cela continue, contactez le support. |
| Serveur injoignable (web) | — | Serveur injoignable. Vérifiez votre connexion internet puis réessayez. |
| Pas de réseau (mobile) | — | Pas de connexion avec le serveur. Vérifiez le Wi-Fi ou les données mobiles, puis réessayez. |
| Délai dépassé | — | Le serveur met trop de temps à répondre. Réessayez. |

## Messages métier, par module

460 messages. « … » = valeur insérée (nom, date, nombre).

### assistant

| Statut | Code | Message |
|---|---|---|
| 404 |  | Conversation introuvable |
| 404 |  | Document #… introuvable |
| 404 |  | Entreprise introuvable |
| 404 |  | Prospect #… introuvable |
| 410 | `CONVERSATION_EXPIREE` | Cette conversation est terminée. Commencez-en une nouvelle. |
| 422 | `CLIENT_INTROUVABLE` | Client #… introuvable. |
| 422 | `CONTACT_REQUIS` | Indiquez un email ou un numéro de téléphone. |
| 422 | `EMAIL_INVALIDE` | Email invalide. |
| 422 | `IMAP_ENTREPRISE` | Plusieurs entreprises en base : indiquez IMAP_COMPANY_ID dans le .env du backend. |
| 422 | `IMAP_NON_CONFIGURE` | Aucune boîte mail configurée (IMAP_HOST, IMAP_USER, IMAP_PASS dans le .env du backend). |
| 422 | `PROSPECT_DEJA_TRAITE` | Ce prospect vient d’être modifié. Rechargez. |
| 422 | `PROSPECT_DEJA_TRAITE` | Ce prospect vient d’être traité. |
| 422 | `PROSPECT_INCOMPLET` | Complétez le nom, un moyen de contact et la description avant de qualifier. |
| 422 | `PROSPECT_NON_REJETE` | Seul un prospect rejeté peut être rouvert. |
| 422 | `PROSPECT_QUALIFIE` | Prospect déjà transformé : modifiez la demande de devis. |
| 422 | `RAISON_SOCIALE_REQUISE` | Indiquez la raison sociale de l’entreprise. |
| 422 | `RELEVE_EN_COURS` | Un relevé est déjà en cours, réessayez dans un instant. |
| 422 | `TELEPHONE_INVALIDE` | Numéro de téléphone invalide. |

### auth

| Statut | Code | Message |
|---|---|---|
| 400 | `CODE_INVALIDE` | Code de vérification invalide ou expiré. |
| 403 |  | Votre compte a été désactivé. Contactez l'administrateur. |
| 422 | `MOT_DE_PASSE_ACTUEL_INCORRECT` | Le mot de passe actuel est incorrect. |
| 422 | `MOT_DE_PASSE_IDENTIQUE` | Le nouveau mot de passe doit être différent de l'actuel. |

### catalogue

| Statut | Code | Message |
|---|---|---|
| 404 |  | Catégorie #… introuvable |
| 404 |  | Choix #… introuvable |
| 404 |  | Matériau #… introuvable |
| 404 |  | Option #… introuvable |
| 404 |  | Prestation #… introuvable |
| 404 |  | Service de main d'œuvre #… introuvable |
| 404 |  | Sous-catégorie #… introuvable |
| 422 | `CATEGORIE_INTROUVABLE` | Catégorie #… introuvable. |
| 422 | `CHOIX_INVALIDE` | Le choix #… n'appartient pas à cette prestation. |
| 422 | `CHOIX_MULTIPLES` | Un seul choix par option. |
| 422 | `COMPOSANT_INTROUVABLE` | Un ou plusieurs matériaux / services sont introuvables ou inactifs. |
| 422 | `COMPOSITIONS_MULTIPLES` | Plusieurs choix définissent leur propre composition (…) : un seul est autorisé. |
| 422 | `COMPOSITION_INVALIDE` | Composition #… sans matériau ni service. |
| 422 | `COMPOSITION_INVALIDE` | Ligne … : indiquez soit un matériau, soit un service de main d'œuvre (un seul des deux). |
| 422 | `FOURCHETTE_PRIX_INVALIDE` | Le prix minimum ne peut pas dépasser le prix maximum. |
| 422 | `FOURNISSEUR_INTROUVABLE` | Fournisseur #… introuvable. |
| 422 | `PRESTATION_INACTIVE` | La prestation « … » est désactivée. |
| 422 | `QUANTITE_INVALIDE` | La quantité doit être supérieure à 0. |
| 422 | `SOUS_CATEGORIE_INVALIDE` | La sous-catégorie est introuvable ou n’appartient pas à la catégorie choisie. |

### chantiers

| Statut | Code | Message |
|---|---|---|
| 403 |  | Ce chantier ne vous est pas affecté — demandez à l’administrateur de vous l’attribuer. |
| 404 |  | Chantier #… introuvable |
| 404 |  | Document #… introuvable |
| 404 |  | Point #… introuvable |
| 404 |  | Tâche #… introuvable |
| 422 | `AFFECTATION_INTERDITE` | Un chef de chantier ne peut affecter que des sous-traitants ou lui-même. |
| 422 | `AFFECTATION_INVALIDE` | Un ou plusieurs intervenants sont invalides. |
| 422 | `CHANTIER_AVEC_CONTRATS` | Ce chantier a des contrats de sous-traitance : supprimez-les ou annulez le chantier. |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé. |
| 422 | `CHANTIER_LIE_A_UN_DEVIS` | Ce chantier provient d’un devis : annulez-le au lieu de le supprimer. |
| 422 | `CHANTIER_MODIFIE` | Le chantier vient de changer de statut. Rechargez. |
| 422 | `CHECKLIST_PLEINE` | … points au maximum par tâche. |
| 422 | `CHEF_INVALIDE` | Le chef de chantier doit être un compte CHEF_CHANTIER actif. |
| 422 | `CHEF_NON_MODIFIABLE` | Seul le bureau peut changer le chef de chantier. |
| 422 | `CLIENT_INTROUVABLE` | Client #… introuvable. |
| 422 | `COMPTE_INVALIDE` | Seuls des comptes sous-traitants actifs peuvent être autorisés. |
| 422 | `CSV_TROP_LONG` | … lignes au maximum. |
| 422 | `CSV_VIDE` | Le fichier ne contient aucune ligne (en-tête + données attendus). |
| 422 | `DATES_INVALIDES` | La date de fin ne peut pas précéder la date de début. |
| 422 | `DATES_INVALIDES` | La fin précède le début. |
| 422 | `DOCUMENT_SOURCE` | Indiquez soit un lien, soit un fichier déposé. |
| 422 | `FICHIER_AUTRE_CHANTIER` | Ce fichier appartient à un autre chantier. |
| 422 | `MODE_NON_MODIFIABLE` | Seul le bureau peut changer le mode d’installation du chantier. |
| 422 | `PERIODE_TROP_LONGUE` | … jours au maximum. |

### clients

| Statut | Code | Message |
|---|---|---|
| 400 | `NUMERO_INVALIDE` | Tapez un SIREN (9 chiffres), un SIRET (14 chiffres) ou un numéro de TVA français. |
| 404 |  | Client #… introuvable |
| 404 |  | Produit introuvable |
| 409 | `CLIENT_EXISTANT` | Un client avec ce téléphone, cet email ou ce SIRET existe déjà. Ouvrez sa fiche, ou créez quand même. |
| 422 | `CLIENT_AVEC_HISTORIQUE` | Ce client a des demandes, devis, chantiers ou tickets SAV : archivez-le au lieu de le supprimer. |
| 422 | `LIEN_INVALIDE` | Prestation, sous-traitant ou chantier invalide. |
| 422 | `TYPE_PROJET_INVALIDE` | Un ou plusieurs types de projet sont introuvables ou inactifs. |

### commandes-fournisseur

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Commande #… introuvable |
| 404 |  | Fournisseur #… introuvable |
| 404 |  | Matériau #… introuvable |
| 404 |  | Réception #… introuvable |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé ou annulé. |
| 422 | `COMMANDE_ENVOYEE` | Une commande envoyée ne se modifie plus. |
| 422 | `COMMANDE_MODIFIEE` | La commande vient de changer de statut. Rechargez. |
| 422 | `COMMANDE_NON_RECEPTIONNABLE` | Une commande … ne peut pas être réceptionnée. |
| 422 | `COMMANDE_RECUE` | Une commande déjà (partiellement) reçue ne peut pas être annulée. |
| 422 | `FOURNISSEUR_INACTIF` | Ce fournisseur est désactivé. |
| 422 | `FOURNISSEUR_SANS_EMAIL` | Ajoutez un email au fournisseur avant l’envoi. |
| 422 | `LIGNE_EN_DOUBLE` | Un même matériau apparaît deux fois. |
| 422 | `LIGNE_INTROUVABLE` | Ligne #… absente de cette commande. |
| 422 | `MATERIAU_AUTRE_FOURNISSEUR` | « … » n’est pas fourni par …. |
| 422 | `MATERIAU_INACTIF` | « … » est désactivé. |
| 422 | `QUANTITE_EXCESSIVE` | « … » : … reçu(s) mais il ne reste que … à recevoir. |
| 422 | `RECEPTION_DEJA_CONTROLEE` | Cette livraison a déjà été vérifiée par le bureau. |
| 422 | `RECEPTION_MODIFIEE` | Cette livraison vient d’être vérifiée par quelqu’un d’autre. Rechargez. |
| 422 | `RECEPTION_VIDE` | Indiquez au moins une quantité reçue ou un écart. |

### common

| Statut | Code | Message |
|---|---|---|
| 400 |  | Tri impossible sur "…". Champs autorisés : … |
| 400 | `CLE_IDEMPOTENCE_INVALIDE` | En-tête Idempotency-Key invalide (8 à 100 caractères : lettres, chiffres, - _ . :). |
| 401 |  | Authentification requise |
| 401 |  | Compte inexistant ou désactivé |
| 401 |  | Session expirée, veuillez vous reconnecter |
| 401 |  | Session invalide ou expirée |
| 401 |  | Vous devez changer votre mot de passe avant de continuer |
| 403 |  | Accès non configuré pour cette route |
| 403 |  | Vous n'avez pas les droits pour cette action |
| 409 | `REQUETE_EN_COURS` | Cette action est déjà en cours d’envoi. Réessayez dans un instant. |
| 422 | `CLE_IDEMPOTENCE_REUTILISEE` | Cette clé a déjà servi pour une autre action. Générez une nouvelle clé. |
| 422 | `DEVIS_SANS_LIGNES` | Impossible de signer un devis sans lignes. |

### dashboard

| Statut | Code | Message |
|---|---|---|
| 422 | `PERIODE_INVALIDE` | La période doit être entre 1 et 365 jours. |

### demandes-devis

| Statut | Code | Message |
|---|---|---|
| 404 |  | Demande #… introuvable |
| 404 |  | Pièce jointe #… introuvable |
| 422 | `CLIENT_ARCHIVE` | Ce client est archivé. |
| 422 | `CLIENT_INTROUVABLE` | Client #… introuvable. |
| 422 | `DEMANDE_AVEC_DEVIS` | Cette demande a un devis : marquez-la perdue plutôt. |
| 422 | `DEMANDE_CONVERTIE` | Une demande convertie ne se modifie plus : modifiez le devis. |
| 422 | `DEMANDE_MODIFIEE` | La demande vient d’être modifiée. Rechargez la page. |
| 422 | `TRANSITION_DEMANDE_INTERDITE` | Une demande … ne peut pas passer à …. |
| 422 | `TROP_DE_FICHIERS` | … pièces jointes au plus par demande. |

### demo-requests

| Statut | Code | Message |
|---|---|---|
| 404 |  | Demande de démo #… introuvable |
| 422 | `ASSIGNATION_INVALIDE` | Assignez la demande à un admin ou un technico actif. |
| 422 | `DATE_DEMO_REQUISE` | Indiquez la date de la démonstration. |
| 422 | `DEMANDE_MODIFIEE` | La demande vient de changer. Rechargez. |

### depenses

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Commande #… introuvable |
| 404 |  | Dépense #… introuvable |
| 404 |  | Fournisseur #… introuvable |
| 422 | `DEPENSE_DEJA_DECIDEE` | Cette dépense a déjà été traitée. |
| 422 | `DEPENSE_EXISTANTE` | Cette facture a déjà été envoyée (…). |
| 422 | `DEPENSE_MODIFIEE` | Cette dépense vient d’être traitée par quelqu’un d’autre. Rechargez. |
| 422 | `DEPENSE_NON_MODIFIABLE` | Cette dépense a déjà été validée ou refusée : elle ne peut plus changer. |
| 422 | `FICHIER_MANQUANT` | Ajoutez la photo de la facture. |
| 422 | `FOURNISSEUR_MANQUANT` | Choisissez le fournisseur ou écrivez son nom. |
| 422 | `MONTANTS_INCOHERENTS` | HT + TVA (… €) ne donne pas le TTC (… €). Vérifiez les montants lus. |

### devis

| Statut | Code | Message |
|---|---|---|
| 403 | `CLIENT_HORS_PERIMETRE` | Vous pouvez préparer un devis seulement pour le client d’un de vos chantiers ou un prospect que vous avez envoyé. |
| 404 |  | Devis #… introuvable |
| 404 |  | Lien invalide. |
| 404 |  | Ligne #… introuvable sur ce devis |
| 409 | `DEVIS_MODIFIE_ENTRE_TEMPS` | Le devis vient de changer de statut. Rechargez la page. |
| 422 | `CLIENT_ARCHIVE` | Ce client est archivé. |
| 422 | `CLIENT_INTROUVABLE` | Client #… introuvable. |
| 422 | `CLIENT_SANS_EMAIL` | Ajoutez une adresse email au client avant l’envoi. |
| 422 | `CLIENT_SANS_EMAIL` | Le client n’a pas d’adresse email. |
| 422 | `CLIENT_SANS_TELEPHONE` | Ajoutez un numéro de téléphone mobile valide au client. |
| 422 | `CODE_EXPIRE` | Ce code a expiré, demandez-en un nouveau. |
| 422 | `CODE_NON_DEMANDE` | Demandez d'abord un code. |
| 422 | `CODE_REQUIS` | Confirmez votre identité avec le code reçu avant de signer. |
| 422 | `COMPOSANT_INTROUVABLE` | Matériau #… introuvable ou inactif. |
| 422 | `COMPOSANT_INTROUVABLE` | Service #… introuvable ou inactif. |
| 422 | `DEJA_SIGNE` | Le client a déjà signé ce devis. |
| 422 | `DEMANDE_INVALIDE` | Demande introuvable ou rattachée à un autre client. |
| 422 | `DEVIS_A_ZERO` | Impossible d’envoyer un devis à 0 €. |
| 422 | `DEVIS_NON_ACCEPTE` | Ce devis ne peut plus être signé. |
| 422 | `DEVIS_NON_ACCEPTE` | La signature en ligne se demande sur un devis accepté. |
| 422 | `DEVIS_NON_ACCEPTE` | Le devis doit être accepté par le client (ou cochez « accord verbal »). |
| 422 | `DEVIS_NON_ENVOYE` | Le devis doit être envoyé (ou remis) et en attente de réponse. |
| 422 | `DEVIS_NON_ENVOYE` | Le devis doit être envoyé et en attente de réponse. |
| 422 | `DEVIS_NON_ENVOYE` | Seul un devis envoyé et en attente de réponse peut être relancé. |
| 422 | `DEVIS_NON_ENVOYE` | Un accord verbal se constate sur un devis envoyé. |
| 422 | `DEVIS_NON_MODIFIABLE` | Un devis … ne peut plus être modifié. Révisez-le pour créer une nouvelle version. |
| 422 | `DEVIS_NON_SIGNABLE` | La signature papier se dépose sur un devis envoyé, remis ou accepté. |
| 422 | `DEVIS_NON_SIGNABLE` | La signature sur place se fait sur un devis envoyé, remis ou accepté. |
| 422 | `DEVIS_NON_SUPPRIMABLE` | Ce devis annulé est lié à … : il reste annulé pour garder l’historique. |
| 422 | `DEVIS_NON_SUPPRIMABLE` | Seuls un brouillon jamais envoyé ou un devis annulé peuvent être supprimés. Annulez d’abord ce devis. |
| 422 | `DEVIS_SANS_LIGNES` | Impossible d’envoyer un devis sans lignes. |
| 422 | `ENVOI_CODE_IMPOSSIBLE` | Le code n'a pas pu être envoyé. Réessayez plus tard. |
| 422 | `LIEN_INVALIDE` | Ce lien ne permet pas cette action. |
| 422 | `LIGNE_INCOMPLETE` | Une ligne libre doit avoir un prix de vente. |
| 422 | `LIGNE_INCOMPLETE` | Une ligne libre doit avoir une description. |
| 422 | `LIGNE_LIBRE` | Une ligne libre n’a pas de choix d’options. |
| 422 | `ORDRE_INCOMPLET` | La liste doit contenir exactement toutes les lignes du devis. |
| 422 | `SIGNATURE_CONSEILLER_MANQUANTE` | Enregistrez d’abord votre signature dans votre profil. |
| 422 | `SIGNATURE_PAPIER_ABSENTE` | Aucune signature papier en attente de vérification. |
| 422 | `TRANSITION_DEVIS_INTERDITE` | Transition … → … impossible.  |
| 429 | `CODE_DEJA_ENVOYE` | Un code vient d'être envoyé. Patientez … secondes avant d'en redemander un. |

### devis-ia

| Statut | Code | Message |
|---|---|---|
| 403 |  | Le Devis IA du chef de chantier ne s’utilise que sur ses propres brouillons. |
| 404 |  | Devis #… introuvable |
| 422 | `AUCUNE_PAROLE` | Aucune parole reconnue : parlez plus près du micro et réessayez. |
| 422 | `AUDIO_MANQUANT` | Aucun enregistrement reçu. Réessayez. |
| 422 | `CATALOGUE_VIDE` | Le catalogue ne contient aucune prestation active. |
| 422 | `DEVIS_NON_BROUILLON` | Le bureau a repris ce devis : il ne se modifie plus depuis le terrain. |
| 422 | `FICHIER_TYPE_REFUSE` | Enregistrement audio non reconnu (…). |
| 422 | `FICHIER_TYPE_REFUSE` | Seules les photos sont acceptées (JPEG, PNG, WebP). |
| 422 | `IA_NON_CONFIGUREE` | La transcription vocale n’est pas configurée sur le serveur (OPENAI_API_KEY). Tapez la description dans le champ texte. |
| 422 | `IA_NON_CONFIGUREE` | L’analyse de photos demande un modèle IA qui lit les images (OPENAI_VISION_MODEL non configuré). Utilisez l’onglet « Texte ». |
| 422 | `IA_PHOTO_INDISPONIBLE` | L’IA n’a pas pu analyser les photos. Réessayez dans un instant ou décrivez les travaux dans l’onglet « Texte ». |
| 422 | `PHOTO_MANQUANTE` | Ajoutez au moins une photo du chantier. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum. |

### envois

| Statut | Code | Message |
|---|---|---|
| 404 |  | Envoi #… introuvable |
| 404 |  | Modèle … inconnu |
| 404 |  | Événement … inconnu |
| 422 | `MODELE_VIDE` | Objet et texte sont obligatoires (ou revenez au texte standard). |

### espace-client

| Statut | Code | Message |
|---|---|---|
| 404 |  | Client #… introuvable |
| 404 |  | Devis introuvable |
| 404 |  | Facture introuvable |
| 404 |  | Photo introuvable |
| 410 | `LIEN_INVALIDE` | Ce lien n’est plus valide. Demandez-en un nouveau à votre interlocuteur. |
| 422 | `CLIENT_ARCHIVE` | Ce client est archivé. |
| 422 | `CLIENT_SANS_EMAIL` | Ajoutez un email au client avant de lui ouvrir son espace. |

### factures

| Statut | Code | Message |
|---|---|---|
| 404 |  | Devis #… introuvable |
| 404 |  | Facture #… introuvable |
| 404 |  | Facture introuvable |
| 404 |  | Ligne #… introuvable |
| 422 | `ACOMPTE_EN_BROUILLON` | La facture d’acompte est encore en brouillon : émettez-la ou annulez-la avant une situation de travaux. |
| 422 | `AVANCEMENT_INVALIDE` | L’avancement cumulé doit dépasser … %. |
| 422 | `AVOIR` | Un avoir ne se « paie » pas. |
| 422 | `AVOIR` | Un avoir ne s’annule pas. |
| 422 | `DEVIS_NON_SIGNE` | Seul un devis signé se facture. |
| 422 | `FACTURE_EMISE` | Une facture émise ne se modifie plus : annulez-la (avoir) si nécessaire. |
| 422 | `FACTURE_EN_BROUILLON` | Un acompte ou une situation est encore en brouillon : émettez-le ou annulez-le avant la facture finale. |
| 422 | `FACTURE_MODIFIEE` | La facture vient de changer de statut. Rechargez. |
| 422 | `FACTURE_NEGATIVE` | Les acomptes et situations dépassent le montant du devis. |
| 422 | `FACTURE_NON_EMISE` | Seule une facture émise peut être envoyée. |
| 422 | `FACTURE_VIDE` | Une facture à 0 € ne peut pas être émise. |
| 422 | `FINALE_EXISTANTE` | La facture finale existe déjà pour ce devis. |
| 422 | `FINALE_EXISTANTE` | La facture finale existe déjà. |
| 422 | `SITUATION_COUVERTE` | Cet avancement est entièrement couvert par l’acompte : rien à facturer. |
| 422 | `SITUATION_EN_COURS` | Émettez ou annulez d’abord la situation en brouillon. |
| 422 | `SITUATION_NULLE` | Cet avancement est déjà facturé : rien à facturer. |

### fournisseur

| Statut | Code | Message |
|---|---|---|
| 403 |  | Ce compte n’est rattaché à aucun fournisseur. Contactez l’entreprise. |
| 404 |  | Commande #… introuvable |
| 422 | `COMMANDE_DEJA_TRAITEE` | Cette commande n’attend plus d’accusé de réception. |
| 422 | `COMMANDE_MODIFIEE` | La commande vient de changer de statut. Rechargez. |

### fournisseurs

| Statut | Code | Message |
|---|---|---|
| 404 |  | Fournisseur #… introuvable |
| 422 | `COMPTE_DEJA_LIE` | Ce compte est déjà lié au fournisseur « … ». Déliez-le d’abord. |
| 422 | `COMPTE_INVALIDE` | Le compte doit avoir le rôle FOURNISSEUR. |
| 422 | `FOURNISSEUR_UTILISE` | Ce fournisseur fournit … matériau(x) : réaffectez-les ou désactivez le fournisseur. |
| 422 | `MATERIAU_INTROUVABLE` | Un des matériaux choisis n’existe pas (ou plus). |

### garanties

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Fichier #… introuvable |
| 404 |  | Garantie #… introuvable |
| 404 |  | Réserve #… introuvable |
| 404 |  | Ticket SAV #… introuvable |
| 422 | `DATES_INVALIDES` | La date de fin doit être après la date de début. |
| 422 | `FICHIER_MANQUANT` | Aucun fichier reçu. |
| 422 | `FICHIER_MANQUANT` | Aucune photo reçue. |
| 422 | `GARANTIE_INTROUVABLE` | Cette garantie ne concerne pas le chantier du ticket. |
| 422 | `GARANTIE_MANQUANTE` | Choisissez la garantie qui couvre la demande. |
| 422 | `PREUVE_MANQUANTE` | Ajoutez au moins une photo prouvant que la réserve est levée. |
| 422 | `RECEPTION_INCONNUE` | Le chantier n’est pas terminé : indiquez la date de réception des travaux. |
| 422 | `RESERVE_LEVEE` | Cette réserve est déjà levée. |
| 422 | `RESERVE_LEVEE` | La preuve d’une réserve levée est conservée. |
| 422 | `RESERVE_NON_LEVEE` | Cette réserve n’est pas levée. |
| 422 | `SOUS_TRAITANT_INTROUVABLE` | Sous-traitant introuvable. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par réserve. |
| 422 | `UTILISATEUR_INTROUVABLE` | Responsable introuvable. |

### installations

| Statut | Code | Message |
|---|---|---|
| 404 |  | Aucune fiche installateur pour ce compte. |
| 404 |  | Chantier #… introuvable |
| 404 |  | Installation #… introuvable |
| 404 |  | Mission #… introuvable |
| 404 |  | Signalement #… introuvable |
| 404 |  | Sous-traitant #… introuvable |
| 422 | `CHANTIER_TERMINE` | Ce chantier est terminé ou annulé : la pose ne peut plus être déléguée. |
| 422 | `ETAPE_INVALIDE` | Acceptez d’abord la mission. |
| 422 | `ETAPE_INVALIDE` | Depuis « … », impossible de passer à « … ». |
| 422 | `ETAPE_INVALIDE` | Impossible à l’étape « … ». |
| 422 | `ETAPE_INVALIDE` | La mission est à l’étape « … » : photos de cette étape seulement. |
| 422 | `ETAPE_INVALIDE` | Le PV s’envoie à l’étape « Finitions ». |
| 422 | `ETAPE_INVALIDE` | Le PV s’imprime à l’étape « Finitions ». |
| 422 | `ETAPE_INVALIDE` | Photos possibles pour : Livraison, Pose, Finitions. |
| 422 | `FICHIER_MANQUANT` | Aucune photo reçue. |
| 422 | `INSTALLATEUR_SANS_COMPTE` | … n’a pas de compte : donnez-lui un accès à l’application d’abord. |
| 422 | `INSTALLATION_EN_COURS` | La mission est déjà acceptée : elle ne peut plus être supprimée. |
| 422 | `INSTALLATION_EXISTANTE` | La pose de ce chantier est déjà déléguée (…). |
| 422 | `INSTALLATION_MODIFIEE` | Cette installation vient de changer. Rechargez. |
| 422 | `INSTALLATION_TERMINEE` | Cette installation est terminée. |
| 422 | `PAS_DE_DATE_PROPOSEE` | L’installateur n’a pas proposé de date. |
| 422 | `PAS_DE_DATE_SOUHAITEE` | Le bureau n’a pas indiqué de date : proposez-en une. |
| 422 | `PAS_INSTALLATEUR` | … n’est pas un installateur actif (cochez « installateur » sur sa fiche). |
| 422 | `PHOTO_ETAPE_MANQUANTE` | Ajoutez au moins une photo de l’étape « … » avant de continuer. |
| 422 | `PV_EN_ATTENTE` | Un PV attend déjà la vérification du bureau. |
| 422 | `PV_NON_A_VERIFIER` | Aucun PV n’attend de vérification. |
| 422 | `PV_QR_INVALIDE` | Ce QR code ne correspond pas au PV de cette mission. |
| 422 | `RELANCE_IMPOSSIBLE` | Il n’y a pas d’installateur à relancer. |
| 422 | `RELANCE_TROP_TOT` | L’installateur a déjà été relancé il y a moins d’une heure. |
| 422 | `SAV_DEJA_CREE` | Un ticket SAV existe déjà pour ce signalement. |
| 422 | `SIGNALEMENT_DEJA_TRAITE` | Ce signalement est déjà traité. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par envoi. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum. |

### logements

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Logement #… introuvable |
| 422 | `CSV_TROP_LONG` | … lignes au maximum. |
| 422 | `CSV_VIDE` | Le fichier ne contient aucune ligne (en-tête + données attendus). |
| 422 | `LIEN_INVALIDE` | Client introuvable. |
| 422 | `LOGEMENT_EXISTE` | Ce bâtiment / numéro existe déjà sur ce chantier. |
| 422 | `LOGEMENT_UTILISE` | … ticket(s) SAV sont rattachés à ce logement : il ne peut pas être supprimé. |

### maintenance

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Ordre de maintenance #… introuvable |
| 404 |  | Plan #… introuvable |
| 404 |  | Équipement #… introuvable |
| 422 | `CRENEAU_INVALIDE` | La fin doit être après le début. |
| 422 | `CSV_TROP_LONG` | … lignes au maximum. |
| 422 | `CSV_VIDE` | Le fichier ne contient aucune ligne. |
| 422 | `FICHIER_MANQUANT` | Aucune photo reçue. |
| 422 | `LIEN_INVALIDE` | Chantier, logement ou sous-traitant introuvable. |
| 422 | `LIEN_INVALIDE` | Prestataire introuvable. |
| 422 | `MOTIF_REQUIS` | Le motif du report est obligatoire. |
| 422 | `MOTIF_REQUIS` | Le motif est obligatoire. |
| 422 | `STATUT_INVALIDE` | Action impossible : l’ordre est « … ». |
| 422 | `STATUT_INVALIDE` | Pas de photo sur un ordre annulé ou à valider. |
| 422 | `STATUT_INVALIDE` | Seul un ordre planifié ou en cours peut être clôturé. |
| 422 | `TECHNICIEN_ABSENT` | Ce technicien est indisponible sur ce créneau. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par ordre (déjà …). |

### notifications

| Statut | Code | Message |
|---|---|---|
| 404 |  | Notification #… introuvable |

### ocr

| Statut | Code | Message |
|---|---|---|
| 422 | `FICHIER_TYPE_REFUSE` | Seules les photos sont acceptées (JPEG, PNG, WebP). |
| 422 | `IA_NON_CONFIGUREE` | La lecture automatique demande un modèle IA qui lit les images (OPENAI_VISION_MODEL non configuré). Saisissez les valeurs à la main. |
| 422 | `IA_OCR_INDISPONIBLE` | La facture n’a pas pu être lue. Reprenez la photo ou saisissez les valeurs à la main. |
| 422 | `IA_OCR_INDISPONIBLE` | Le bon de livraison n’a pas pu être lu. Reprenez la photo ou saisissez les quantités à la main. |
| 422 | `PHOTO_MANQUANTE` | Ajoutez la photo du document. |

### photos-avancement

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Photo #… introuvable |
| 404 |  | Tâche #… introuvable |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé ou annulé. |
| 422 | `DATE_FUTURE` | La date de la photo ne peut pas être dans le futur. |
| 422 | `DATE_TROP_ANCIENNE` | Photos limitées aux … derniers jours. |
| 422 | `DELAI_DEPASSE` | Une photo ne se supprime que dans les 15 minutes après son envoi : masquez-la plutôt. |
| 422 | `FICHIER_MANQUANT` | Aucune photo reçue. |
| 422 | `PHOTO_VALIDEE` | Cette photo est validée : demandez au chef de chantier de la masquer. |
| 422 | `SOUS_TACHE_INVALIDE` | Cette sous-tâche n’appartient pas à la tâche. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par envoi. |

### pointages

| Statut | Code | Message |
|---|---|---|
| 403 |  | Votre compte n’est pas encore lié à une fiche sous-traitant. Contactez l’entreprise. |
| 404 |  | Chantier #… introuvable |
| 404 |  | Pointage #… introuvable |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé ou annulé. |
| 422 | `DATE_FUTURE` | On ne pointe pas un jour à venir. |
| 422 | `DATE_TROP_ANCIENNE` | Pointage limité aux … derniers jours : contactez l’entreprise. |
| 422 | `POINTAGE_TRAITE` | Ce pointage a déjà été traité. |
| 422 | `POINTAGE_VALIDE` | Ce pointage est déjà validé : demandez à l’entreprise de le corriger. |
| 422 | `TACHE_INVALIDE` | Cette tâche n’appartient pas au chantier. |
| 422 | `TROP_D_HEURES` | Plus de … h ce jour-là (déjà … h saisies). |

### prix-marche

| Statut | Code | Message |
|---|---|---|
| 404 |  | Devis #… introuvable |
| 422 | `FICHIER_MANQUANT` | Choisissez un fichier CSV. |
| 422 | `FICHIER_TYPE_REFUSE` | Ce fichier n’est pas un CSV (texte). Dans Excel : Fichier → Enregistrer sous → CSV. |

### prospects-terrain

| Statut | Code | Message |
|---|---|---|
| 404 |  | Client #… introuvable |
| 404 |  | Prospect #… introuvable |
| 422 | `CLIENT_ARCHIVE` | Ce client est archivé. |
| 422 | `CLIENT_MANQUANT` | Indiquez soit un client existant (clientId), soit le nouveau contact (client). |
| 422 | `CONTACT_MANQUANT` | Indiquez au moins un téléphone ou un email pour que le commercial puisse rappeler. |

### rapports

| Statut | Code | Message |
|---|---|---|
| 404 |  | Rapport #… introuvable |
| 404 |  | Tâche #… introuvable |
| 422 | `AVANCEMENT_SANS_TACHE` | Choisissez la tâche dont vous déclarez l’avancement. |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé : il ne reçoit plus de rapports. |
| 422 | `COMMENTAIRE_REQUIS` | Indiquez au sous-traitant ce qui est à reprendre. |
| 422 | `DELAI_DEPASSE` | Un rapport ne se supprime que dans les 15 minutes après son envoi. |
| 422 | `FICHIER_TYPE_REFUSE` | Format de photo non accepté (…). |
| 422 | `RAPPORT_DEJA_TRAITE` | Ce rapport a déjà été traité. |
| 422 | `TACHE_NON_AFFECTEE` | Cette tâche ne vous est pas affectée. |
| 422 | `TROP_DE_PHOTOS` | … photos maximum par rapport. |

### relances

| Statut | Code | Message |
|---|---|---|
| 404 |  | Devis #… introuvable |
| 404 |  | Facture #… introuvable |
| 422 | `CLIENT_SANS_EMAIL` | Cette facture n’a pas d’email client. |
| 422 | `FACTURE_NON_RELANCABLE` | Seule une facture émise et non payée peut être relancée. |
| 422 | `FILTRE_REQUIS` | Indiquez un devis ou une facture. |

### retours-client

| Statut | Code | Message |
|---|---|---|
| 404 |  | Chantier #… introuvable |
| 404 |  | Message #… introuvable |
| 422 | `LIEN_INVALIDE` | Ce chantier ne vous concerne pas. |
| 422 | `PHOTO_INVALIDE` | Cette photo ne correspond pas à la tâche. |
| 422 | `PHOTO_INVALIDE` | Cette photo n’est pas disponible. |
| 422 | `TACHE_INVALIDE` | Cette tâche n’appartient pas au chantier. |
| 422 | `TROP_DE_MESSAGES` | Vous avez envoyé … messages aujourd’hui : réessayez demain ou appelez-nous. |

### sandbox

| Statut | Code | Message |
|---|---|---|
| 400 |  | Rôle inconnu |
| 403 |  | Données d’exemple refusées en production. |
| 403 |  | Réinitialisation refusée : réservée à une instance de démo (DEMO_MODE=true, base « …demo… »). |
| 409 |  | Réinitialisation déjà en cours. |
| 503 |  | La démo est en cours de réinitialisation : réessayez dans une minute. |

### sav

| Statut | Code | Message |
|---|---|---|
| 404 |  | Absence #… introuvable |
| 404 |  | Intervention #… introuvable |
| 404 |  | Lien invalide |
| 404 |  | Mission #… introuvable |
| 404 |  | Photo #… introuvable |
| 404 |  | Photo introuvable |
| 404 |  | Technicien #… introuvable |
| 404 |  | Ticket #… introuvable |
| 404 |  | Ticket SAV #… introuvable |
| 422 | `ASSIGNATION_INVALIDE` | Le ticket doit être assigné à un membre actif de l’équipe. |
| 422 | `CHANTIER_REQUIS` | Choisissez le produit ou le chantier concerné. |
| 422 | `CHANTIER_REQUIS` | Le SAV concerne un chantier terminé : choisissez le chantier. |
| 422 | `CLIENT_INTROUVABLE` | Client introuvable. |
| 422 | `CLIENT_REQUIS` | Choisissez le client. |
| 422 | `COMPETENCE_MANQUANTE` | Ce technicien n’a pas la compétence requise (« … »). Choisissez-en un autre ou modifiez son profil. |
| 422 | `CRENEAU_INVALIDE` | La fin doit être après le début. |
| 422 | `CRENEAU_OCCUPE` | Ce technicien a déjà une intervention le … (…). |
| 422 | `CRENEAU_PASSE` | Proposez un créneau à venir. |
| 422 | `DEJA_SIGNEE` | Ce compte rendu est déjà signé. |
| 422 | `ENQUETE_DEJA_REPONDUE` | Vous avez déjà répondu à cette enquête. Merci ! |
| 422 | `ENQUETE_EXPIREE` | Ce lien a expiré. |
| 422 | `EXPORT_TROP_GRAND` | … tickets correspondent : affinez les filtres (… au maximum). |
| 422 | `FICHIER_MANQUANT` | Aucune photo reçue. |
| 422 | `INTERVENTION_STATUT` | Cette action n’est plus possible pour cette intervention. |
| 422 | `LIEN_INVALIDE` | Ce chantier ne vous concerne pas. |
| 422 | `LIEN_INVALIDE` | Ce chantier n’est pas l’un de vos chantiers. |
| 422 | `LIEN_INVALIDE` | Ce logement n’appartient pas au chantier du ticket. |
| 422 | `LIEN_INVALIDE` | Ce produit ne concerne pas ce client. |
| 422 | `LIEN_INVALIDE` | Le devis, la facture, le chantier, le logement ou l’équipement ne correspond pas à ce client. |
| 422 | `MISSION_EXISTANTE` | Ce sous-traitant a déjà une mission en cours sur ce ticket. |
| 422 | `MISSION_STATUT` | Cette action n’est pas possible à cette étape de la mission. Rechargez. |
| 422 | `PAS_SOUS_TRAITANT` | Ce ticket est déjà traité en interne. |
| 422 | `PERIODE_INVALIDE` | La fin doit être après le début. |
| 422 | `PERIODE_INVALIDE` | Période invalide. |
| 422 | `PERIODE_TROP_LONGUE` | Deux mois au maximum. |
| 422 | `PROPOSER_CRENEAU` | Proposez un créneau depuis la mission : le responsable SAV le valide. |
| 422 | `RESERVES_REQUISES` | Indiquez les réserves du client. |
| 422 | `SOUS_TRAITANT_INTROUVABLE` | Sous-traitant introuvable ou inactif. |
| 422 | `TECHNICIEN_ABSENT` | Ce technicien est indisponible du … au …. |
| 422 | `TICKET_CLOTURE` | Ce ticket est clôturé. |
| 422 | `TICKET_CLOTURE` | Le ticket est clôturé. |
| 422 | `TICKET_CLOTURE` | Un ticket clôturé ne reçoit plus de notes. |
| 422 | `TICKET_CLOTURE` | Un ticket clôturé ne se modifie plus. |
| 422 | `TICKET_FERME` | Ce ticket est fermé. |
| 422 | `TICKET_FERME` | Rouvrez le ticket avant de planifier une intervention. |
| 422 | `TICKET_MODIFIE` | Le ticket vient de changer de statut. Rechargez. |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par intervention (déjà …). |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum par ticket (déjà …). |
| 422 | `TROP_DE_PHOTOS` | … photos au maximum. |

### sous-traitant

| Statut | Code | Message |
|---|---|---|
| 403 |  | Votre compte n’est pas encore lié à une fiche sous-traitant. Contactez l’entreprise. |
| 404 |  | Chantier #… introuvable |
| 404 |  | Disponibilité #… introuvable |
| 404 |  | Tâche #… introuvable |
| 422 | `CHANTIER_FERME` | Ce chantier est clôturé. |
| 422 | `TACHE_MODIFIEE` | La tâche vient d’être modifiée. Rechargez. |

### sous-traitants

| Statut | Code | Message |
|---|---|---|
| 404 |  | Contrat #… introuvable |
| 404 |  | Sous-traitant #… introuvable |
| 404 |  | Élément #… introuvable pour ce sous-traitant |
| 422 | `CHANTIER_INTROUVABLE` | Chantier introuvable. |
| 422 | `COMPTE_DEJA_LIE` | Ce compte est déjà lié au sous-traitant « … ». Déliez-le d’abord. |
| 422 | `COMPTE_INVALIDE` | Le compte doit avoir le rôle SOUS_TRAITANT. |
| 422 | `CONTRAT_ACTIF` | Seul un contrat brouillon ou résilié se supprime (résiliez-le d’abord). |
| 422 | `CONTRAT_ACTIF` | Seul un contrat en brouillon se modifie. |
| 422 | `CONTRAT_AVEC_PAIEMENTS` | Ce contrat a … paiement(s) : supprimez-les d’abord (onglet Paiements). |
| 422 | `CONTRAT_INVALIDE` | Ce contrat n’appartient pas à ce sous-traitant. |
| 422 | `CONTRAT_MODIFIE` | Le contrat vient de changer. Rechargez. |
| 422 | `DECENNALE_MANQUANTE` | Activation impossible : aucune assurance décennale en cours de validité. |
| 422 | `MONTANTS_INCOHERENTS` | Le montant TTC ne peut pas être inférieur au HT. |
| 422 | `PAIEMENT_SUPERIEUR_AU_CONTRAT` | Dépassement du contrat : … € HT déjà réglés sur … € HT. |
| 422 | `SOUS_TRAITANT_AVEC_HISTORIQUE` | Ce sous-traitant a des contrats ou des paiements : supprimez-les d’abord (un contrat brouillon ou résilié, sans paiement, se supprime) ou passez-le INACTIF. |
| 422 | `SOUS_TRAITANT_INACTIF` | Ce sous-traitant n’est pas actif. |
| 422 | `SOUS_TRAITANT_INTROUVABLE` | Sous-traitant introuvable. |

### stock

| Statut | Code | Message |
|---|---|---|
| 422 | `CHANTIER_INTROUVABLE` | Chantier #… introuvable. |
| 422 | `MATERIAU_INTROUVABLE` | Matériau #… introuvable. |
| 422 | `QUANTITE_INVALIDE` | La quantité doit être supérieure à 0. |
| 422 | `STOCK_INSUFFISANT` | Stock insuffisant pour cette sortie. |

### storage

| Statut | Code | Message |
|---|---|---|
| 404 |  | Fichier #… introuvable |
| 404 |  | Fichier introuvable |
| 404 |  | Fichier introuvable dans le stockage Supabase |
| 404 |  | Fichier introuvable sur le disque |
| 422 | `CHANTIER_INTROUVABLE` | Chantier #… introuvable. |
| 422 | `FICHIER_DEJA_UTILISE` | Ce fichier est déjà joint à un document. |
| 422 | `FICHIER_INTROUVABLE` | Fichier #… introuvable. |
| 422 | `FICHIER_MANQUANT` | Aucun fichier reçu. |
| 422 | `FICHIER_TYPE_REFUSE` | Format non accepté (…${options.allowAudio ?  |
| 422 | `FICHIER_TYPE_REFUSE` | Seules les photos sont acceptées (JPEG, PNG, WebP). |

### types-projet

| Statut | Code | Message |
|---|---|---|
| 404 |  | Type de projet #… introuvable |
| 422 | `CATEGORIE_INVALIDE` | Une ou plusieurs catégories sont introuvables ou inactives. |

### users

| Statut | Code | Message |
|---|---|---|
| 404 |  | Utilisateur #… introuvable |
| 422 | `DERNIER_ADMIN` | Impossible : c'est le dernier administrateur actif de l'entreprise. |
| 422 | `PROPRE_COMPTE` | Vous ne pouvez pas désactiver votre propre compte. |
| 422 | `PROPRE_COMPTE` | Vous ne pouvez pas supprimer votre propre compte. |
| 422 | `PROPRE_ROLE` | Vous ne pouvez pas modifier votre propre rôle. |
| 422 | `SUPPRESSION_ADMIN` | Un compte administrateur ne peut pas être supprimé. |

### visites

| Statut | Code | Message |
|---|---|---|
| 404 |  | Client #… introuvable |
| 404 |  | Visite #… introuvable |
| 422 | `COMMERCIAL_INVALIDE` | Commercial introuvable. |
| 422 | `DEMANDE_INVALIDE` | Cette demande de devis n’existe pas ou concerne un autre client. |
| 422 | `VISITE_MODIFIEE` | La visite vient d’être modifiée. Rechargez. |
| 422 | `VISITE_TERMINEE` | Cette visite est déjà faite ou annulée : elle ne change plus. |
### Comptes de portail (ajoutés le 22/12)

| Statut | Code | Message |
|---|---|---|
| 422 | `FOURNISSEUR_REQUIS` | Choisissez le fournisseur de ce compte : sans lui, le compte n’ouvre aucun portail. |
| 422 | `SOUS_TRAITANT_REQUIS` | Choisissez le sous-traitant de ce compte : sans lui, le compte n’ouvre aucun portail. |
| 422 | `LIEN_PORTAIL_INVALIDE` | Un compte fournisseur se lie à un fournisseur, pas à un sous-traitant. / Un compte sous-traitant se lie à un sous-traitant, pas à un fournisseur. / Seuls les comptes fournisseur et sous-traitant se lient à une fiche. / Pour changer la fiche liée à ce compte, passez par la page Fournisseurs ou Sous-traitants. |
| 422 | `COMPTE_DEJA_LIE` | Le fournisseur « … » a déjà un compte de portail. Déliez-le d’abord, ou choisissez un autre fournisseur. / Cette fiche vient d’être liée à un autre compte. Rechargez et choisissez-en une autre. |
| 422 | `COMPTE_PORTAIL_LIE` | Ce compte est lié au fournisseur « … ». Déliez-le d’abord depuis la page Fournisseurs, puis changez son rôle. |
| 404 | | Ce fournisseur est introuvable. / Ce sous-traitant est introuvable. |
