-- CreateTable
CREATE TABLE "sav_enquetes" (
    "id" SERIAL NOT NULL,
    "companyId" INTEGER NOT NULL,
    "ticketId" INTEGER NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "envoyeeAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "reponduAt" TIMESTAMP(3),
    "note" INTEGER,
    "commentaire" TEXT,

    CONSTRAINT "sav_enquetes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sav_enquetes_ticketId_key" ON "sav_enquetes"("ticketId");
CREATE UNIQUE INDEX "sav_enquetes_tokenHash_key" ON "sav_enquetes"("tokenHash");
CREATE INDEX "sav_enquetes_companyId_envoyeeAt_idx" ON "sav_enquetes"("companyId", "envoyeeAt");

-- AddForeignKey
ALTER TABLE "sav_enquetes" ADD CONSTRAINT "sav_enquetes_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "sav_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
