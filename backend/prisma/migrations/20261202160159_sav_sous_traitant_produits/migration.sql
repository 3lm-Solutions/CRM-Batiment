-- AlterTable
ALTER TABLE "sav_tickets" ADD COLUMN     "clientProduitId" INTEGER,
ADD COLUMN     "sousTraitantId" INTEGER;

-- CreateTable
CREATE TABLE "client_produits" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "clientId" INTEGER NOT NULL,
    "prestationId" INTEGER NOT NULL,
    "sousTraitantId" INTEGER,
    "chantierId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_produits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "client_produits_clientId_idx" ON "client_produits"("clientId");

-- CreateIndex
CREATE INDEX "client_produits_companyId_sousTraitantId_idx" ON "client_produits"("companyId", "sousTraitantId");

-- CreateIndex
CREATE INDEX "sav_tickets_sousTraitantId_idx" ON "sav_tickets"("sousTraitantId");

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_clientProduitId_fkey" FOREIGN KEY ("clientProduitId") REFERENCES "client_produits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sav_tickets" ADD CONSTRAINT "sav_tickets_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_produits" ADD CONSTRAINT "client_produits_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_produits" ADD CONSTRAINT "client_produits_prestationId_fkey" FOREIGN KEY ("prestationId") REFERENCES "prestations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_produits" ADD CONSTRAINT "client_produits_sousTraitantId_fkey" FOREIGN KEY ("sousTraitantId") REFERENCES "sous_traitants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_produits" ADD CONSTRAINT "client_produits_chantierId_fkey" FOREIGN KEY ("chantierId") REFERENCES "chantiers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
