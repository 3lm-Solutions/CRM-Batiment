-- CDC SAV 4.4: warranties and reservations of the job sites, warranty decision on a ticket

-- CreateEnum
CREATE TYPE "GarantieType" AS ENUM ('PARFAIT_ACHEVEMENT', 'BIENNALE', 'DECENNALE', 'CONSTRUCTEUR', 'CONTRAT', 'AUTRE');

-- CreateEnum
CREATE TYPE "ReserveStatut" AS ENUM ('OUVERTE', 'EN_COURS', 'LEVEE');

-- AlterTable
ALTER TABLE "sav_tickets" ADD COLUMN     "garantieId" INTEGER,
ADD COLUMN     "garantieDecision" TEXT,
ADD COLUMN     "garantieMotif" TEXT,
ADD COLUMN     "garantieDecideParId" INTEGER,
ADD COLUMN     "garantieDecideAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "fichiers" ADD COLUMN     "garantieId" INTEGER,
ADD COLUMN     "reserveId" INTEGER;

-- CreateTable
CREATE TABLE "garanties" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "chantierId" INTEGER NOT NULL,
    "type" "GarantieType" NOT NULL,
    "libelle" TEXT,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3) NOT NULL,
    "conditions" TEXT,
    "alerteNotifieeAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "garanties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserves" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "chantierId" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "localisation" TEXT,
    "origine" TEXT NOT NULL DEFAULT 'RECEPTION',
    "dateConstat" TIMESTAMP(3) NOT NULL,
    "dateEcheance" TIMESTAMP(3),
    "statut" "ReserveStatut" NOT NULL DEFAULT 'OUVERTE',
    "responsableId" INTEGER,
    "sousTraitantId" INTEGER,
    "dateLevee" TIMESTAMP(3),
    "commentaireLevee" TEXT,
    "leveeParId" INTEGER,
    "retardNotifieAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reserves_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "garanties_companyId_dateFin_idx" ON "garanties"("companyId", "dateFin");

-- CreateIndex
CREATE INDEX "garanties_chantierId_idx" ON "garanties"("chantierId");

-- CreateIndex
CREATE INDEX "reserves_companyId_statut_idx" ON "reserves"("companyId", "statut");

-- CreateIndex
CREATE INDEX "reserves_chantierId_idx" ON "reserves"("chantierId");

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_garantieId_fkey" FOREIGN KEY ("garantieId") REFERENCES "garanties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_garantieDecideParId_fkey" FOREIGN KEY ("garantieDecideParId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichiers" ADD CONSTRAINT "fichiers_garantieId_fkey" FOREIGN KEY ("garantieId") REFERENCES "garanties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichiers" ADD CONSTRAINT "fichiers_reserveId_fkey" FOREIGN KEY ("reserveId") REFERENCES "reserves"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "garanties" ADD CONSTRAINT "garanties_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "garanties" ADD CONSTRAINT "garanties_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES "chantiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES "chantiers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_leveeParId_fkey" FOREIGN KEY ("leveeParId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserves" ADD CONSTRAINT "reserves_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
