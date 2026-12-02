-- AlterTable
ALTER TABLE "sav_tickets" ADD COLUMN "retardNotifieAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "sav_tickets_companyId_dateEcheance_idx" ON "sav_tickets"("companyId", "dateEcheance");

-- Open tickets without a due date get the default one of their priority (from their creation)
UPDATE "sav_tickets"
SET "dateEcheance" = "createdAt" + CASE "priorite"
    WHEN 'URGENTE' THEN INTERVAL '1 day'
    WHEN 'HAUTE' THEN INTERVAL '3 days'
    WHEN 'NORMALE' THEN INTERVAL '7 days'
    ELSE INTERVAL '15 days'
  END
WHERE "dateEcheance" IS NULL AND "statut" NOT IN ('RESOLU', 'CLOTURE', 'REJETE');
