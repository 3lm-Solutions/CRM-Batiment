-- AlterTable
ALTER TABLE "sav_interventions" ADD COLUMN "signatureClientBase64" TEXT,
ADD COLUMN "signataireNom" TEXT,
ADD COLUMN "signeeAt" TIMESTAMP(3),
ADD COLUMN "clientAccepte" BOOLEAN,
ADD COLUMN "reservesClient" TEXT;
