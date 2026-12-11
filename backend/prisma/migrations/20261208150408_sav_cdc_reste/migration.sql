-- CreateEnum
CREATE TYPE "MissionStatut" AS ENUM ('A_TRANSMETTRE', 'TRANSMISE', 'ACCEPTEE', 'REFUSEE', 'RDV_PROPOSE', 'PLANIFIEE', 'EN_COURS', 'CR_SOUMIS', 'REPRISE_DEMANDEE', 'VALIDEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "PlanStatut" AS ENUM ('ACTIF', 'SUSPENDU', 'RESILIE', 'TERMINE');

-- CreateEnum
CREATE TYPE "OrdreStatut" AS ENUM ('A_VALIDER', 'A_PLANIFIER', 'PLANIFIE', 'EN_COURS', 'REALISE', 'REPORTE', 'ANNULE');

-- AlterTable
ALTER TABLE "clients" ADD COLUMN     "canalPrefere" TEXT NOT NULL DEFAULT 'EMAIL',
ADD COLUMN     "consentementWhatsapp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "savDelaiAcceptationHeures" INTEGER NOT NULL DEFAULT 48,
ADD COLUMN     "savTransmissionManuelle" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "fichiers" ADD COLUMN     "equipementId" INTEGER,
ADD COLUMN     "ordreMaintenanceId" INTEGER;

-- AlterTable
ALTER TABLE "garanties" ADD COLUMN     "equipementId" INTEGER,
ADD COLUMN     "logementId" INTEGER;

-- AlterTable
ALTER TABLE "reserves" ADD COLUMN     "logementId" INTEGER;

-- AlterTable
ALTER TABLE "sav_tickets" ADD COLUMN     "competenceRequise" TEXT,
ADD COLUMN     "equipementId" INTEGER,
ADD COLUMN     "logementId" INTEGER,
ADD COLUMN     "ordreMaintenanceId" INTEGER;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "competences" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "habilitations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "zones" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "missions_sous_traitance" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "ticketId" INTEGER NOT NULL,
    "sousTraitantId" INTEGER NOT NULL,
    "statut" "MissionStatut" NOT NULL DEFAULT 'A_TRANSMETTRE',
    "instructions" TEXT,
    "transmiseAt" TIMESTAMP(3),
    "reponseAvant" TIMESTAMP(3),
    "relanceNotifieeAt" TIMESTAMP(3),
    "accepteeAt" TIMESTAMP(3),
    "refusMotif" TEXT,
    "technicienNom" TEXT,
    "technicienTelephone" TEXT,
    "creneauDebut" TIMESTAMP(3),
    "creneauFin" TIMESTAMP(3),
    "creneauValideAt" TIMESTAMP(3),
    "interventionId" INTEGER,
    "compteRendu" TEXT,
    "crSoumisAt" TIMESTAMP(3),
    "repriseMotif" TEXT,
    "nbReprises" INTEGER NOT NULL DEFAULT 0,
    "valideeAt" TIMESTAMP(3),
    "valideParId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "missions_sous_traitance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions_historique" (
    "id" SERIAL NOT NULL,
    "missionId" INTEGER NOT NULL,
    "statut" "MissionStatut" NOT NULL,
    "commentaire" TEXT,
    "userId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "missions_historique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "indisponibilites" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'CONGE',
    "motif" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "indisponibilites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logements" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "chantierId" INTEGER NOT NULL,
    "batiment" TEXT NOT NULL DEFAULT '',
    "etage" TEXT,
    "numero" TEXT NOT NULL,
    "type" TEXT,
    "surface" DECIMAL(8,2),
    "partieCommune" BOOLEAN NOT NULL DEFAULT false,
    "clientId" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "logements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipements" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "chantierId" INTEGER NOT NULL,
    "logementId" INTEGER,
    "clientId" INTEGER,
    "categorie" TEXT NOT NULL,
    "marque" TEXT,
    "modele" TEXT,
    "numeroSerie" TEXT,
    "reference" TEXT,
    "localisation" TEXT,
    "dateInstallation" TIMESTAMP(3),
    "fournisseur" TEXT,
    "installateurId" INTEGER,
    "mainteneurId" INTEGER,
    "garantieDebut" TIMESTAMP(3),
    "garantieFin" TIMESTAMP(3),
    "dureeVieAnnees" INTEGER,
    "conditionsEntretien" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "equipements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans_maintenance" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "equipementId" INTEGER NOT NULL,
    "libelle" TEXT NOT NULL,
    "periodiciteMois" INTEGER NOT NULL,
    "prochaineEcheance" TIMESTAMP(3) NOT NULL,
    "dureeEstimeeMinutes" INTEGER NOT NULL DEFAULT 60,
    "checklist" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sousTraitantId" INTEGER,
    "technicienId" INTEGER,
    "contratReference" TEXT,
    "contratFin" TIMESTAMP(3),
    "delaiPrevenanceJours" INTEGER NOT NULL DEFAULT 15,
    "toleranceJours" INTEGER NOT NULL DEFAULT 7,
    "validationRequise" BOOLEAN NOT NULL DEFAULT true,
    "statut" "PlanStatut" NOT NULL DEFAULT 'ACTIF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plans_maintenance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordres_maintenance" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "planId" INTEGER NOT NULL,
    "equipementId" INTEGER NOT NULL,
    "echeance" TIMESTAMP(3) NOT NULL,
    "statut" "OrdreStatut" NOT NULL DEFAULT 'A_VALIDER',
    "debut" TIMESTAMP(3),
    "fin" TIMESTAMP(3),
    "technicienId" INTEGER,
    "sousTraitantId" INTEGER,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "releves" TEXT,
    "rapport" TEXT,
    "realiseAt" TIMESTAMP(3),
    "motif" TEXT,
    "nbReports" INTEGER NOT NULL DEFAULT 0,
    "rappelEnvoyeAt" TIMESTAMP(3),
    "retardNotifieAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ordres_maintenance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "envois_notification" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER,
    "canal" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "evenement" TEXT,
    "sujet" TEXT,
    "contenu" TEXT NOT NULL,
    "html" TEXT,
    "statut" TEXT NOT NULL,
    "erreur" TEXT,
    "fournisseurId" TEXT,
    "tentatives" INTEGER NOT NULL DEFAULT 1,
    "ticketId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "envois_notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modeles_message" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "sujet" TEXT,
    "corps" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "modeles_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "missions_sous_traitance_companyId_statut_idx" ON "missions_sous_traitance"("companyId", "statut");

-- CreateIndex
CREATE INDEX "missions_sous_traitance_ticketId_idx" ON "missions_sous_traitance"("ticketId");

-- CreateIndex
CREATE INDEX "missions_sous_traitance_sousTraitantId_statut_idx" ON "missions_sous_traitance"("sousTraitantId", "statut");

-- CreateIndex
CREATE INDEX "missions_historique_missionId_idx" ON "missions_historique"("missionId");

-- CreateIndex
CREATE INDEX "indisponibilites_userId_debut_idx" ON "indisponibilites"("userId", "debut");

-- CreateIndex
CREATE INDEX "logements_companyId_idx" ON "logements"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "logements_chantierId_batiment_numero_key" ON "logements"("chantierId", "batiment", "numero");

-- CreateIndex
CREATE INDEX "equipements_companyId_categorie_idx" ON "equipements"("companyId", "categorie");

-- CreateIndex
CREATE INDEX "equipements_chantierId_idx" ON "equipements"("chantierId");

-- CreateIndex
CREATE INDEX "plans_maintenance_companyId_statut_prochaineEcheance_idx" ON "plans_maintenance"("companyId", "statut", "prochaineEcheance");

-- CreateIndex
CREATE UNIQUE INDEX "ordres_maintenance_reference_key" ON "ordres_maintenance"("reference");

-- CreateIndex
CREATE INDEX "ordres_maintenance_companyId_statut_echeance_idx" ON "ordres_maintenance"("companyId", "statut", "echeance");

-- CreateIndex
CREATE UNIQUE INDEX "ordres_maintenance_planId_echeance_key" ON "ordres_maintenance"("planId", "echeance");

-- CreateIndex
CREATE INDEX "envois_notification_companyId_createdAt_idx" ON "envois_notification"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "envois_notification_statut_idx" ON "envois_notification"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "modeles_message_companyId_code_key" ON "modeles_message"("companyId", "code");

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES "logements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_ordreMaintenanceId_fkey" FOREIGN KEY ("ordreMaintenanceId") REFERENCES "ordres_maintenance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichiers" ADD CONSTRAINT "fichiers_ordreMaintenanceId_fkey" FOREIGN KEY ("ordreMaintenanceId") REFERENCES "ordres_maintenance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichiers" ADD CONSTRAINT "fichiers_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "garanties" ADD CONSTRAINT "garanties_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES "logements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "garanties" ADD CONSTRAINT "garanties_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES "logements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_sous_traitance" ADD CONSTRAINT "missions_sous_traitance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_sous_traitance" ADD CONSTRAINT "missions_sous_traitance_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "sav_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_sous_traitance" ADD CONSTRAINT "missions_sous_traitance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_sous_traitance" ADD CONSTRAINT "missions_sous_traitance_valideParId_fkey" FOREIGN KEY ("valideParId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_historique" ADD CONSTRAINT "missions_historique_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions_sous_traitance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions_historique" ADD CONSTRAINT "missions_historique_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indisponibilites" ADD CONSTRAINT "indisponibilites_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "indisponibilites" ADD CONSTRAINT "indisponibilites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logements" ADD CONSTRAINT "logements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logements" ADD CONSTRAINT "logements_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES "chantiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "logements" ADD CONSTRAINT "logements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES "chantiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_logementId_fkey" FOREIGN KEY ("logementId") REFERENCES "logements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_installateurId_fkey" FOREIGN KEY ("installateurId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipements" ADD CONSTRAINT "equipements_mainteneurId_fkey" FOREIGN KEY ("mainteneurId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_maintenance" ADD CONSTRAINT "plans_maintenance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_maintenance" ADD CONSTRAINT "plans_maintenance_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_maintenance" ADD CONSTRAINT "plans_maintenance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_maintenance" ADD CONSTRAINT "plans_maintenance_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_maintenance" ADD CONSTRAINT "ordres_maintenance_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_maintenance" ADD CONSTRAINT "ordres_maintenance_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans_maintenance"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_maintenance" ADD CONSTRAINT "ordres_maintenance_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "equipements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_maintenance" ADD CONSTRAINT "ordres_maintenance_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_maintenance" ADD CONSTRAINT "ordres_maintenance_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "envois_notification" ADD CONSTRAINT "envois_notification_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modeles_message" ADD CONSTRAINT "modeles_message_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
