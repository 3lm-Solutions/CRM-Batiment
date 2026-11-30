-- AlterTable
ALTER TABLE "fichiers" ADD COLUMN "savInterventionId" INTEGER,
ADD COLUMN "savPhase" TEXT,
ADD COLUMN "legende" TEXT;

-- CreateIndex
CREATE INDEX "fichiers_savInterventionId_idx" ON "fichiers"("savInterventionId");

-- AddForeignKey
ALTER TABLE "fichiers" ADD CONSTRAINT "fichiers_savInterventionId_fkey" FOREIGN KEY ("savInterventionId") REFERENCES "sav_interventions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
