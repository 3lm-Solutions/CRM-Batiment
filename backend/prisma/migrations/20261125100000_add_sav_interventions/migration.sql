-- CreateEnum
CREATE TYPE "SavInterventionStatut" AS ENUM ('PLANIFIEE', 'EN_COURS', 'REALISEE', 'ANNULEE');

-- CreateTable
CREATE TABLE "sav_interventions" (
    "id" SERIAL NOT NULL,
    "ticketId" INTEGER NOT NULL,
    "technicienId" INTEGER,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "statut" "SavInterventionStatut" NOT NULL DEFAULT 'PLANIFIEE',
    "consignes" TEXT,
    "diagnostic" TEXT,
    "travaux" TEXT,
    "piecesUtilisees" TEXT,
    "motif" TEXT,
    "nbReports" INTEGER NOT NULL DEFAULT 0,
    "demarreeAt" TIMESTAMP(3),
    "realiseeAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sav_interventions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sav_interventions_ticketId_idx" ON "sav_interventions"("ticketId");
CREATE INDEX "sav_interventions_technicienId_debut_idx" ON "sav_interventions"("technicienId", "debut");

-- AddForeignKey
ALTER TABLE "sav_interventions" ADD CONSTRAINT "sav_interventions_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "sav_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sav_interventions" ADD CONSTRAINT "sav_interventions_technicienId_fkey" FOREIGN KEY ("technicienId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
