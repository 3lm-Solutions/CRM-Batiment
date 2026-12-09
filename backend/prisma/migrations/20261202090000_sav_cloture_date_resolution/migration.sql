-- Tickets closed directly (without RESOLU) had no resolution date: use the closing date from the history
UPDATE "sav_tickets" t
SET "dateResolution" = h."createdAt"
FROM (
  SELECT "ticketId", MAX("createdAt") AS "createdAt"
  FROM "sav_ticket_historique"
  WHERE "statut" = 'CLOTURE'
  GROUP BY "ticketId"
) h
WHERE t."id" = h."ticketId" AND t."statut" = 'CLOTURE' AND t."dateResolution" IS NULL;
