-- BÂTLIA : schéma complet de la base (toutes les migrations jusqu'au 08/12/2026 réunies).
-- Généré depuis l'état final des migrations ; ne pas modifier : ajouter une nouvelle migration.

CREATE TYPE "AssuranceStatut" AS ENUM (
    'VALIDE',
    'A_RENOUVELER',
    'EXPIREE'
);

CREATE TYPE "CanalEnvoi" AS ENUM (
    'EMAIL',
    'SMS',
    'WHATSAPP'
);

CREATE TYPE "ChantierStatut" AS ENUM (
    'PLANIFIE',
    'EN_COURS',
    'SUSPENDU',
    'TERMINE',
    'CLOTURE',
    'ANNULE'
);

CREATE TYPE "CommandeFournisseurStatut" AS ENUM (
    'CREEE',
    'ENVOYEE',
    'EXPEDIEE',
    'PARTIELLE',
    'RECUE',
    'CLOTUREE',
    'ANNULEE'
);

CREATE TYPE "ContratSousTraitantStatut" AS ENUM (
    'BROUILLON',
    'ACTIF',
    'TERMINE',
    'RESILIE'
);

CREATE TYPE "DemandeStatut" AS ENUM (
    'NOUVEAU',
    'EN_COURS',
    'QUALIFIE',
    'CONVERTI',
    'PERDU'
);

CREATE TYPE "DemoRequestStatut" AS ENUM (
    'PENDING',
    'CONTACTED',
    'SCHEDULED',
    'DONE',
    'CANCELED'
);

CREATE TYPE "DepenseStatut" AS ENUM (
    'BROUILLON',
    'VALIDEE',
    'REFUSEE'
);

CREATE TYPE "DevisLienStatut" AS ENUM (
    'ACTIF',
    'OTP_ENVOYE',
    'OTP_VERIFIE',
    'UTILISE',
    'BLOQUE',
    'EXPIRE',
    'ANNULE'
);

CREATE TYPE "DevisLienType" AS ENUM (
    'VALIDATION',
    'SIGNATURE'
);

CREATE TYPE "DevisStatut" AS ENUM (
    'BROUILLON',
    'ENVOYE',
    'ACCEPTE',
    'SIGNE',
    'REFUSE',
    'REVISE',
    'RENVOYE',
    'ANNULE',
    'SIGNE_PAPIER'
);

CREATE TYPE "EcartType" AS ENUM (
    'MANQUANT',
    'EN_TROP',
    'INCONNU',
    'ABIME'
);

CREATE TYPE "FactureStatut" AS ENUM (
    'BROUILLON',
    'ENVOYEE',
    'PAYEE',
    'ANNULEE'
);

CREATE TYPE "FactureType" AS ENUM (
    'ACOMPTE',
    'SITUATION',
    'FINALE',
    'AVOIR'
);

CREATE TYPE "GarantieType" AS ENUM (
    'PARFAIT_ACHEVEMENT',
    'BIENNALE',
    'DECENNALE',
    'CONSTRUCTEUR',
    'CONTRAT',
    'AUTRE'
);

CREATE TYPE "InstallationEtape" AS ENUM (
    'DEVIS_SIGNE',
    'INSTALLATEUR_PROPOSE',
    'MISSION_ACCEPTEE',
    'LIVRAISON',
    'POSE',
    'FINITIONS',
    'TERMINEE',
    'CLOTUREE'
);

CREATE TYPE "LeadSource" AS ENUM (
    'CHATBOT',
    'TECHNICO_COMMERCIAL',
    'APPEL',
    'RECOMMANDATION',
    'SITE_WEB',
    'WHATSAPP',
    'EMAIL',
    'AUTRE',
    'TERRAIN'
);

CREATE TYPE "MissionStatut" AS ENUM (
    'A_TRANSMETTRE',
    'TRANSMISE',
    'ACCEPTEE',
    'REFUSEE',
    'RDV_PROPOSE',
    'PLANIFIEE',
    'EN_COURS',
    'CR_SOUMIS',
    'REPRISE_DEMANDEE',
    'VALIDEE',
    'ANNULEE'
);

CREATE TYPE "ModeInstallation" AS ENUM (
    'POSE',
    'REGIE',
    'LES_DEUX'
);

CREATE TYPE "ModePaiement" AS ENUM (
    'VIREMENT',
    'CHEQUE',
    'ESPECES',
    'CARTE',
    'AUTRE'
);

CREATE TYPE "ModeValidation" AS ENUM (
    'EMAIL',
    'SIGNATURE',
    'VERBAL',
    'AUTRE',
    'PAPIER',
    'SUR_PLACE'
);

CREATE TYPE "NiveauNotification" AS ENUM (
    'INFO',
    'SUCCES',
    'ALERTE'
);

CREATE TYPE "OrdreStatut" AS ENUM (
    'A_VALIDER',
    'A_PLANIFIER',
    'PLANIFIE',
    'EN_COURS',
    'REALISE',
    'REPORTE',
    'ANNULE'
);

CREATE TYPE "PaiementStatut" AS ENUM (
    'EN_ATTENTE',
    'REGLE',
    'ANNULE'
);

CREATE TYPE "PhotoAvancementStatut" AS ENUM (
    'EN_ATTENTE',
    'VALIDEE',
    'MASQUEE'
);

CREATE TYPE "PhotoMoment" AS ENUM (
    'AVANT',
    'APRES'
);

CREATE TYPE "PieceJointeType" AS ENUM (
    'PHOTO',
    'AUDIO'
);

CREATE TYPE "PlanStatut" AS ENUM (
    'ACTIF',
    'SUSPENDU',
    'RESILIE',
    'TERMINE'
);

CREATE TYPE "PointageStatut" AS ENUM (
    'SOUMIS',
    'VALIDE',
    'REFUSE'
);

CREATE TYPE "ProspectStatut" AS ENUM (
    'NOUVEAU',
    'A_QUALIFIER',
    'QUALIFIE',
    'REJETE'
);

CREATE TYPE "RapportStatut" AS ENUM (
    'SOUMIS',
    'VALIDE',
    'REJETE'
);

CREATE TYPE "ReceptionControle" AS ENUM (
    'SANS_ECART',
    'A_VERIFIER',
    'ACCEPTEE',
    'REFUSEE'
);

CREATE TYPE "RelanceType" AS ENUM (
    'DEVIS',
    'FACTURE'
);

CREATE TYPE "ReserveStatut" AS ENUM (
    'OUVERTE',
    'EN_COURS',
    'LEVEE'
);

CREATE TYPE "RetourClientStatut" AS ENUM (
    'OUVERT',
    'TRAITE'
);

CREATE TYPE "RetourClientType" AS ENUM (
    'COMMENTAIRE',
    'ALERTE'
);

CREATE TYPE "Role" AS ENUM (
    'ADMIN',
    'TECHNICO',
    'ASSISTANTE',
    'CHEF_CHANTIER',
    'SOUS_TRAITANT',
    'FOURNISSEUR',
    'RESPONSABLE_SAV',
    'AGENT_SAV'
);

CREATE TYPE "SavInterventionStatut" AS ENUM (
    'PLANIFIEE',
    'EN_COURS',
    'REALISEE',
    'ANNULEE'
);

CREATE TYPE "SavTicketCategorie" AS ENUM (
    'DEFAUT_TRAVAUX',
    'RETARD',
    'FACTURATION',
    'QUALITE',
    'SAV_TECHNIQUE',
    'AUTRE'
);

CREATE TYPE "SavTicketPriorite" AS ENUM (
    'BASSE',
    'NORMALE',
    'HAUTE',
    'URGENTE'
);

CREATE TYPE "SavTicketStatut" AS ENUM (
    'OUVERT',
    'EN_COURS',
    'EN_ATTENTE_CLIENT',
    'RESOLU',
    'CLOTURE',
    'A_QUALIFIER',
    'PLANIFIE',
    'REJETE'
);

CREATE TYPE "SignalementStatut" AS ENUM (
    'OUVERT',
    'TRAITE'
);

CREATE TYPE "SignalementType" AS ENUM (
    'RESERVE',
    'RETARD',
    'INCIDENT'
);

CREATE TYPE "SousTraitantStatut" AS ENUM (
    'ACTIF',
    'INACTIF',
    'SUSPENDU'
);

CREATE TYPE "StatutClient" AS ENUM (
    'PROSPECT',
    'QUALIFIE',
    'CLIENT'
);

CREATE TYPE "TacheStatut" AS ENUM (
    'A_FAIRE',
    'EN_COURS',
    'BLOQUEE',
    'TERMINEE'
);

CREATE TYPE "TypeAssurance" AS ENUM (
    'DECENNALE',
    'RC_PRO',
    'AUTRE'
);

CREATE TYPE "TypeClient" AS ENUM (
    'PARTICULIER',
    'PROFESSIONNEL'
);

CREATE TYPE "TypeMouvementStock" AS ENUM (
    'ENTREE',
    'SORTIE',
    'AJUSTEMENT'
);

CREATE TYPE "TypePrix" AS ENUM (
    'VENTE',
    'ACHAT'
);

CREATE TYPE "Unite" AS ENUM (
    'M2',
    'ML',
    'M3',
    'PIECE',
    'JOUR',
    'HEURE',
    'LITRE',
    'KG',
    'FORFAIT'
);

CREATE TYPE "VisiteStatut" AS ENUM (
    'PREVUE',
    'FAITE',
    'ANNULEE'
);

CREATE TABLE affectations_taches (
    id integer NOT NULL,
    "tacheId" integer NOT NULL,
    "userId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE affectations_taches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE affectations_taches_id_seq OWNED BY affectations_taches.id;

CREATE TABLE appareils_push (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    jeton text NOT NULL,
    plateforme text,
    nom text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "derniereActivite" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE appareils_push_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE appareils_push_id_seq OWNED BY appareils_push.id;

CREATE TABLE assistant_erreurs (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sessionId" integer,
    type text NOT NULL,
    detail text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE assistant_erreurs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE assistant_erreurs_id_seq OWNED BY assistant_erreurs.id;

CREATE TABLE assistant_feedbacks (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sessionId" integer,
    "messageExcerpt" text,
    rating text NOT NULL,
    commentaire text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE assistant_feedbacks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE assistant_feedbacks_id_seq OWNED BY assistant_feedbacks.id;

CREATE TABLE assurances_sous_traitant (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "typeAssurance" "TypeAssurance" NOT NULL,
    "numeroAttestation" text NOT NULL,
    "compagnieAssurance" text NOT NULL,
    "dateExpiration" timestamp(3) without time zone NOT NULL,
    "documentUrl" text,
    "fichierId" integer,
    statut "AssuranceStatut" DEFAULT 'VALIDE'::"AssuranceStatut" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE assurances_sous_traitant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE assurances_sous_traitant_id_seq OWNED BY assurances_sous_traitant.id;

CREATE TABLE audit_logs (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "userId" integer,
    action text NOT NULL,
    entite text NOT NULL,
    "entiteId" integer NOT NULL,
    "ancienneValeur" jsonb,
    "nouvelleValeur" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE audit_logs_id_seq OWNED BY audit_logs.id;

CREATE TABLE categories_prestations (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    nom text NOT NULL,
    description text,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE categories_prestations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE categories_prestations_id_seq OWNED BY categories_prestations.id;

CREATE TABLE chantiers (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "chefChantierId" integer,
    reference text NOT NULL,
    adresse text NOT NULL,
    description text,
    statut "ChantierStatut" DEFAULT 'PLANIFIE'::"ChantierStatut" NOT NULL,
    "dateDebut" timestamp(3) without time zone,
    "dateFin" timestamp(3) without time zone,
    notes text,
    plan2d jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "modeInstallation" "ModeInstallation"
);

CREATE SEQUENCE chantiers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE chantiers_id_seq OWNED BY chantiers.id;

CREATE TABLE chantiers_sous_traitants (
    "chantierId" integer NOT NULL,
    "userId" integer NOT NULL
);

CREATE TABLE chat_sessions (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "tokenHash" text NOT NULL,
    statut "ProspectStatut" DEFAULT 'NOUVEAU'::"ProspectStatut" NOT NULL,
    source "LeadSource" DEFAULT 'CHATBOT'::"LeadSource" NOT NULL,
    "emailMessageId" text,
    "emailSujet" text,
    "clientNom" text,
    "clientPrenom" text,
    "clientEmail" text,
    "clientTelephone" text,
    adresse text,
    "typeProjet" text,
    description text,
    delai text,
    "besoinStructure" jsonb,
    "clientId" integer,
    "doublonDeId" integer,
    "demandeDevisId" integer,
    "notesInternes" text,
    "motifRejet" text,
    "traiteParId" integer,
    "traiteLe" timestamp(3) without time zone,
    "derniereActivite" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE chat_sessions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE chat_sessions_id_seq OWNED BY chat_sessions.id;

CREATE TABLE choix_options (
    id integer NOT NULL,
    "optionId" integer NOT NULL,
    nom text NOT NULL,
    description text,
    "impactPrix" numeric(12,2) DEFAULT 0 NOT NULL,
    actif boolean DEFAULT true NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE choix_options_compositions (
    id integer NOT NULL,
    "choixOptionId" integer NOT NULL,
    "materiauId" integer,
    "serviceMainOeuvreId" integer,
    "quantiteParUnite" numeric(12,4) DEFAULT 1 NOT NULL
);

CREATE SEQUENCE choix_options_compositions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE choix_options_compositions_id_seq OWNED BY choix_options_compositions.id;

CREATE SEQUENCE choix_options_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE choix_options_id_seq OWNED BY choix_options.id;

CREATE TABLE cles_idempotence (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    cle text NOT NULL,
    methode text NOT NULL,
    chemin text NOT NULL,
    statut text DEFAULT 'EN_COURS'::text NOT NULL,
    "codeHttp" integer,
    reponse jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE cles_idempotence_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE cles_idempotence_id_seq OWNED BY cles_idempotence.id;

CREATE TABLE client_espace_liens (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "tokenHash" text NOT NULL,
    destinataire text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "lastUsedAt" timestamp(3) without time zone,
    "createdById" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE client_espace_liens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE client_espace_liens_id_seq OWNED BY client_espace_liens.id;

CREATE TABLE client_produits (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "prestationId" integer NOT NULL,
    "sousTraitantId" integer,
    "chantierId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE client_produits_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE client_produits_id_seq OWNED BY client_produits.id;

CREATE TABLE clients (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "typeClient" "TypeClient" DEFAULT 'PARTICULIER'::"TypeClient" NOT NULL,
    statut "StatutClient" DEFAULT 'PROSPECT'::"StatutClient" NOT NULL,
    "devenuClientLe" timestamp(3) without time zone,
    nom text NOT NULL,
    prenom text,
    siret text,
    "tvaIntracom" text,
    "contactNom" text,
    "contactFonction" text,
    telephone text,
    email text,
    "adresseClient" text,
    "adresseChantier" text,
    source "LeadSource" DEFAULT 'AUTRE'::"LeadSource" NOT NULL,
    besoin text,
    notes text,
    "archivedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "canalPrefere" text DEFAULT 'EMAIL'::text NOT NULL,
    "consentementWhatsapp" boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE clients_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE clients_id_seq OWNED BY clients.id;

CREATE TABLE clients_types_projet (
    "clientId" integer NOT NULL,
    "typeProjetId" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE commandes_fournisseur (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "devisId" integer,
    "fournisseurId" integer NOT NULL,
    "chantierId" integer,
    reference text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "statutLivraison" "CommandeFournisseurStatut" DEFAULT 'CREEE'::"CommandeFournisseurStatut" NOT NULL,
    "dateEnvoi" timestamp(3) without time zone,
    "dateLivraisonPrevue" timestamp(3) without time zone,
    notes text,
    "dateAccuseReception" timestamp(3) without time zone,
    "commentaireFournisseur" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE commandes_fournisseur_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE commandes_fournisseur_id_seq OWNED BY commandes_fournisseur.id;

CREATE TABLE companies (
    id integer NOT NULL,
    nom text NOT NULL,
    siret text,
    adresse text,
    telephone text,
    email text,
    logo text,
    iban text,
    bic text,
    "tvaDefaut" numeric(5,2) DEFAULT 20 NOT NULL,
    "acomptePercentDefault" numeric(5,2) DEFAULT 35 NOT NULL,
    "margeCiblePourcent" numeric(5,2) DEFAULT 30 NOT NULL,
    "seuilAlerteMargePourcent" numeric(5,2) DEFAULT 15 NOT NULL,
    "fraisFixeDeplacement" numeric(12,2) DEFAULT 0 NOT NULL,
    "pasArrondiPrix" numeric(8,2) DEFAULT 0.01 NOT NULL,
    devise text DEFAULT 'EUR'::text NOT NULL,
    "relancesActives" boolean DEFAULT true NOT NULL,
    "relanceDevisJours" integer[] DEFAULT ARRAY[7, 14],
    "relanceFactureJours" integer[] DEFAULT ARRAY[1, 15, 30],
    "savDureeMois" integer DEFAULT 12 NOT NULL,
    "prixMarcheMois" integer DEFAULT 12 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "modeInstallation" "ModeInstallation" DEFAULT 'POSE'::"ModeInstallation" NOT NULL,
    "savDelaiAcceptationHeures" integer DEFAULT 48 NOT NULL,
    "savTransmissionManuelle" boolean DEFAULT true NOT NULL
);

CREATE SEQUENCE companies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE companies_id_seq OWNED BY companies.id;

CREATE TABLE contrats_sous_traitant (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    reference text NOT NULL,
    "montantHT" numeric(12,2) NOT NULL,
    statut "ContratSousTraitantStatut" DEFAULT 'BROUILLON'::"ContratSousTraitantStatut" NOT NULL,
    "dateDebut" timestamp(3) without time zone,
    "dateFin" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE contrats_sous_traitant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE contrats_sous_traitant_id_seq OWNED BY contrats_sous_traitant.id;

CREATE TABLE demandes_devis (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "createurId" integer,
    reference text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    source "LeadSource" DEFAULT 'AUTRE'::"LeadSource" NOT NULL,
    description text NOT NULL,
    "besoinStructure" jsonb,
    statut "DemandeStatut" DEFAULT 'NOUVEAU'::"DemandeStatut" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE demandes_devis_fichiers (
    id integer NOT NULL,
    "demandeDevisId" integer NOT NULL,
    "fichierId" integer NOT NULL,
    type "PieceJointeType" NOT NULL,
    "dureeSecondes" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE demandes_devis_fichiers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE demandes_devis_fichiers_id_seq OWNED BY demandes_devis_fichiers.id;

CREATE SEQUENCE demandes_devis_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE demandes_devis_id_seq OWNED BY demandes_devis.id;

CREATE TABLE demo_requests (
    id integer NOT NULL,
    "companyId" integer,
    "assignedToId" integer,
    nom text NOT NULL,
    prenom text,
    email text NOT NULL,
    telephone text,
    entreprise text,
    message text,
    statut "DemoRequestStatut" DEFAULT 'PENDING'::"DemoRequestStatut" NOT NULL,
    source text DEFAULT 'PUBLIC_FORM'::text NOT NULL,
    "dateContact" timestamp(3) without time zone,
    "dateDemo" timestamp(3) without time zone,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE demo_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE demo_requests_id_seq OWNED BY demo_requests.id;

CREATE TABLE depenses (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    reference text NOT NULL,
    "fournisseurId" integer,
    "fournisseurNom" text NOT NULL,
    "fournisseurCle" text NOT NULL,
    "numeroFacture" text NOT NULL,
    "numeroNormalise" text NOT NULL,
    "dateFacture" timestamp(3) without time zone NOT NULL,
    "montantHT" numeric(12,2) NOT NULL,
    "montantTVA" numeric(12,2) NOT NULL,
    "montantTTC" numeric(12,2) NOT NULL,
    "chantierId" integer,
    "commandeFournisseurId" integer,
    "champsDouteux" text[] DEFAULT ARRAY[]::text[],
    notes text,
    statut "DepenseStatut" DEFAULT 'BROUILLON'::"DepenseStatut" NOT NULL,
    "motifRefus" text,
    "createurId" integer,
    "valideParId" integer,
    "valideLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE depenses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE depenses_id_seq OWNED BY depenses.id;

CREATE TABLE devis (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "demandeDevisId" integer,
    "chantierId" integer,
    "createurId" integer,
    reference text NOT NULL,
    "dateCreation" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "versionCourante" integer DEFAULT 1 NOT NULL,
    statut "DevisStatut" DEFAULT 'BROUILLON'::"DevisStatut" NOT NULL,
    "tauxTVA" numeric(5,2) DEFAULT 20 NOT NULL,
    "totalHT" numeric(12,2) DEFAULT 0 NOT NULL,
    "totalTVA" numeric(12,2) DEFAULT 0 NOT NULL,
    "totalTTC" numeric(12,2) DEFAULT 0 NOT NULL,
    "coutTotal" numeric(12,2) DEFAULT 0 NOT NULL,
    profit numeric(12,2) DEFAULT 0 NOT NULL,
    "margePourcent" numeric(7,2) DEFAULT 0 NOT NULL,
    "dateEnvoi" timestamp(3) without time zone,
    "dateValidation" timestamp(3) without time zone,
    "modeValidation" "ModeValidation",
    notes text,
    "motifRefus" text,
    "signatureClientBase64" text,
    "signatureClientDate" timestamp(3) without time zone,
    "signatureConseillerBase64" text,
    "signatureConseillerDate" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "remisLe" timestamp(3) without time zone,
    "signaturePapierFichierId" integer,
    "signaturePapierLe" timestamp(3) without time zone,
    "signaturePapierParId" integer,
    "signaturePapierRejet" text,
    "codeVerification" text,
    "signataireNom" text,
    "signatureLatitude" numeric(9,6),
    "signatureLongitude" numeric(9,6)
);

CREATE SEQUENCE devis_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE devis_id_seq OWNED BY devis.id;

CREATE TABLE devis_liens_client (
    id integer NOT NULL,
    "devisId" integer NOT NULL,
    type "DevisLienType" NOT NULL,
    "tokenHash" text NOT NULL,
    "versionDevis" integer NOT NULL,
    canal "CanalEnvoi" DEFAULT 'EMAIL'::"CanalEnvoi" NOT NULL,
    destinataire text NOT NULL,
    statut "DevisLienStatut" DEFAULT 'ACTIF'::"DevisLienStatut" NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "otpCodeHash" text,
    "otpExpiresAt" timestamp(3) without time zone,
    "otpAttempts" integer DEFAULT 0 NOT NULL,
    "otpSentAt" timestamp(3) without time zone,
    "otpVerifiedAt" timestamp(3) without time zone,
    "usedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE devis_liens_client_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE devis_liens_client_id_seq OWNED BY devis_liens_client.id;

CREATE TABLE disponibilites_sous_traitant (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "dateDebut" timestamp(3) without time zone NOT NULL,
    "dateFin" timestamp(3) without time zone NOT NULL,
    disponible boolean DEFAULT true NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE disponibilites_sous_traitant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE disponibilites_sous_traitant_id_seq OWNED BY disponibilites_sous_traitant.id;

CREATE TABLE documents_chantier (
    id integer NOT NULL,
    "chantierId" integer NOT NULL,
    nom text NOT NULL,
    type text NOT NULL,
    url text,
    "fichierId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE documents_chantier_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE documents_chantier_id_seq OWNED BY documents_chantier.id;

CREATE TABLE envois_notification (
    id integer NOT NULL,
    "companyId" integer,
    canal text NOT NULL,
    destinataire text NOT NULL,
    evenement text,
    sujet text,
    contenu text NOT NULL,
    html text,
    statut text NOT NULL,
    erreur text,
    "fournisseurId" text,
    tentatives integer DEFAULT 1 NOT NULL,
    "ticketId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE envois_notification_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE envois_notification_id_seq OWNED BY envois_notification.id;

CREATE TABLE equipements (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    "logementId" integer,
    "clientId" integer,
    categorie text NOT NULL,
    marque text,
    modele text,
    "numeroSerie" text,
    reference text,
    localisation text,
    "dateInstallation" timestamp(3) without time zone,
    fournisseur text,
    "installateurId" integer,
    "mainteneurId" integer,
    "garantieDebut" timestamp(3) without time zone,
    "garantieFin" timestamp(3) without time zone,
    "dureeVieAnnees" integer,
    "conditionsEntretien" text,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE equipements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE equipements_id_seq OWNED BY equipements.id;

CREATE TABLE factures (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "devisId" integer NOT NULL,
    reference text,
    "typeFacture" "FactureType" DEFAULT 'FINALE'::"FactureType" NOT NULL,
    statut "FactureStatut" DEFAULT 'BROUILLON'::"FactureStatut" NOT NULL,
    "numeroSituation" integer,
    "avancementCumule" numeric(5,2),
    "factureOrigineId" integer,
    "dateEmission" timestamp(3) without time zone,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "dateEcheance" timestamp(3) without time zone,
    "tauxTVA" numeric(5,2) DEFAULT 20 NOT NULL,
    "montantHT" numeric(12,2) NOT NULL,
    "montantTVA" numeric(12,2) NOT NULL,
    "montantTTC" numeric(12,2) NOT NULL,
    "acomptePercent" numeric(5,2),
    "acompteMontant" numeric(12,2),
    "referenceDevis" text,
    "nomClient" text,
    "prenomClient" text,
    "emailClient" text,
    "telephoneClient" text,
    "adresseClient" text,
    "clientSiret" text,
    "clientTvaIntracom" text,
    "companyNom" text,
    "companyEmail" text,
    "companyTelephone" text,
    "companyAdresse" text,
    "companySiret" text,
    "companyIban" text,
    "companyBic" text,
    "lienPublicToken" text,
    "conditionsPaiement" text,
    "communicationPaiement" text,
    "notesLegales" text,
    "referencePaiement" text,
    "emailEnvoiClient" text,
    "dateEnvoiClient" timestamp(3) without time zone,
    "datePaiement" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE factures_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE factures_id_seq OWNED BY factures.id;

CREATE TABLE fichiers (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    cle text NOT NULL,
    nom text NOT NULL,
    mime text NOT NULL,
    taille integer NOT NULL,
    "chantierId" integer,
    "rapportId" integer,
    "savTicketId" integer,
    "uploadedById" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    sha256 text,
    latitude numeric(9,6),
    longitude numeric(9,6),
    "receptionId" integer,
    "depenseId" integer,
    "installationId" integer,
    "installationEtape" "InstallationEtape",
    "signalementId" integer,
    "savInterventionId" integer,
    "savPhase" text,
    legende text,
    "garantieId" integer,
    "reserveId" integer,
    "equipementId" integer,
    "ordreMaintenanceId" integer
);

CREATE SEQUENCE fichiers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE fichiers_id_seq OWNED BY fichiers.id;

CREATE TABLE fournisseurs (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "userId" integer,
    nom text NOT NULL,
    contact text,
    email text,
    telephone text,
    adresse text,
    "delaiLivraison" integer,
    conditions text,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE fournisseurs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE fournisseurs_id_seq OWNED BY fournisseurs.id;

CREATE TABLE garanties (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    type "GarantieType" NOT NULL,
    libelle text,
    "dateDebut" timestamp(3) without time zone NOT NULL,
    "dateFin" timestamp(3) without time zone NOT NULL,
    conditions text,
    "alerteNotifieeAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "equipementId" integer,
    "logementId" integer
);

CREATE SEQUENCE garanties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE garanties_id_seq OWNED BY garanties.id;

CREATE TABLE indisponibilites (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "userId" integer NOT NULL,
    debut timestamp(3) without time zone NOT NULL,
    fin timestamp(3) without time zone NOT NULL,
    type text DEFAULT 'CONGE'::text NOT NULL,
    motif text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE indisponibilites_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE indisponibilites_id_seq OWNED BY indisponibilites.id;

CREATE TABLE installations (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    reference text NOT NULL,
    "chantierId" integer NOT NULL,
    "devisId" integer,
    etape "InstallationEtape" DEFAULT 'DEVIS_SIGNE'::"InstallationEtape" NOT NULL,
    "sousTraitantId" integer,
    "noteAttribution" text,
    "dateSouhaitee" timestamp(3) without time zone,
    "dateProposee" timestamp(3) without time zone,
    "dateConfirmee" timestamp(3) without time zone,
    "codePv" text NOT NULL,
    "pvFichierId" integer,
    "pvSigneLe" timestamp(3) without time zone,
    "pvAVerifier" boolean DEFAULT false NOT NULL,
    "relanceLe" timestamp(3) without time zone,
    "clotureLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE installations_evenements (
    id integer NOT NULL,
    "installationId" integer NOT NULL,
    type text NOT NULL,
    message text NOT NULL,
    "userId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE installations_evenements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE installations_evenements_id_seq OWNED BY installations_evenements.id;

CREATE SEQUENCE installations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE installations_id_seq OWNED BY installations.id;

CREATE TABLE lignes_commande_fournisseur (
    id integer NOT NULL,
    "commandeFournisseurId" integer NOT NULL,
    "materiauId" integer,
    "materiauNom" text NOT NULL,
    quantite numeric(12,3) NOT NULL,
    "quantiteRecue" numeric(12,3) DEFAULT 0 NOT NULL,
    unite "Unite" DEFAULT 'PIECE'::"Unite" NOT NULL,
    "prixUnitaire" numeric(12,2) NOT NULL,
    "totalHT" numeric(12,2) NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE lignes_commande_fournisseur_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE lignes_commande_fournisseur_id_seq OWNED BY lignes_commande_fournisseur.id;

CREATE TABLE lignes_devis (
    id integer NOT NULL,
    "devisId" integer NOT NULL,
    "prestationId" integer,
    "materiauId" integer,
    "serviceMainOeuvreId" integer,
    description text,
    quantite numeric(12,3) NOT NULL,
    unite "Unite" DEFAULT 'M2'::"Unite" NOT NULL,
    dimension text,
    couleur text,
    finition text,
    "optionsChoisies" jsonb,
    "prixUnitaireVente" numeric(12,2) NOT NULL,
    "prixAchat" numeric(12,2) DEFAULT 0 NOT NULL,
    "mainOeuvre" numeric(12,2) DEFAULT 0 NOT NULL,
    "totalHT" numeric(12,2) DEFAULT 0 NOT NULL,
    "coutTotal" numeric(12,2) DEFAULT 0 NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE lignes_devis_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE lignes_devis_id_seq OWNED BY lignes_devis.id;

CREATE TABLE lignes_facture (
    id integer NOT NULL,
    "factureId" integer NOT NULL,
    description text NOT NULL,
    quantite numeric(12,3) DEFAULT 1 NOT NULL,
    unite text DEFAULT 'UNITE'::text NOT NULL,
    "prixUnitaireHT" numeric(12,2) NOT NULL,
    "tauxTVA" numeric(5,2) DEFAULT 20 NOT NULL,
    "montantHT" numeric(12,2) NOT NULL,
    "montantTVA" numeric(12,2) NOT NULL,
    "montantTTC" numeric(12,2) NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE lignes_facture_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE lignes_facture_id_seq OWNED BY lignes_facture.id;

CREATE TABLE logements (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    batiment text DEFAULT ''::text NOT NULL,
    etage text,
    numero text NOT NULL,
    type text,
    surface numeric(8,2),
    "partieCommune" boolean DEFAULT false NOT NULL,
    "clientId" integer,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE logements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE logements_id_seq OWNED BY logements.id;

CREATE TABLE materiaux (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "fournisseurId" integer,
    nom text NOT NULL,
    couleur text,
    finition text,
    unite "Unite" DEFAULT 'PIECE'::"Unite" NOT NULL,
    "prixAchatFixe" numeric(12,2) NOT NULL,
    "stockActuel" numeric(12,3) DEFAULT 0 NOT NULL,
    "stockMinimum" numeric(12,3) DEFAULT 0 NOT NULL,
    "dateMaj" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE materiaux_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE materiaux_id_seq OWNED BY materiaux.id;

CREATE TABLE messages_chat (
    id integer NOT NULL,
    "sessionId" integer NOT NULL,
    "userId" integer,
    role text NOT NULL,
    contenu text NOT NULL,
    "nlpResultat" jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE messages_chat_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE messages_chat_id_seq OWNED BY messages_chat.id;

CREATE TABLE missions_historique (
    id integer NOT NULL,
    "missionId" integer NOT NULL,
    statut "MissionStatut" NOT NULL,
    commentaire text,
    "userId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE missions_historique_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE missions_historique_id_seq OWNED BY missions_historique.id;

CREATE TABLE missions_sous_traitance (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "ticketId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    statut "MissionStatut" DEFAULT 'A_TRANSMETTRE'::"MissionStatut" NOT NULL,
    instructions text,
    "transmiseAt" timestamp(3) without time zone,
    "reponseAvant" timestamp(3) without time zone,
    "relanceNotifieeAt" timestamp(3) without time zone,
    "accepteeAt" timestamp(3) without time zone,
    "refusMotif" text,
    "technicienNom" text,
    "technicienTelephone" text,
    "creneauDebut" timestamp(3) without time zone,
    "creneauFin" timestamp(3) without time zone,
    "creneauValideAt" timestamp(3) without time zone,
    "interventionId" integer,
    "compteRendu" text,
    "crSoumisAt" timestamp(3) without time zone,
    "repriseMotif" text,
    "nbReprises" integer DEFAULT 0 NOT NULL,
    "valideeAt" timestamp(3) without time zone,
    "valideParId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE missions_sous_traitance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE missions_sous_traitance_id_seq OWNED BY missions_sous_traitance.id;

CREATE TABLE modeles_message (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    code text NOT NULL,
    sujet text,
    corps text NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE modeles_message_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE modeles_message_id_seq OWNED BY modeles_message.id;

CREATE TABLE mouvements_stock (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "materiauId" integer NOT NULL,
    "userId" integer,
    type "TypeMouvementStock" NOT NULL,
    quantite numeric(12,3) NOT NULL,
    "stockAvant" numeric(12,3) NOT NULL,
    "stockApres" numeric(12,3) NOT NULL,
    motif text,
    reference text,
    "chantierId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE mouvements_stock_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE mouvements_stock_id_seq OWNED BY mouvements_stock.id;

CREATE TABLE notations_sous_traitant (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "chantierId" integer,
    "noteQualite" integer NOT NULL,
    "noteDelai" integer NOT NULL,
    "noteCommunication" integer NOT NULL,
    "noteGlobale" numeric(3,2) NOT NULL,
    commentaire text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE notations_sous_traitant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE notations_sous_traitant_id_seq OWNED BY notations_sous_traitant.id;

CREATE TABLE notifications (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "userId" integer NOT NULL,
    type text NOT NULL,
    niveau "NiveauNotification" DEFAULT 'INFO'::"NiveauNotification" NOT NULL,
    titre text NOT NULL,
    message text NOT NULL,
    lien text,
    "lueAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE notifications_id_seq OWNED BY notifications.id;

CREATE TABLE options_prestations (
    id integer NOT NULL,
    "prestationId" integer NOT NULL,
    nom text NOT NULL,
    description text,
    obligatoire boolean DEFAULT false NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE options_prestations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE options_prestations_id_seq OWNED BY options_prestations.id;

CREATE TABLE ordres_maintenance (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    reference text NOT NULL,
    "planId" integer NOT NULL,
    "equipementId" integer NOT NULL,
    echeance timestamp(3) without time zone NOT NULL,
    statut "OrdreStatut" DEFAULT 'A_VALIDER'::"OrdreStatut" NOT NULL,
    debut timestamp(3) without time zone,
    fin timestamp(3) without time zone,
    "technicienId" integer,
    "sousTraitantId" integer,
    checklist jsonb DEFAULT '[]'::jsonb NOT NULL,
    releves text,
    rapport text,
    "realiseAt" timestamp(3) without time zone,
    motif text,
    "nbReports" integer DEFAULT 0 NOT NULL,
    "rappelEnvoyeAt" timestamp(3) without time zone,
    "retardNotifieAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE ordres_maintenance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE ordres_maintenance_id_seq OWNED BY ordres_maintenance.id;

CREATE TABLE paiements_sous_traitant (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "contratId" integer,
    "montantHT" numeric(12,2) NOT NULL,
    "montantTTC" numeric(12,2) NOT NULL,
    "datePaiement" timestamp(3) without time zone NOT NULL,
    "modePaiement" "ModePaiement" NOT NULL,
    statut "PaiementStatut" DEFAULT 'REGLE'::"PaiementStatut" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE paiements_sous_traitant_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE paiements_sous_traitant_id_seq OWNED BY paiements_sous_traitant.id;

CREATE TABLE photos_avancement (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    "tacheId" integer NOT NULL,
    "checklistItemId" integer,
    "auteurId" integer NOT NULL,
    date date NOT NULL,
    moment "PhotoMoment" NOT NULL,
    commentaire text,
    statut "PhotoAvancementStatut" DEFAULT 'EN_ATTENTE'::"PhotoAvancementStatut" NOT NULL,
    "motifMasquage" text,
    "valideParId" integer,
    "valideLe" timestamp(3) without time zone,
    "fichierId" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE photos_avancement_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE photos_avancement_id_seq OWNED BY photos_avancement.id;

CREATE TABLE plans_maintenance (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "equipementId" integer NOT NULL,
    libelle text NOT NULL,
    "periodiciteMois" integer NOT NULL,
    "prochaineEcheance" timestamp(3) without time zone NOT NULL,
    "dureeEstimeeMinutes" integer DEFAULT 60 NOT NULL,
    checklist text[] DEFAULT ARRAY[]::text[],
    "sousTraitantId" integer,
    "technicienId" integer,
    "contratReference" text,
    "contratFin" timestamp(3) without time zone,
    "delaiPrevenanceJours" integer DEFAULT 15 NOT NULL,
    "toleranceJours" integer DEFAULT 7 NOT NULL,
    "validationRequise" boolean DEFAULT true NOT NULL,
    statut "PlanStatut" DEFAULT 'ACTIF'::"PlanStatut" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE plans_maintenance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE plans_maintenance_id_seq OWNED BY plans_maintenance.id;

CREATE TABLE pointages (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "sousTraitantId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    "tacheId" integer,
    date date NOT NULL,
    heures numeric(4,2) NOT NULL,
    commentaire text,
    statut "PointageStatut" DEFAULT 'SOUMIS'::"PointageStatut" NOT NULL,
    "motifRefus" text,
    "saisiParId" integer,
    "valideParId" integer,
    "valideLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE pointages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE pointages_id_seq OWNED BY pointages.id;

CREATE TABLE prestations (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "categorieId" integer NOT NULL,
    "sousCategorieId" integer,
    nom text NOT NULL,
    description text,
    unite "Unite" DEFAULT 'M2'::"Unite" NOT NULL,
    "prixVenteMin" numeric(12,2) NOT NULL,
    "prixVenteMax" numeric(12,2) NOT NULL,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE prestations_compositions (
    id integer NOT NULL,
    "prestationId" integer NOT NULL,
    "materiauId" integer,
    "serviceMainOeuvreId" integer,
    "quantiteParUnite" numeric(12,4) DEFAULT 1 NOT NULL
);

CREATE SEQUENCE prestations_compositions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE prestations_compositions_id_seq OWNED BY prestations_compositions.id;

CREATE SEQUENCE prestations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE prestations_id_seq OWNED BY prestations.id;

CREATE TABLE prix_references (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "prestationId" integer,
    "materiauId" integer,
    type "TypePrix" DEFAULT 'VENTE'::"TypePrix" NOT NULL,
    unite "Unite" NOT NULL,
    "prixMin" numeric(12,2) NOT NULL,
    "prixMax" numeric(12,2) NOT NULL,
    source text,
    "importeParId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE prix_references_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE prix_references_id_seq OWNED BY prix_references.id;

CREATE TABLE rag_documents (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    titre text NOT NULL,
    categorie text NOT NULL,
    contenu text NOT NULL,
    actif boolean DEFAULT true NOT NULL,
    priorite integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE rag_documents_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE rag_documents_id_seq OWNED BY rag_documents.id;

CREATE TABLE rapports_chantier (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    "tacheId" integer,
    "auteurId" integer NOT NULL,
    contenu text NOT NULL,
    avancement integer,
    statut "RapportStatut" DEFAULT 'SOUMIS'::"RapportStatut" NOT NULL,
    "commentaireValidation" text,
    "valideParId" integer,
    "valideLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE rapports_chantier_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE rapports_chantier_id_seq OWNED BY rapports_chantier.id;

CREATE TABLE receptions (
    id integer NOT NULL,
    "commandeFournisseurId" integer NOT NULL,
    "userId" integer,
    "dateReception" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "statutControle" "ReceptionControle" DEFAULT 'SANS_ECART'::"ReceptionControle" NOT NULL,
    "motifRefus" text,
    "controleParId" integer,
    "controleLe" timestamp(3) without time zone
);

CREATE TABLE receptions_ecarts (
    id integer NOT NULL,
    "receptionId" integer NOT NULL,
    type "EcartType" NOT NULL,
    "ligneCommandeId" integer,
    libelle text NOT NULL,
    quantite numeric(12,3),
    commentaire text
);

CREATE SEQUENCE receptions_ecarts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE receptions_ecarts_id_seq OWNED BY receptions_ecarts.id;

CREATE SEQUENCE receptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE receptions_id_seq OWNED BY receptions.id;

CREATE TABLE receptions_lignes (
    id integer NOT NULL,
    "receptionId" integer NOT NULL,
    "ligneCommandeId" integer NOT NULL,
    quantite numeric(12,3) NOT NULL
);

CREATE SEQUENCE receptions_lignes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE receptions_lignes_id_seq OWNED BY receptions_lignes.id;

CREATE TABLE reference_counters (
    "companyId" integer NOT NULL,
    prefix text NOT NULL,
    year integer NOT NULL,
    value integer DEFAULT 0 NOT NULL
);

CREATE TABLE relances (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    type "RelanceType" NOT NULL,
    "devisId" integer,
    "factureId" integer,
    niveau integer NOT NULL,
    automatique boolean DEFAULT true NOT NULL,
    destinataire text NOT NULL,
    "emailEnvoye" boolean NOT NULL,
    "userId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE relances_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE relances_id_seq OWNED BY relances.id;

CREATE TABLE reserves (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    description text NOT NULL,
    localisation text,
    origine text DEFAULT 'RECEPTION'::text NOT NULL,
    "dateConstat" timestamp(3) without time zone NOT NULL,
    "dateEcheance" timestamp(3) without time zone,
    statut "ReserveStatut" DEFAULT 'OUVERTE'::"ReserveStatut" NOT NULL,
    "responsableId" integer,
    "sousTraitantId" integer,
    "dateLevee" timestamp(3) without time zone,
    "commentaireLevee" text,
    "leveeParId" integer,
    "retardNotifieAt" timestamp(3) without time zone,
    "createdById" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "logementId" integer
);

CREATE SEQUENCE reserves_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE reserves_id_seq OWNED BY reserves.id;

CREATE TABLE retours_client (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "chantierId" integer NOT NULL,
    "tacheId" integer,
    "photoId" integer,
    type "RetourClientType" NOT NULL,
    message text NOT NULL,
    statut "RetourClientStatut" DEFAULT 'OUVERT'::"RetourClientStatut" NOT NULL,
    reponse text,
    "reponduParId" integer,
    "reponduLe" timestamp(3) without time zone,
    "traiteParId" integer,
    "traiteLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE retours_client_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE retours_client_id_seq OWNED BY retours_client.id;

CREATE TABLE sav_enquetes (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "ticketId" integer NOT NULL,
    "tokenHash" text NOT NULL,
    "envoyeeAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "reponduAt" timestamp(3) without time zone,
    note integer,
    commentaire text
);

CREATE SEQUENCE sav_enquetes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sav_enquetes_id_seq OWNED BY sav_enquetes.id;

CREATE TABLE sav_interventions (
    id integer NOT NULL,
    "ticketId" integer NOT NULL,
    "technicienId" integer,
    debut timestamp(3) without time zone NOT NULL,
    fin timestamp(3) without time zone NOT NULL,
    statut "SavInterventionStatut" DEFAULT 'PLANIFIEE'::"SavInterventionStatut" NOT NULL,
    consignes text,
    diagnostic text,
    travaux text,
    "piecesUtilisees" text,
    motif text,
    "nbReports" integer DEFAULT 0 NOT NULL,
    "demarreeAt" timestamp(3) without time zone,
    "realiseeAt" timestamp(3) without time zone,
    "createdById" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "signatureClientBase64" text,
    "signataireNom" text,
    "signeeAt" timestamp(3) without time zone,
    "clientAccepte" boolean,
    "reservesClient" text
);

CREATE SEQUENCE sav_interventions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sav_interventions_id_seq OWNED BY sav_interventions.id;

CREATE TABLE sav_ticket_historique (
    id integer NOT NULL,
    "ticketId" integer NOT NULL,
    statut "SavTicketStatut" NOT NULL,
    "userId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE sav_ticket_historique_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sav_ticket_historique_id_seq OWNED BY sav_ticket_historique.id;

CREATE TABLE sav_ticket_notes (
    id integer NOT NULL,
    "ticketId" integer NOT NULL,
    "userId" integer,
    contenu text NOT NULL,
    "visibleClient" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE sav_ticket_notes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sav_ticket_notes_id_seq OWNED BY sav_ticket_notes.id;

CREATE TABLE sav_tickets (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "devisId" integer,
    "factureId" integer,
    "chantierId" integer,
    "createurId" integer,
    origine text DEFAULT 'INTERNE'::text NOT NULL,
    "assignedToId" integer,
    reference text NOT NULL,
    titre text NOT NULL,
    description text NOT NULL,
    statut "SavTicketStatut" DEFAULT 'OUVERT'::"SavTicketStatut" NOT NULL,
    priorite "SavTicketPriorite" DEFAULT 'NORMALE'::"SavTicketPriorite" NOT NULL,
    categorie "SavTicketCategorie" DEFAULT 'AUTRE'::"SavTicketCategorie" NOT NULL,
    "dateEcheance" timestamp(3) without time zone,
    "dateResolution" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "retardNotifieAt" timestamp(3) without time zone,
    "clientProduitId" integer,
    "sousTraitantId" integer,
    "garantieId" integer,
    "garantieDecision" text,
    "garantieMotif" text,
    "garantieDecideParId" integer,
    "garantieDecideAt" timestamp(3) without time zone,
    "competenceRequise" text,
    "equipementId" integer,
    "logementId" integer,
    "ordreMaintenanceId" integer
);

CREATE SEQUENCE sav_tickets_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sav_tickets_id_seq OWNED BY sav_tickets.id;

CREATE TABLE services_main_oeuvre (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    nom text NOT NULL,
    unite "Unite" DEFAULT 'M2'::"Unite" NOT NULL,
    "prixUnitaire" numeric(12,2) NOT NULL,
    "productiviteJour" numeric(10,2),
    "coutJournalier" numeric(12,2),
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE services_main_oeuvre_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE services_main_oeuvre_id_seq OWNED BY services_main_oeuvre.id;

CREATE TABLE sessions_mobile (
    id integer NOT NULL,
    "userId" integer NOT NULL,
    "tokenHash" text NOT NULL,
    "tokenVersion" integer NOT NULL,
    appareil text,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE sessions_mobile_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sessions_mobile_id_seq OWNED BY sessions_mobile.id;

CREATE TABLE signalements (
    id integer NOT NULL,
    "installationId" integer NOT NULL,
    type "SignalementType" NOT NULL,
    description text NOT NULL,
    statut "SignalementStatut" DEFAULT 'OUVERT'::"SignalementStatut" NOT NULL,
    "savDemande" boolean DEFAULT false NOT NULL,
    "savTicketId" integer,
    "auteurId" integer,
    "traiteLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE signalements_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE signalements_id_seq OWNED BY signalements.id;

CREATE TABLE sous_categories (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "categorieId" integer NOT NULL,
    nom text NOT NULL,
    description text,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE sous_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sous_categories_id_seq OWNED BY sous_categories.id;

CREATE TABLE sous_traitants (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "userId" integer,
    nom text NOT NULL,
    contact text,
    siret text,
    email text,
    telephone text,
    adresse text,
    specialite text,
    statut "SousTraitantStatut" DEFAULT 'ACTIF'::"SousTraitantStatut" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    installateur boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE sous_traitants_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE sous_traitants_id_seq OWNED BY sous_traitants.id;

CREATE TABLE taches (
    id integer NOT NULL,
    "chantierId" integer NOT NULL,
    libelle text NOT NULL,
    description text,
    statut "TacheStatut" DEFAULT 'A_FAIRE'::"TacheStatut" NOT NULL,
    "dateDebut" timestamp(3) without time zone,
    "dateFin" timestamp(3) without time zone,
    avancement integer DEFAULT 0 NOT NULL,
    commentaire text,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE taches_checklist (
    id integer NOT NULL,
    "tacheId" integer NOT NULL,
    libelle text NOT NULL,
    fait boolean DEFAULT false NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "faitLe" timestamp(3) without time zone,
    "faitParId" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE taches_checklist_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE taches_checklist_id_seq OWNED BY taches_checklist.id;

CREATE TABLE taches_commentaires (
    id integer NOT NULL,
    "tacheId" integer NOT NULL,
    "auteurId" integer,
    texte text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE taches_commentaires_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE taches_commentaires_id_seq OWNED BY taches_commentaires.id;

CREATE SEQUENCE taches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE taches_id_seq OWNED BY taches.id;

CREATE TABLE types_projet (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    nom text NOT NULL,
    description text,
    actif boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE types_projet_categories (
    "typeProjetId" integer NOT NULL,
    "categorieId" integer NOT NULL,
    ordre integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE types_projet_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE types_projet_id_seq OWNED BY types_projet.id;

CREATE TABLE users (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    nom text NOT NULL,
    prenom text NOT NULL,
    email text NOT NULL,
    password text NOT NULL,
    role "Role" NOT NULL,
    telephone text,
    actif boolean DEFAULT true NOT NULL,
    "mustChangePassword" boolean DEFAULT true NOT NULL,
    "signatureBase64" text,
    "signatureUpdatedAt" timestamp(3) without time zone,
    "tokenVersion" integer DEFAULT 0 NOT NULL,
    "resetCodeHash" text,
    "resetCodeExpiresAt" timestamp(3) without time zone,
    "resetCodeAttempts" integer DEFAULT 0 NOT NULL,
    "lastLoginAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    competences text[] DEFAULT ARRAY[]::text[],
    habilitations text[] DEFAULT ARRAY[]::text[],
    zones text[] DEFAULT ARRAY[]::text[]
);

CREATE SEQUENCE users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE users_id_seq OWNED BY users.id;

CREATE TABLE versions_devis (
    id integer NOT NULL,
    "devisId" integer NOT NULL,
    "auteurId" integer,
    "numeroVersion" integer NOT NULL,
    justification text,
    "snapshotLignes" jsonb,
    "totalHT" numeric(12,2) DEFAULT 0 NOT NULL,
    "totalTTC" numeric(12,2) DEFAULT 0 NOT NULL,
    profit numeric(12,2) DEFAULT 0 NOT NULL,
    "margePourcent" numeric(7,2) DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE versions_devis_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE versions_devis_id_seq OWNED BY versions_devis.id;

CREATE TABLE visites (
    id integer NOT NULL,
    "companyId" integer NOT NULL,
    "commercialId" integer NOT NULL,
    "clientId" integer NOT NULL,
    "demandeDevisId" integer,
    "dateHeure" timestamp(3) without time zone NOT NULL,
    "dureeMinutes" integer DEFAULT 60 NOT NULL,
    adresse text,
    objet text,
    statut "VisiteStatut" DEFAULT 'PREVUE'::"VisiteStatut" NOT NULL,
    "compteRendu" text,
    "motifAnnulation" text,
    "rappelEnvoyeLe" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE SEQUENCE visites_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE visites_id_seq OWNED BY visites.id;

ALTER TABLE ONLY affectations_taches ALTER COLUMN id SET DEFAULT nextval('affectations_taches_id_seq'::regclass);

ALTER TABLE ONLY appareils_push ALTER COLUMN id SET DEFAULT nextval('appareils_push_id_seq'::regclass);

ALTER TABLE ONLY assistant_erreurs ALTER COLUMN id SET DEFAULT nextval('assistant_erreurs_id_seq'::regclass);

ALTER TABLE ONLY assistant_feedbacks ALTER COLUMN id SET DEFAULT nextval('assistant_feedbacks_id_seq'::regclass);

ALTER TABLE ONLY assurances_sous_traitant ALTER COLUMN id SET DEFAULT nextval('assurances_sous_traitant_id_seq'::regclass);

ALTER TABLE ONLY audit_logs ALTER COLUMN id SET DEFAULT nextval('audit_logs_id_seq'::regclass);

ALTER TABLE ONLY categories_prestations ALTER COLUMN id SET DEFAULT nextval('categories_prestations_id_seq'::regclass);

ALTER TABLE ONLY chantiers ALTER COLUMN id SET DEFAULT nextval('chantiers_id_seq'::regclass);

ALTER TABLE ONLY chat_sessions ALTER COLUMN id SET DEFAULT nextval('chat_sessions_id_seq'::regclass);

ALTER TABLE ONLY choix_options ALTER COLUMN id SET DEFAULT nextval('choix_options_id_seq'::regclass);

ALTER TABLE ONLY choix_options_compositions ALTER COLUMN id SET DEFAULT nextval('choix_options_compositions_id_seq'::regclass);

ALTER TABLE ONLY cles_idempotence ALTER COLUMN id SET DEFAULT nextval('cles_idempotence_id_seq'::regclass);

ALTER TABLE ONLY client_espace_liens ALTER COLUMN id SET DEFAULT nextval('client_espace_liens_id_seq'::regclass);

ALTER TABLE ONLY client_produits ALTER COLUMN id SET DEFAULT nextval('client_produits_id_seq'::regclass);

ALTER TABLE ONLY clients ALTER COLUMN id SET DEFAULT nextval('clients_id_seq'::regclass);

ALTER TABLE ONLY commandes_fournisseur ALTER COLUMN id SET DEFAULT nextval('commandes_fournisseur_id_seq'::regclass);

ALTER TABLE ONLY companies ALTER COLUMN id SET DEFAULT nextval('companies_id_seq'::regclass);

ALTER TABLE ONLY contrats_sous_traitant ALTER COLUMN id SET DEFAULT nextval('contrats_sous_traitant_id_seq'::regclass);

ALTER TABLE ONLY demandes_devis ALTER COLUMN id SET DEFAULT nextval('demandes_devis_id_seq'::regclass);

ALTER TABLE ONLY demandes_devis_fichiers ALTER COLUMN id SET DEFAULT nextval('demandes_devis_fichiers_id_seq'::regclass);

ALTER TABLE ONLY demo_requests ALTER COLUMN id SET DEFAULT nextval('demo_requests_id_seq'::regclass);

ALTER TABLE ONLY depenses ALTER COLUMN id SET DEFAULT nextval('depenses_id_seq'::regclass);

ALTER TABLE ONLY devis ALTER COLUMN id SET DEFAULT nextval('devis_id_seq'::regclass);

ALTER TABLE ONLY devis_liens_client ALTER COLUMN id SET DEFAULT nextval('devis_liens_client_id_seq'::regclass);

ALTER TABLE ONLY disponibilites_sous_traitant ALTER COLUMN id SET DEFAULT nextval('disponibilites_sous_traitant_id_seq'::regclass);

ALTER TABLE ONLY documents_chantier ALTER COLUMN id SET DEFAULT nextval('documents_chantier_id_seq'::regclass);

ALTER TABLE ONLY envois_notification ALTER COLUMN id SET DEFAULT nextval('envois_notification_id_seq'::regclass);

ALTER TABLE ONLY equipements ALTER COLUMN id SET DEFAULT nextval('equipements_id_seq'::regclass);

ALTER TABLE ONLY factures ALTER COLUMN id SET DEFAULT nextval('factures_id_seq'::regclass);

ALTER TABLE ONLY fichiers ALTER COLUMN id SET DEFAULT nextval('fichiers_id_seq'::regclass);

ALTER TABLE ONLY fournisseurs ALTER COLUMN id SET DEFAULT nextval('fournisseurs_id_seq'::regclass);

ALTER TABLE ONLY garanties ALTER COLUMN id SET DEFAULT nextval('garanties_id_seq'::regclass);

ALTER TABLE ONLY indisponibilites ALTER COLUMN id SET DEFAULT nextval('indisponibilites_id_seq'::regclass);

ALTER TABLE ONLY installations ALTER COLUMN id SET DEFAULT nextval('installations_id_seq'::regclass);

ALTER TABLE ONLY installations_evenements ALTER COLUMN id SET DEFAULT nextval('installations_evenements_id_seq'::regclass);

ALTER TABLE ONLY lignes_commande_fournisseur ALTER COLUMN id SET DEFAULT nextval('lignes_commande_fournisseur_id_seq'::regclass);

ALTER TABLE ONLY lignes_devis ALTER COLUMN id SET DEFAULT nextval('lignes_devis_id_seq'::regclass);

ALTER TABLE ONLY lignes_facture ALTER COLUMN id SET DEFAULT nextval('lignes_facture_id_seq'::regclass);

ALTER TABLE ONLY logements ALTER COLUMN id SET DEFAULT nextval('logements_id_seq'::regclass);

ALTER TABLE ONLY materiaux ALTER COLUMN id SET DEFAULT nextval('materiaux_id_seq'::regclass);

ALTER TABLE ONLY messages_chat ALTER COLUMN id SET DEFAULT nextval('messages_chat_id_seq'::regclass);

ALTER TABLE ONLY missions_historique ALTER COLUMN id SET DEFAULT nextval('missions_historique_id_seq'::regclass);

ALTER TABLE ONLY missions_sous_traitance ALTER COLUMN id SET DEFAULT nextval('missions_sous_traitance_id_seq'::regclass);

ALTER TABLE ONLY modeles_message ALTER COLUMN id SET DEFAULT nextval('modeles_message_id_seq'::regclass);

ALTER TABLE ONLY mouvements_stock ALTER COLUMN id SET DEFAULT nextval('mouvements_stock_id_seq'::regclass);

ALTER TABLE ONLY notations_sous_traitant ALTER COLUMN id SET DEFAULT nextval('notations_sous_traitant_id_seq'::regclass);

ALTER TABLE ONLY notifications ALTER COLUMN id SET DEFAULT nextval('notifications_id_seq'::regclass);

ALTER TABLE ONLY options_prestations ALTER COLUMN id SET DEFAULT nextval('options_prestations_id_seq'::regclass);

ALTER TABLE ONLY ordres_maintenance ALTER COLUMN id SET DEFAULT nextval('ordres_maintenance_id_seq'::regclass);

ALTER TABLE ONLY paiements_sous_traitant ALTER COLUMN id SET DEFAULT nextval('paiements_sous_traitant_id_seq'::regclass);

ALTER TABLE ONLY photos_avancement ALTER COLUMN id SET DEFAULT nextval('photos_avancement_id_seq'::regclass);

ALTER TABLE ONLY plans_maintenance ALTER COLUMN id SET DEFAULT nextval('plans_maintenance_id_seq'::regclass);

ALTER TABLE ONLY pointages ALTER COLUMN id SET DEFAULT nextval('pointages_id_seq'::regclass);

ALTER TABLE ONLY prestations ALTER COLUMN id SET DEFAULT nextval('prestations_id_seq'::regclass);

ALTER TABLE ONLY prestations_compositions ALTER COLUMN id SET DEFAULT nextval('prestations_compositions_id_seq'::regclass);

ALTER TABLE ONLY prix_references ALTER COLUMN id SET DEFAULT nextval('prix_references_id_seq'::regclass);

ALTER TABLE ONLY rag_documents ALTER COLUMN id SET DEFAULT nextval('rag_documents_id_seq'::regclass);

ALTER TABLE ONLY rapports_chantier ALTER COLUMN id SET DEFAULT nextval('rapports_chantier_id_seq'::regclass);

ALTER TABLE ONLY receptions ALTER COLUMN id SET DEFAULT nextval('receptions_id_seq'::regclass);

ALTER TABLE ONLY receptions_ecarts ALTER COLUMN id SET DEFAULT nextval('receptions_ecarts_id_seq'::regclass);

ALTER TABLE ONLY receptions_lignes ALTER COLUMN id SET DEFAULT nextval('receptions_lignes_id_seq'::regclass);

ALTER TABLE ONLY relances ALTER COLUMN id SET DEFAULT nextval('relances_id_seq'::regclass);

ALTER TABLE ONLY reserves ALTER COLUMN id SET DEFAULT nextval('reserves_id_seq'::regclass);

ALTER TABLE ONLY retours_client ALTER COLUMN id SET DEFAULT nextval('retours_client_id_seq'::regclass);

ALTER TABLE ONLY sav_enquetes ALTER COLUMN id SET DEFAULT nextval('sav_enquetes_id_seq'::regclass);

ALTER TABLE ONLY sav_interventions ALTER COLUMN id SET DEFAULT nextval('sav_interventions_id_seq'::regclass);

ALTER TABLE ONLY sav_ticket_historique ALTER COLUMN id SET DEFAULT nextval('sav_ticket_historique_id_seq'::regclass);

ALTER TABLE ONLY sav_ticket_notes ALTER COLUMN id SET DEFAULT nextval('sav_ticket_notes_id_seq'::regclass);

ALTER TABLE ONLY sav_tickets ALTER COLUMN id SET DEFAULT nextval('sav_tickets_id_seq'::regclass);

ALTER TABLE ONLY services_main_oeuvre ALTER COLUMN id SET DEFAULT nextval('services_main_oeuvre_id_seq'::regclass);

ALTER TABLE ONLY sessions_mobile ALTER COLUMN id SET DEFAULT nextval('sessions_mobile_id_seq'::regclass);

ALTER TABLE ONLY signalements ALTER COLUMN id SET DEFAULT nextval('signalements_id_seq'::regclass);

ALTER TABLE ONLY sous_categories ALTER COLUMN id SET DEFAULT nextval('sous_categories_id_seq'::regclass);

ALTER TABLE ONLY sous_traitants ALTER COLUMN id SET DEFAULT nextval('sous_traitants_id_seq'::regclass);

ALTER TABLE ONLY taches ALTER COLUMN id SET DEFAULT nextval('taches_id_seq'::regclass);

ALTER TABLE ONLY taches_checklist ALTER COLUMN id SET DEFAULT nextval('taches_checklist_id_seq'::regclass);

ALTER TABLE ONLY taches_commentaires ALTER COLUMN id SET DEFAULT nextval('taches_commentaires_id_seq'::regclass);

ALTER TABLE ONLY types_projet ALTER COLUMN id SET DEFAULT nextval('types_projet_id_seq'::regclass);

ALTER TABLE ONLY users ALTER COLUMN id SET DEFAULT nextval('users_id_seq'::regclass);

ALTER TABLE ONLY versions_devis ALTER COLUMN id SET DEFAULT nextval('versions_devis_id_seq'::regclass);

ALTER TABLE ONLY visites ALTER COLUMN id SET DEFAULT nextval('visites_id_seq'::regclass);

ALTER TABLE ONLY affectations_taches
    ADD CONSTRAINT affectations_taches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY appareils_push
    ADD CONSTRAINT appareils_push_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assistant_erreurs
    ADD CONSTRAINT assistant_erreurs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assistant_feedbacks
    ADD CONSTRAINT assistant_feedbacks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assurances_sous_traitant
    ADD CONSTRAINT assurances_sous_traitant_pkey PRIMARY KEY (id);

ALTER TABLE ONLY audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY categories_prestations
    ADD CONSTRAINT categories_prestations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY chantiers
    ADD CONSTRAINT chantiers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY chantiers_sous_traitants
    ADD CONSTRAINT chantiers_sous_traitants_pkey PRIMARY KEY ("chantierId", "userId");

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT chat_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY choix_options_compositions
    ADD CONSTRAINT choix_options_compositions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY choix_options
    ADD CONSTRAINT choix_options_pkey PRIMARY KEY (id);

ALTER TABLE ONLY cles_idempotence
    ADD CONSTRAINT cles_idempotence_pkey PRIMARY KEY (id);

ALTER TABLE ONLY client_espace_liens
    ADD CONSTRAINT client_espace_liens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY client_produits
    ADD CONSTRAINT client_produits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY clients_types_projet
    ADD CONSTRAINT clients_types_projet_pkey PRIMARY KEY ("clientId", "typeProjetId");

ALTER TABLE ONLY commandes_fournisseur
    ADD CONSTRAINT commandes_fournisseur_pkey PRIMARY KEY (id);

ALTER TABLE ONLY companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);

ALTER TABLE ONLY contrats_sous_traitant
    ADD CONSTRAINT contrats_sous_traitant_pkey PRIMARY KEY (id);

ALTER TABLE ONLY demandes_devis_fichiers
    ADD CONSTRAINT demandes_devis_fichiers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY demandes_devis
    ADD CONSTRAINT demandes_devis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY demo_requests
    ADD CONSTRAINT demo_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY depenses
    ADD CONSTRAINT depenses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY devis_liens_client
    ADD CONSTRAINT devis_liens_client_pkey PRIMARY KEY (id);

ALTER TABLE ONLY devis
    ADD CONSTRAINT devis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY disponibilites_sous_traitant
    ADD CONSTRAINT disponibilites_sous_traitant_pkey PRIMARY KEY (id);

ALTER TABLE ONLY documents_chantier
    ADD CONSTRAINT documents_chantier_pkey PRIMARY KEY (id);

ALTER TABLE ONLY envois_notification
    ADD CONSTRAINT envois_notification_pkey PRIMARY KEY (id);

ALTER TABLE ONLY equipements
    ADD CONSTRAINT equipements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY factures
    ADD CONSTRAINT factures_pkey PRIMARY KEY (id);

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT fichiers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY fournisseurs
    ADD CONSTRAINT fournisseurs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY garanties
    ADD CONSTRAINT garanties_pkey PRIMARY KEY (id);

ALTER TABLE ONLY indisponibilites
    ADD CONSTRAINT indisponibilites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY installations_evenements
    ADD CONSTRAINT installations_evenements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY installations
    ADD CONSTRAINT installations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lignes_commande_fournisseur
    ADD CONSTRAINT lignes_commande_fournisseur_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lignes_devis
    ADD CONSTRAINT lignes_devis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY lignes_facture
    ADD CONSTRAINT lignes_facture_pkey PRIMARY KEY (id);

ALTER TABLE ONLY logements
    ADD CONSTRAINT logements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY materiaux
    ADD CONSTRAINT materiaux_pkey PRIMARY KEY (id);

ALTER TABLE ONLY messages_chat
    ADD CONSTRAINT messages_chat_pkey PRIMARY KEY (id);

ALTER TABLE ONLY missions_historique
    ADD CONSTRAINT missions_historique_pkey PRIMARY KEY (id);

ALTER TABLE ONLY missions_sous_traitance
    ADD CONSTRAINT missions_sous_traitance_pkey PRIMARY KEY (id);

ALTER TABLE ONLY modeles_message
    ADD CONSTRAINT modeles_message_pkey PRIMARY KEY (id);

ALTER TABLE ONLY mouvements_stock
    ADD CONSTRAINT mouvements_stock_pkey PRIMARY KEY (id);

ALTER TABLE ONLY notations_sous_traitant
    ADD CONSTRAINT notations_sous_traitant_pkey PRIMARY KEY (id);

ALTER TABLE ONLY notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY options_prestations
    ADD CONSTRAINT options_prestations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT ordres_maintenance_pkey PRIMARY KEY (id);

ALTER TABLE ONLY paiements_sous_traitant
    ADD CONSTRAINT paiements_sous_traitant_pkey PRIMARY KEY (id);

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT photos_avancement_pkey PRIMARY KEY (id);

ALTER TABLE ONLY plans_maintenance
    ADD CONSTRAINT plans_maintenance_pkey PRIMARY KEY (id);

ALTER TABLE ONLY pointages
    ADD CONSTRAINT pointages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prestations_compositions
    ADD CONSTRAINT prestations_compositions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prestations
    ADD CONSTRAINT prestations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY prix_references
    ADD CONSTRAINT prix_references_pkey PRIMARY KEY (id);

ALTER TABLE ONLY rag_documents
    ADD CONSTRAINT rag_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT rapports_chantier_pkey PRIMARY KEY (id);

ALTER TABLE ONLY receptions_ecarts
    ADD CONSTRAINT receptions_ecarts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY receptions_lignes
    ADD CONSTRAINT receptions_lignes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY receptions
    ADD CONSTRAINT receptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY reference_counters
    ADD CONSTRAINT reference_counters_pkey PRIMARY KEY ("companyId", prefix, year);

ALTER TABLE ONLY relances
    ADD CONSTRAINT relances_pkey PRIMARY KEY (id);

ALTER TABLE ONLY reserves
    ADD CONSTRAINT reserves_pkey PRIMARY KEY (id);

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT retours_client_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sav_enquetes
    ADD CONSTRAINT sav_enquetes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sav_interventions
    ADD CONSTRAINT sav_interventions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sav_ticket_historique
    ADD CONSTRAINT sav_ticket_historique_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sav_ticket_notes
    ADD CONSTRAINT sav_ticket_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT sav_tickets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY services_main_oeuvre
    ADD CONSTRAINT services_main_oeuvre_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sessions_mobile
    ADD CONSTRAINT sessions_mobile_pkey PRIMARY KEY (id);

ALTER TABLE ONLY signalements
    ADD CONSTRAINT signalements_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sous_categories
    ADD CONSTRAINT sous_categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sous_traitants
    ADD CONSTRAINT sous_traitants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY taches_checklist
    ADD CONSTRAINT taches_checklist_pkey PRIMARY KEY (id);

ALTER TABLE ONLY taches_commentaires
    ADD CONSTRAINT taches_commentaires_pkey PRIMARY KEY (id);

ALTER TABLE ONLY taches
    ADD CONSTRAINT taches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY types_projet_categories
    ADD CONSTRAINT types_projet_categories_pkey PRIMARY KEY ("typeProjetId", "categorieId");

ALTER TABLE ONLY types_projet
    ADD CONSTRAINT types_projet_pkey PRIMARY KEY (id);

ALTER TABLE ONLY users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY versions_devis
    ADD CONSTRAINT versions_devis_pkey PRIMARY KEY (id);

ALTER TABLE ONLY visites
    ADD CONSTRAINT visites_pkey PRIMARY KEY (id);

CREATE INDEX "affectations_taches_tacheId_idx" ON affectations_taches USING btree ("tacheId");

CREATE INDEX "affectations_taches_userId_idx" ON affectations_taches USING btree ("userId");

CREATE UNIQUE INDEX appareils_push_jeton_key ON appareils_push USING btree (jeton);

CREATE INDEX "appareils_push_userId_idx" ON appareils_push USING btree ("userId");

CREATE INDEX "assistant_erreurs_companyId_createdAt_idx" ON assistant_erreurs USING btree ("companyId", "createdAt");

CREATE INDEX "assistant_feedbacks_companyId_rating_idx" ON assistant_feedbacks USING btree ("companyId", rating);

CREATE INDEX "assurances_sous_traitant_companyId_dateExpiration_idx" ON assurances_sous_traitant USING btree ("companyId", "dateExpiration");

CREATE INDEX "assurances_sous_traitant_sousTraitantId_idx" ON assurances_sous_traitant USING btree ("sousTraitantId");

CREATE INDEX "audit_logs_companyId_createdAt_idx" ON audit_logs USING btree ("companyId", "createdAt");

CREATE INDEX "audit_logs_entite_entiteId_idx" ON audit_logs USING btree (entite, "entiteId");

CREATE UNIQUE INDEX "categories_prestations_companyId_nom_key" ON categories_prestations USING btree ("companyId", nom);

CREATE INDEX "chantiers_chefChantierId_idx" ON chantiers USING btree ("chefChantierId");

CREATE INDEX "chantiers_clientId_idx" ON chantiers USING btree ("clientId");

CREATE INDEX "chantiers_companyId_statut_idx" ON chantiers USING btree ("companyId", statut);

CREATE UNIQUE INDEX chantiers_reference_key ON chantiers USING btree (reference);

CREATE INDEX "chantiers_sous_traitants_userId_idx" ON chantiers_sous_traitants USING btree ("userId");

CREATE INDEX "chat_sessions_companyId_clientEmail_idx" ON chat_sessions USING btree ("companyId", "clientEmail");

CREATE INDEX "chat_sessions_companyId_source_idx" ON chat_sessions USING btree ("companyId", source);

CREATE INDEX "chat_sessions_companyId_statut_derniereActivite_idx" ON chat_sessions USING btree ("companyId", statut, "derniereActivite");

CREATE UNIQUE INDEX "chat_sessions_demandeDevisId_key" ON chat_sessions USING btree ("demandeDevisId");

CREATE UNIQUE INDEX "chat_sessions_emailMessageId_key" ON chat_sessions USING btree ("emailMessageId");

CREATE UNIQUE INDEX "chat_sessions_tokenHash_key" ON chat_sessions USING btree ("tokenHash");

CREATE INDEX "choix_options_compositions_choixOptionId_idx" ON choix_options_compositions USING btree ("choixOptionId");

CREATE UNIQUE INDEX "choix_options_optionId_nom_key" ON choix_options USING btree ("optionId", nom);

CREATE INDEX "cles_idempotence_createdAt_idx" ON cles_idempotence USING btree ("createdAt");

CREATE UNIQUE INDEX "cles_idempotence_userId_cle_key" ON cles_idempotence USING btree ("userId", cle);

CREATE INDEX "client_espace_liens_clientId_idx" ON client_espace_liens USING btree ("clientId");

CREATE UNIQUE INDEX "client_espace_liens_tokenHash_key" ON client_espace_liens USING btree ("tokenHash");

CREATE INDEX "client_produits_clientId_idx" ON client_produits USING btree ("clientId");

CREATE INDEX "client_produits_companyId_sousTraitantId_idx" ON client_produits USING btree ("companyId", "sousTraitantId");

CREATE INDEX "clients_companyId_archivedAt_idx" ON clients USING btree ("companyId", "archivedAt");

CREATE INDEX "clients_companyId_email_idx" ON clients USING btree ("companyId", email);

CREATE INDEX "clients_companyId_nom_idx" ON clients USING btree ("companyId", nom);

CREATE INDEX "clients_companyId_statut_idx" ON clients USING btree ("companyId", statut);

CREATE INDEX "clients_companyId_telephone_idx" ON clients USING btree ("companyId", telephone);

CREATE INDEX "clients_companyId_typeClient_idx" ON clients USING btree ("companyId", "typeClient");

CREATE INDEX "clients_types_projet_typeProjetId_idx" ON clients_types_projet USING btree ("typeProjetId");

CREATE INDEX "commandes_fournisseur_chantierId_idx" ON commandes_fournisseur USING btree ("chantierId");

CREATE INDEX "commandes_fournisseur_companyId_statutLivraison_idx" ON commandes_fournisseur USING btree ("companyId", "statutLivraison");

CREATE UNIQUE INDEX "commandes_fournisseur_devisId_fournisseurId_key" ON commandes_fournisseur USING btree ("devisId", "fournisseurId");

CREATE INDEX "commandes_fournisseur_fournisseurId_idx" ON commandes_fournisseur USING btree ("fournisseurId");

CREATE UNIQUE INDEX commandes_fournisseur_reference_key ON commandes_fournisseur USING btree (reference);

CREATE UNIQUE INDEX companies_siret_key ON companies USING btree (siret);

CREATE INDEX "contrats_sous_traitant_chantierId_idx" ON contrats_sous_traitant USING btree ("chantierId");

CREATE INDEX "contrats_sous_traitant_companyId_statut_idx" ON contrats_sous_traitant USING btree ("companyId", statut);

CREATE UNIQUE INDEX contrats_sous_traitant_reference_key ON contrats_sous_traitant USING btree (reference);

CREATE INDEX "contrats_sous_traitant_sousTraitantId_idx" ON contrats_sous_traitant USING btree ("sousTraitantId");

CREATE INDEX "demandes_devis_clientId_idx" ON demandes_devis USING btree ("clientId");

CREATE INDEX "demandes_devis_companyId_statut_idx" ON demandes_devis USING btree ("companyId", statut);

CREATE INDEX "demandes_devis_fichiers_demandeDevisId_idx" ON demandes_devis_fichiers USING btree ("demandeDevisId");

CREATE UNIQUE INDEX "demandes_devis_fichiers_fichierId_key" ON demandes_devis_fichiers USING btree ("fichierId");

CREATE UNIQUE INDEX demandes_devis_reference_key ON demandes_devis USING btree (reference);

CREATE INDEX "demo_requests_assignedToId_idx" ON demo_requests USING btree ("assignedToId");

CREATE INDEX demo_requests_email_idx ON demo_requests USING btree (email);

CREATE INDEX "demo_requests_statut_createdAt_idx" ON demo_requests USING btree (statut, "createdAt");

CREATE UNIQUE INDEX "depenses_companyId_fournisseurCle_numeroNormalise_key" ON depenses USING btree ("companyId", "fournisseurCle", "numeroNormalise");

CREATE INDEX "depenses_companyId_statut_idx" ON depenses USING btree ("companyId", statut);

CREATE INDEX "depenses_createurId_idx" ON depenses USING btree ("createurId");

CREATE UNIQUE INDEX depenses_reference_key ON depenses USING btree (reference);

CREATE INDEX "devis_chantierId_idx" ON devis USING btree ("chantierId");

CREATE INDEX "devis_clientId_idx" ON devis USING btree ("clientId");

CREATE INDEX "devis_companyId_statut_idx" ON devis USING btree ("companyId", statut);

CREATE INDEX "devis_demandeDevisId_idx" ON devis USING btree ("demandeDevisId");

CREATE INDEX "devis_liens_client_devisId_type_statut_idx" ON devis_liens_client USING btree ("devisId", type, statut);

CREATE INDEX "devis_liens_client_expiresAt_idx" ON devis_liens_client USING btree ("expiresAt");

CREATE UNIQUE INDEX "devis_liens_client_tokenHash_key" ON devis_liens_client USING btree ("tokenHash");

CREATE UNIQUE INDEX devis_reference_key ON devis USING btree (reference);

CREATE UNIQUE INDEX "devis_signaturePapierFichierId_key" ON devis USING btree ("signaturePapierFichierId");

CREATE INDEX "disponibilites_sous_traitant_companyId_idx" ON disponibilites_sous_traitant USING btree ("companyId");

CREATE INDEX "disponibilites_sous_traitant_sousTraitantId_dateDebut_idx" ON disponibilites_sous_traitant USING btree ("sousTraitantId", "dateDebut");

CREATE INDEX "documents_chantier_chantierId_idx" ON documents_chantier USING btree ("chantierId");

CREATE UNIQUE INDEX "documents_chantier_fichierId_key" ON documents_chantier USING btree ("fichierId");

CREATE INDEX "envois_notification_companyId_createdAt_idx" ON envois_notification USING btree ("companyId", "createdAt");

CREATE INDEX envois_notification_statut_idx ON envois_notification USING btree (statut);

CREATE INDEX "equipements_chantierId_idx" ON equipements USING btree ("chantierId");

CREATE INDEX "equipements_companyId_categorie_idx" ON equipements USING btree ("companyId", categorie);

CREATE INDEX "factures_companyId_statut_idx" ON factures USING btree ("companyId", statut);

CREATE INDEX "factures_devisId_typeFacture_idx" ON factures USING btree ("devisId", "typeFacture");

CREATE UNIQUE INDEX "factures_lienPublicToken_key" ON factures USING btree ("lienPublicToken");

CREATE UNIQUE INDEX factures_reference_key ON factures USING btree (reference);

CREATE INDEX "fichiers_chantierId_idx" ON fichiers USING btree ("chantierId");

CREATE UNIQUE INDEX fichiers_cle_key ON fichiers USING btree (cle);

CREATE INDEX "fichiers_companyId_idx" ON fichiers USING btree ("companyId");

CREATE INDEX "fichiers_depenseId_idx" ON fichiers USING btree ("depenseId");

CREATE INDEX "fichiers_installationId_idx" ON fichiers USING btree ("installationId");

CREATE INDEX "fichiers_rapportId_idx" ON fichiers USING btree ("rapportId");

CREATE INDEX "fichiers_receptionId_idx" ON fichiers USING btree ("receptionId");

CREATE INDEX "fichiers_savInterventionId_idx" ON fichiers USING btree ("savInterventionId");

CREATE INDEX "fichiers_savTicketId_idx" ON fichiers USING btree ("savTicketId");

CREATE INDEX "fichiers_signalementId_idx" ON fichiers USING btree ("signalementId");

CREATE INDEX "fournisseurs_companyId_idx" ON fournisseurs USING btree ("companyId");

CREATE UNIQUE INDEX "fournisseurs_userId_key" ON fournisseurs USING btree ("userId");

CREATE INDEX "garanties_chantierId_idx" ON garanties USING btree ("chantierId");

CREATE INDEX "garanties_companyId_dateFin_idx" ON garanties USING btree ("companyId", "dateFin");

CREATE INDEX "indisponibilites_userId_debut_idx" ON indisponibilites USING btree ("userId", debut);

CREATE UNIQUE INDEX "installations_chantierId_key" ON installations USING btree ("chantierId");

CREATE INDEX "installations_companyId_etape_idx" ON installations USING btree ("companyId", etape);

CREATE INDEX "installations_evenements_installationId_createdAt_idx" ON installations_evenements USING btree ("installationId", "createdAt");

CREATE UNIQUE INDEX "installations_pvFichierId_key" ON installations USING btree ("pvFichierId");

CREATE UNIQUE INDEX installations_reference_key ON installations USING btree (reference);

CREATE INDEX "installations_sousTraitantId_idx" ON installations USING btree ("sousTraitantId");

CREATE INDEX "lignes_commande_fournisseur_commandeFournisseurId_idx" ON lignes_commande_fournisseur USING btree ("commandeFournisseurId");

CREATE INDEX "lignes_devis_devisId_idx" ON lignes_devis USING btree ("devisId");

CREATE INDEX "lignes_devis_materiauId_idx" ON lignes_devis USING btree ("materiauId");

CREATE INDEX "lignes_devis_prestationId_idx" ON lignes_devis USING btree ("prestationId");

CREATE INDEX "lignes_devis_serviceMainOeuvreId_idx" ON lignes_devis USING btree ("serviceMainOeuvreId");

CREATE INDEX "lignes_facture_factureId_idx" ON lignes_facture USING btree ("factureId");

CREATE UNIQUE INDEX "logements_chantierId_batiment_numero_key" ON logements USING btree ("chantierId", batiment, numero);

CREATE INDEX "logements_companyId_idx" ON logements USING btree ("companyId");

CREATE INDEX "materiaux_companyId_actif_idx" ON materiaux USING btree ("companyId", actif);

CREATE INDEX "materiaux_fournisseurId_idx" ON materiaux USING btree ("fournisseurId");

CREATE INDEX "messages_chat_sessionId_createdAt_idx" ON messages_chat USING btree ("sessionId", "createdAt");

CREATE INDEX "missions_historique_missionId_idx" ON missions_historique USING btree ("missionId");

CREATE INDEX "missions_sous_traitance_companyId_statut_idx" ON missions_sous_traitance USING btree ("companyId", statut);

CREATE INDEX "missions_sous_traitance_sousTraitantId_statut_idx" ON missions_sous_traitance USING btree ("sousTraitantId", statut);

CREATE INDEX "missions_sous_traitance_ticketId_idx" ON missions_sous_traitance USING btree ("ticketId");

CREATE UNIQUE INDEX "modeles_message_companyId_code_key" ON modeles_message USING btree ("companyId", code);

CREATE INDEX "mouvements_stock_companyId_createdAt_idx" ON mouvements_stock USING btree ("companyId", "createdAt");

CREATE INDEX "mouvements_stock_materiauId_idx" ON mouvements_stock USING btree ("materiauId");

CREATE INDEX "notations_sous_traitant_companyId_idx" ON notations_sous_traitant USING btree ("companyId");

CREATE UNIQUE INDEX "notations_sous_traitant_sousTraitantId_chantierId_key" ON notations_sous_traitant USING btree ("sousTraitantId", "chantierId");

CREATE INDEX "notifications_userId_lueAt_createdAt_idx" ON notifications USING btree ("userId", "lueAt", "createdAt");

CREATE UNIQUE INDEX "options_prestations_prestationId_nom_key" ON options_prestations USING btree ("prestationId", nom);

CREATE INDEX "ordres_maintenance_companyId_statut_echeance_idx" ON ordres_maintenance USING btree ("companyId", statut, echeance);

CREATE UNIQUE INDEX "ordres_maintenance_planId_echeance_key" ON ordres_maintenance USING btree ("planId", echeance);

CREATE UNIQUE INDEX ordres_maintenance_reference_key ON ordres_maintenance USING btree (reference);

CREATE INDEX "paiements_sous_traitant_companyId_datePaiement_idx" ON paiements_sous_traitant USING btree ("companyId", "datePaiement");

CREATE INDEX "paiements_sous_traitant_contratId_idx" ON paiements_sous_traitant USING btree ("contratId");

CREATE INDEX "paiements_sous_traitant_sousTraitantId_idx" ON paiements_sous_traitant USING btree ("sousTraitantId");

CREATE INDEX "photos_avancement_auteurId_date_idx" ON photos_avancement USING btree ("auteurId", date);

CREATE INDEX "photos_avancement_chantierId_date_idx" ON photos_avancement USING btree ("chantierId", date);

CREATE INDEX "photos_avancement_companyId_statut_idx" ON photos_avancement USING btree ("companyId", statut);

CREATE UNIQUE INDEX "photos_avancement_fichierId_key" ON photos_avancement USING btree ("fichierId");

CREATE INDEX "photos_avancement_tacheId_idx" ON photos_avancement USING btree ("tacheId");

CREATE INDEX "plans_maintenance_companyId_statut_prochaineEcheance_idx" ON plans_maintenance USING btree ("companyId", statut, "prochaineEcheance");

CREATE INDEX "pointages_chantierId_idx" ON pointages USING btree ("chantierId");

CREATE INDEX "pointages_companyId_statut_idx" ON pointages USING btree ("companyId", statut);

CREATE INDEX "pointages_sousTraitantId_date_idx" ON pointages USING btree ("sousTraitantId", date);

CREATE INDEX "prestations_categorieId_idx" ON prestations USING btree ("categorieId");

CREATE INDEX "prestations_companyId_actif_idx" ON prestations USING btree ("companyId", actif);

CREATE INDEX "prestations_compositions_materiauId_idx" ON prestations_compositions USING btree ("materiauId");

CREATE INDEX "prestations_compositions_prestationId_idx" ON prestations_compositions USING btree ("prestationId");

CREATE INDEX "prestations_compositions_serviceMainOeuvreId_idx" ON prestations_compositions USING btree ("serviceMainOeuvreId");

CREATE INDEX "prestations_sousCategorieId_idx" ON prestations USING btree ("sousCategorieId");

CREATE INDEX "prix_references_companyId_materiauId_idx" ON prix_references USING btree ("companyId", "materiauId");

CREATE INDEX "prix_references_companyId_prestationId_idx" ON prix_references USING btree ("companyId", "prestationId");

CREATE INDEX "rag_documents_companyId_actif_categorie_idx" ON rag_documents USING btree ("companyId", actif, categorie);

CREATE INDEX "rapports_chantier_auteurId_idx" ON rapports_chantier USING btree ("auteurId");

CREATE INDEX "rapports_chantier_chantierId_createdAt_idx" ON rapports_chantier USING btree ("chantierId", "createdAt");

CREATE INDEX "rapports_chantier_companyId_statut_idx" ON rapports_chantier USING btree ("companyId", statut);

CREATE INDEX "receptions_commandeFournisseurId_idx" ON receptions USING btree ("commandeFournisseurId");

CREATE INDEX "receptions_ecarts_receptionId_idx" ON receptions_ecarts USING btree ("receptionId");

CREATE INDEX "receptions_lignes_ligneCommandeId_idx" ON receptions_lignes USING btree ("ligneCommandeId");

CREATE INDEX "receptions_lignes_receptionId_idx" ON receptions_lignes USING btree ("receptionId");

CREATE INDEX "receptions_statutControle_idx" ON receptions USING btree ("statutControle");

CREATE INDEX "relances_companyId_createdAt_idx" ON relances USING btree ("companyId", "createdAt");

CREATE INDEX "relances_devisId_idx" ON relances USING btree ("devisId");

CREATE INDEX "relances_factureId_idx" ON relances USING btree ("factureId");

CREATE INDEX "reserves_chantierId_idx" ON reserves USING btree ("chantierId");

CREATE INDEX "reserves_companyId_statut_idx" ON reserves USING btree ("companyId", statut);

CREATE INDEX "retours_client_chantierId_createdAt_idx" ON retours_client USING btree ("chantierId", "createdAt");

CREATE INDEX "retours_client_clientId_createdAt_idx" ON retours_client USING btree ("clientId", "createdAt");

CREATE INDEX "retours_client_companyId_statut_type_idx" ON retours_client USING btree ("companyId", statut, type);

CREATE INDEX "sav_enquetes_companyId_envoyeeAt_idx" ON sav_enquetes USING btree ("companyId", "envoyeeAt");

CREATE UNIQUE INDEX "sav_enquetes_ticketId_key" ON sav_enquetes USING btree ("ticketId");

CREATE UNIQUE INDEX "sav_enquetes_tokenHash_key" ON sav_enquetes USING btree ("tokenHash");

CREATE INDEX "sav_interventions_technicienId_debut_idx" ON sav_interventions USING btree ("technicienId", debut);

CREATE INDEX "sav_interventions_ticketId_idx" ON sav_interventions USING btree ("ticketId");

CREATE INDEX "sav_ticket_historique_ticketId_idx" ON sav_ticket_historique USING btree ("ticketId");

CREATE INDEX "sav_ticket_notes_ticketId_idx" ON sav_ticket_notes USING btree ("ticketId");

CREATE INDEX "sav_tickets_assignedToId_idx" ON sav_tickets USING btree ("assignedToId");

CREATE INDEX "sav_tickets_clientId_idx" ON sav_tickets USING btree ("clientId");

CREATE INDEX "sav_tickets_companyId_createdAt_idx" ON sav_tickets USING btree ("companyId", "createdAt");

CREATE INDEX "sav_tickets_companyId_dateEcheance_idx" ON sav_tickets USING btree ("companyId", "dateEcheance");

CREATE INDEX "sav_tickets_companyId_statut_priorite_idx" ON sav_tickets USING btree ("companyId", statut, priorite);

CREATE UNIQUE INDEX sav_tickets_reference_key ON sav_tickets USING btree (reference);

CREATE INDEX "sav_tickets_sousTraitantId_idx" ON sav_tickets USING btree ("sousTraitantId");

CREATE INDEX "services_main_oeuvre_companyId_actif_idx" ON services_main_oeuvre USING btree ("companyId", actif);

CREATE UNIQUE INDEX "sessions_mobile_tokenHash_key" ON sessions_mobile USING btree ("tokenHash");

CREATE INDEX "sessions_mobile_userId_idx" ON sessions_mobile USING btree ("userId");

CREATE INDEX "signalements_installationId_idx" ON signalements USING btree ("installationId");

CREATE UNIQUE INDEX "signalements_savTicketId_key" ON signalements USING btree ("savTicketId");

CREATE UNIQUE INDEX "sous_categories_categorieId_nom_key" ON sous_categories USING btree ("categorieId", nom);

CREATE INDEX "sous_categories_companyId_idx" ON sous_categories USING btree ("companyId");

CREATE UNIQUE INDEX "sous_traitants_companyId_siret_key" ON sous_traitants USING btree ("companyId", siret);

CREATE INDEX "sous_traitants_companyId_statut_idx" ON sous_traitants USING btree ("companyId", statut);

CREATE UNIQUE INDEX "sous_traitants_userId_key" ON sous_traitants USING btree ("userId");

CREATE INDEX "taches_chantierId_statut_idx" ON taches USING btree ("chantierId", statut);

CREATE INDEX "taches_checklist_tacheId_idx" ON taches_checklist USING btree ("tacheId");

CREATE INDEX "taches_commentaires_tacheId_createdAt_idx" ON taches_commentaires USING btree ("tacheId", "createdAt");

CREATE INDEX "types_projet_categories_categorieId_idx" ON types_projet_categories USING btree ("categorieId");

CREATE UNIQUE INDEX "types_projet_companyId_nom_key" ON types_projet USING btree ("companyId", nom);

CREATE INDEX "users_companyId_idx" ON users USING btree ("companyId");

CREATE UNIQUE INDEX users_email_key ON users USING btree (email);

CREATE INDEX users_role_idx ON users USING btree (role);

CREATE UNIQUE INDEX "versions_devis_devisId_numeroVersion_key" ON versions_devis USING btree ("devisId", "numeroVersion");

CREATE INDEX "visites_clientId_idx" ON visites USING btree ("clientId");

CREATE INDEX "visites_commercialId_dateHeure_idx" ON visites USING btree ("commercialId", "dateHeure");

CREATE INDEX "visites_companyId_dateHeure_idx" ON visites USING btree ("companyId", "dateHeure");

CREATE INDEX "visites_statut_dateHeure_idx" ON visites USING btree (statut, "dateHeure");

ALTER TABLE ONLY affectations_taches
    ADD CONSTRAINT "affectations_taches_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY affectations_taches
    ADD CONSTRAINT "affectations_taches_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY appareils_push
    ADD CONSTRAINT "appareils_push_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY assistant_erreurs
    ADD CONSTRAINT "assistant_erreurs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY assistant_erreurs
    ADD CONSTRAINT "assistant_erreurs_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES chat_sessions(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY assistant_feedbacks
    ADD CONSTRAINT "assistant_feedbacks_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY assistant_feedbacks
    ADD CONSTRAINT "assistant_feedbacks_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES chat_sessions(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY assurances_sous_traitant
    ADD CONSTRAINT "assurances_sous_traitant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY assurances_sous_traitant
    ADD CONSTRAINT "assurances_sous_traitant_fichierId_fkey" FOREIGN KEY ("fichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY assurances_sous_traitant
    ADD CONSTRAINT "assurances_sous_traitant_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY audit_logs
    ADD CONSTRAINT "audit_logs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY audit_logs
    ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY categories_prestations
    ADD CONSTRAINT "categories_prestations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY chantiers
    ADD CONSTRAINT "chantiers_chefChantierId_fkey" FOREIGN KEY ("chefChantierId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY chantiers
    ADD CONSTRAINT "chantiers_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY chantiers
    ADD CONSTRAINT "chantiers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY chantiers_sous_traitants
    ADD CONSTRAINT "chantiers_sous_traitants_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY chantiers_sous_traitants
    ADD CONSTRAINT "chantiers_sous_traitants_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT "chat_sessions_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT "chat_sessions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT "chat_sessions_demandeDevisId_fkey" FOREIGN KEY ("demandeDevisId") REFERENCES demandes_devis(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT "chat_sessions_doublonDeId_fkey" FOREIGN KEY ("doublonDeId") REFERENCES chat_sessions(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY chat_sessions
    ADD CONSTRAINT "chat_sessions_traiteParId_fkey" FOREIGN KEY ("traiteParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY choix_options_compositions
    ADD CONSTRAINT "choix_options_compositions_choixOptionId_fkey" FOREIGN KEY ("choixOptionId") REFERENCES choix_options(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY choix_options_compositions
    ADD CONSTRAINT "choix_options_compositions_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY choix_options_compositions
    ADD CONSTRAINT "choix_options_compositions_serviceMainOeuvreId_fkey" FOREIGN KEY ("serviceMainOeuvreId") REFERENCES services_main_oeuvre(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY choix_options
    ADD CONSTRAINT "choix_options_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES options_prestations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY cles_idempotence
    ADD CONSTRAINT "cles_idempotence_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY client_espace_liens
    ADD CONSTRAINT "client_espace_liens_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY client_espace_liens
    ADD CONSTRAINT "client_espace_liens_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY client_espace_liens
    ADD CONSTRAINT "client_espace_liens_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY client_produits
    ADD CONSTRAINT "client_produits_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY client_produits
    ADD CONSTRAINT "client_produits_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY client_produits
    ADD CONSTRAINT "client_produits_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES prestations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY client_produits
    ADD CONSTRAINT "client_produits_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY clients
    ADD CONSTRAINT "clients_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY clients_types_projet
    ADD CONSTRAINT "clients_types_projet_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY clients_types_projet
    ADD CONSTRAINT "clients_types_projet_typeProjetId_fkey" FOREIGN KEY ("typeProjetId") REFERENCES types_projet(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY commandes_fournisseur
    ADD CONSTRAINT "commandes_fournisseur_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY commandes_fournisseur
    ADD CONSTRAINT "commandes_fournisseur_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY commandes_fournisseur
    ADD CONSTRAINT "commandes_fournisseur_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY commandes_fournisseur
    ADD CONSTRAINT "commandes_fournisseur_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES fournisseurs(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY contrats_sous_traitant
    ADD CONSTRAINT "contrats_sous_traitant_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY contrats_sous_traitant
    ADD CONSTRAINT "contrats_sous_traitant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY contrats_sous_traitant
    ADD CONSTRAINT "contrats_sous_traitant_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY demandes_devis
    ADD CONSTRAINT "demandes_devis_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY demandes_devis
    ADD CONSTRAINT "demandes_devis_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY demandes_devis
    ADD CONSTRAINT "demandes_devis_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY demandes_devis_fichiers
    ADD CONSTRAINT "demandes_devis_fichiers_demandeDevisId_fkey" FOREIGN KEY ("demandeDevisId") REFERENCES demandes_devis(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY demandes_devis_fichiers
    ADD CONSTRAINT "demandes_devis_fichiers_fichierId_fkey" FOREIGN KEY ("fichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY demo_requests
    ADD CONSTRAINT "demo_requests_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY demo_requests
    ADD CONSTRAINT "demo_requests_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_commandeFournisseurId_fkey" FOREIGN KEY ("commandeFournisseurId") REFERENCES commandes_fournisseur(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES fournisseurs(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY depenses
    ADD CONSTRAINT "depenses_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_demandeDevisId_fkey" FOREIGN KEY ("demandeDevisId") REFERENCES demandes_devis(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY devis_liens_client
    ADD CONSTRAINT "devis_liens_client_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_signaturePapierFichierId_fkey" FOREIGN KEY ("signaturePapierFichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY devis
    ADD CONSTRAINT "devis_signaturePapierParId_fkey" FOREIGN KEY ("signaturePapierParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY disponibilites_sous_traitant
    ADD CONSTRAINT "disponibilites_sous_traitant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY disponibilites_sous_traitant
    ADD CONSTRAINT "disponibilites_sous_traitant_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY documents_chantier
    ADD CONSTRAINT "documents_chantier_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY documents_chantier
    ADD CONSTRAINT "documents_chantier_fichierId_fkey" FOREIGN KEY ("fichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY envois_notification
    ADD CONSTRAINT "envois_notification_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_installateurId_fkey" FOREIGN KEY ("installateurId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES logements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY equipements
    ADD CONSTRAINT "equipements_mainteneurId_fkey" FOREIGN KEY ("mainteneurId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY factures
    ADD CONSTRAINT "factures_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY factures
    ADD CONSTRAINT "factures_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY factures
    ADD CONSTRAINT "factures_factureOrigineId_fkey" FOREIGN KEY ("factureOrigineId") REFERENCES factures(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES depenses(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES equipements(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_garantieId_fkey" FOREIGN KEY ("garantieId") REFERENCES garanties(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES installations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_ordreMaintenanceId_fkey" FOREIGN KEY ("ordreMaintenanceId") REFERENCES ordres_maintenance(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_rapportId_fkey" FOREIGN KEY ("rapportId") REFERENCES rapports_chantier(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES receptions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_reserveId_fkey" FOREIGN KEY ("reserveId") REFERENCES reserves(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_savInterventionId_fkey" FOREIGN KEY ("savInterventionId") REFERENCES sav_interventions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_savTicketId_fkey" FOREIGN KEY ("savTicketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_signalementId_fkey" FOREIGN KEY ("signalementId") REFERENCES signalements(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY fichiers
    ADD CONSTRAINT "fichiers_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY fournisseurs
    ADD CONSTRAINT "fournisseurs_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY fournisseurs
    ADD CONSTRAINT "fournisseurs_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY garanties
    ADD CONSTRAINT "garanties_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY garanties
    ADD CONSTRAINT "garanties_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY garanties
    ADD CONSTRAINT "garanties_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES equipements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY garanties
    ADD CONSTRAINT "garanties_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES logements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY indisponibilites
    ADD CONSTRAINT "indisponibilites_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY indisponibilites
    ADD CONSTRAINT "indisponibilites_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY installations
    ADD CONSTRAINT "installations_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY installations
    ADD CONSTRAINT "installations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY installations
    ADD CONSTRAINT "installations_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY installations_evenements
    ADD CONSTRAINT "installations_evenements_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES installations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY installations_evenements
    ADD CONSTRAINT "installations_evenements_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY installations
    ADD CONSTRAINT "installations_pvFichierId_fkey" FOREIGN KEY ("pvFichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY installations
    ADD CONSTRAINT "installations_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY lignes_commande_fournisseur
    ADD CONSTRAINT "lignes_commande_fournisseur_commandeFournisseurId_fkey" FOREIGN KEY ("commandeFournisseurId") REFERENCES commandes_fournisseur(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY lignes_commande_fournisseur
    ADD CONSTRAINT "lignes_commande_fournisseur_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY lignes_devis
    ADD CONSTRAINT "lignes_devis_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY lignes_devis
    ADD CONSTRAINT "lignes_devis_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY lignes_devis
    ADD CONSTRAINT "lignes_devis_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES prestations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY lignes_devis
    ADD CONSTRAINT "lignes_devis_serviceMainOeuvreId_fkey" FOREIGN KEY ("serviceMainOeuvreId") REFERENCES services_main_oeuvre(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY lignes_facture
    ADD CONSTRAINT "lignes_facture_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES factures(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY logements
    ADD CONSTRAINT "logements_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY logements
    ADD CONSTRAINT "logements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY logements
    ADD CONSTRAINT "logements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY materiaux
    ADD CONSTRAINT "materiaux_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY materiaux
    ADD CONSTRAINT "materiaux_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES fournisseurs(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages_chat
    ADD CONSTRAINT "messages_chat_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES chat_sessions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY messages_chat
    ADD CONSTRAINT "messages_chat_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY missions_historique
    ADD CONSTRAINT "missions_historique_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES missions_sous_traitance(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY missions_historique
    ADD CONSTRAINT "missions_historique_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY missions_sous_traitance
    ADD CONSTRAINT "missions_sous_traitance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY missions_sous_traitance
    ADD CONSTRAINT "missions_sous_traitance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY missions_sous_traitance
    ADD CONSTRAINT "missions_sous_traitance_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY missions_sous_traitance
    ADD CONSTRAINT "missions_sous_traitance_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY modeles_message
    ADD CONSTRAINT "modeles_message_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY mouvements_stock
    ADD CONSTRAINT "mouvements_stock_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY mouvements_stock
    ADD CONSTRAINT "mouvements_stock_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY mouvements_stock
    ADD CONSTRAINT "mouvements_stock_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY mouvements_stock
    ADD CONSTRAINT "mouvements_stock_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notations_sous_traitant
    ADD CONSTRAINT "notations_sous_traitant_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notations_sous_traitant
    ADD CONSTRAINT "notations_sous_traitant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY notations_sous_traitant
    ADD CONSTRAINT "notations_sous_traitant_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY options_prestations
    ADD CONSTRAINT "options_prestations_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES prestations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT "ordres_maintenance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT "ordres_maintenance_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES equipements(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT "ordres_maintenance_planId_fkey" FOREIGN KEY ("planId") REFERENCES plans_maintenance(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT "ordres_maintenance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY ordres_maintenance
    ADD CONSTRAINT "ordres_maintenance_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY paiements_sous_traitant
    ADD CONSTRAINT "paiements_sous_traitant_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY paiements_sous_traitant
    ADD CONSTRAINT "paiements_sous_traitant_contratId_fkey" FOREIGN KEY ("contratId") REFERENCES contrats_sous_traitant(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY paiements_sous_traitant
    ADD CONSTRAINT "paiements_sous_traitant_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_checklistItemId_fkey" FOREIGN KEY ("checklistItemId") REFERENCES taches_checklist(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_fichierId_fkey" FOREIGN KEY ("fichierId") REFERENCES fichiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY photos_avancement
    ADD CONSTRAINT "photos_avancement_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY plans_maintenance
    ADD CONSTRAINT "plans_maintenance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY plans_maintenance
    ADD CONSTRAINT "plans_maintenance_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES equipements(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY plans_maintenance
    ADD CONSTRAINT "plans_maintenance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY plans_maintenance
    ADD CONSTRAINT "plans_maintenance_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_saisiParId_fkey" FOREIGN KEY ("saisiParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY pointages
    ADD CONSTRAINT "pointages_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY prestations
    ADD CONSTRAINT "prestations_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES categories_prestations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY prestations
    ADD CONSTRAINT "prestations_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY prestations_compositions
    ADD CONSTRAINT "prestations_compositions_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY prestations_compositions
    ADD CONSTRAINT "prestations_compositions_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES prestations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY prestations_compositions
    ADD CONSTRAINT "prestations_compositions_serviceMainOeuvreId_fkey" FOREIGN KEY ("serviceMainOeuvreId") REFERENCES services_main_oeuvre(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY prestations
    ADD CONSTRAINT "prestations_sousCategorieId_fkey" FOREIGN KEY ("sousCategorieId") REFERENCES sous_categories(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY prix_references
    ADD CONSTRAINT "prix_references_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY prix_references
    ADD CONSTRAINT "prix_references_importeParId_fkey" FOREIGN KEY ("importeParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY prix_references
    ADD CONSTRAINT "prix_references_materiauId_fkey" FOREIGN KEY ("materiauId") REFERENCES materiaux(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY prix_references
    ADD CONSTRAINT "prix_references_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES prestations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY rag_documents
    ADD CONSTRAINT "rag_documents_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT "rapports_chantier_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT "rapports_chantier_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT "rapports_chantier_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT "rapports_chantier_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY rapports_chantier
    ADD CONSTRAINT "rapports_chantier_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY receptions
    ADD CONSTRAINT "receptions_commandeFournisseurId_fkey" FOREIGN KEY ("commandeFournisseurId") REFERENCES commandes_fournisseur(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY receptions
    ADD CONSTRAINT "receptions_controleParId_fkey" FOREIGN KEY ("controleParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY receptions_ecarts
    ADD CONSTRAINT "receptions_ecarts_ligneCommandeId_fkey" FOREIGN KEY ("ligneCommandeId") REFERENCES lignes_commande_fournisseur(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY receptions_ecarts
    ADD CONSTRAINT "receptions_ecarts_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES receptions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY receptions_lignes
    ADD CONSTRAINT "receptions_lignes_ligneCommandeId_fkey" FOREIGN KEY ("ligneCommandeId") REFERENCES lignes_commande_fournisseur(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY receptions_lignes
    ADD CONSTRAINT "receptions_lignes_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES receptions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY receptions
    ADD CONSTRAINT "receptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reference_counters
    ADD CONSTRAINT "reference_counters_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY relances
    ADD CONSTRAINT "relances_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY relances
    ADD CONSTRAINT "relances_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY relances
    ADD CONSTRAINT "relances_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES factures(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY relances
    ADD CONSTRAINT "relances_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_leveeParId_fkey" FOREIGN KEY ("leveeParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES logements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY reserves
    ADD CONSTRAINT "reserves_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES photos_avancement(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_reponduParId_fkey" FOREIGN KEY ("reponduParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY retours_client
    ADD CONSTRAINT "retours_client_traiteParId_fkey" FOREIGN KEY ("traiteParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_enquetes
    ADD CONSTRAINT "sav_enquetes_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY sav_interventions
    ADD CONSTRAINT "sav_interventions_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_interventions
    ADD CONSTRAINT "sav_interventions_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY sav_ticket_historique
    ADD CONSTRAINT "sav_ticket_historique_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY sav_ticket_historique
    ADD CONSTRAINT "sav_ticket_historique_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_ticket_notes
    ADD CONSTRAINT "sav_ticket_notes_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY sav_ticket_notes
    ADD CONSTRAINT "sav_ticket_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_clientProduitId_fkey" FOREIGN KEY ("clientProduitId") REFERENCES client_produits(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES equipements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES factures(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_garantieDecideParId_fkey" FOREIGN KEY ("garantieDecideParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_garantieId_fkey" FOREIGN KEY ("garantieId") REFERENCES garanties(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES logements(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_ordreMaintenanceId_fkey" FOREIGN KEY ("ordreMaintenanceId") REFERENCES ordres_maintenance(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sav_tickets
    ADD CONSTRAINT "sav_tickets_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES sous_traitants(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY services_main_oeuvre
    ADD CONSTRAINT "services_main_oeuvre_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sessions_mobile
    ADD CONSTRAINT "sessions_mobile_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY signalements
    ADD CONSTRAINT "signalements_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY signalements
    ADD CONSTRAINT "signalements_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES installations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY signalements
    ADD CONSTRAINT "signalements_savTicketId_fkey" FOREIGN KEY ("savTicketId") REFERENCES sav_tickets(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sous_categories
    ADD CONSTRAINT "sous_categories_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES categories_prestations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sous_categories
    ADD CONSTRAINT "sous_categories_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sous_traitants
    ADD CONSTRAINT "sous_traitants_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY sous_traitants
    ADD CONSTRAINT "sous_traitants_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY taches
    ADD CONSTRAINT "taches_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES chantiers(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY taches_checklist
    ADD CONSTRAINT "taches_checklist_faitParId_fkey" FOREIGN KEY ("faitParId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY taches_checklist
    ADD CONSTRAINT "taches_checklist_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY taches_commentaires
    ADD CONSTRAINT "taches_commentaires_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY taches_commentaires
    ADD CONSTRAINT "taches_commentaires_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES taches(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY types_projet_categories
    ADD CONSTRAINT "types_projet_categories_categorieId_fkey" FOREIGN KEY ("categorieId") REFERENCES categories_prestations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY types_projet_categories
    ADD CONSTRAINT "types_projet_categories_typeProjetId_fkey" FOREIGN KEY ("typeProjetId") REFERENCES types_projet(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY types_projet
    ADD CONSTRAINT "types_projet_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY users
    ADD CONSTRAINT "users_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY versions_devis
    ADD CONSTRAINT "versions_devis_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY versions_devis
    ADD CONSTRAINT "versions_devis_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES devis(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY visites
    ADD CONSTRAINT "visites_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES clients(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY visites
    ADD CONSTRAINT "visites_commercialId_fkey" FOREIGN KEY ("commercialId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY visites
    ADD CONSTRAINT "visites_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES companies(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY visites
    ADD CONSTRAINT "visites_demandeDevisId_fkey" FOREIGN KEY ("demandeDevisId") REFERENCES demandes_devis(id) ON UPDATE CASCADE ON DELETE SET NULL;
