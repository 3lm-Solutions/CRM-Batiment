import request from 'supertest';
import type { App } from 'supertest/types';
import {
  LLM_VISION_CLIENT,
  type LlmClient,
  type LlmMessage,
} from '../src/modules/ia/assistant/llm/llm.client';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

/** Fake vision model: answers what the test prepared, records what it received. */
class FakeLlm implements LlmClient {
  readonly name = 'fake';
  next: unknown = null;
  last: LlmMessage[] = [];
  completeJson(messages: LlmMessage[]): Promise<unknown> {
    this.last = messages;
    return this.next instanceof Error ? Promise.reject(this.next) : Promise.resolve(this.next);
  }
}

const sure = {
  fournisseur: 1,
  numeroFacture: 1,
  dateFacture: 1,
  montantHT: 1,
  montantTVA: 1,
  montantTTC: 1,
};

/** 24/11 (mobile partie 3) — OCR of supplier invoices and delivery notes. */
describe('OCR facture fournisseur et bon de livraison (e2e)', () => {
  const tag = `e2e-ocr-${Date.now()}`;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  describe('sans modèle vision', () => {
    let t: TestApp;
    beforeAll(async () => {
      t = await createTestApp();
    });
    afterAll(() => t.close());

    it('says the AI is not configured (the phone then lets the user type the values)', async () => {
      const chef = await t.tokenFor(SEED.chef);
      const res = await request(t.http)
        .post('/api/v1/ocr/facture-fournisseur')
        .set(auth(chef))
        .attach('photo', PNG, 'facture.png')
        .expect(422);
      expect(res.body.code).toBe('IA_NON_CONFIGUREE');
    });
  });

  describe('avec un modèle vision (simulé)', () => {
    let t: TestApp;
    let http: App;
    const llm = new FakeLlm();
    let admin: string;
    let chef: string;
    let fournisseur: string;
    let clientId: number;
    let chantierId: number;
    let commandeId: number;
    let ligneId: number;

    beforeAll(async () => {
      t = await createTestApp([], [{ provide: LLM_VISION_CLIENT, useValue: llm }]);
      http = t.http;
      admin = await t.tokenFor(SEED.admin);
      chef = await t.tokenFor(SEED.chef);
      fournisseur = await t.tokenFor(SEED.fournisseur);
      const chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;
      clientId = (
        await request(http)
          .post('/api/v1/clients')
          .set(auth(admin))
          .send({ nom: `${tag} Morel` })
          .expect(201)
      ).body.id;
      chantierId = (
        await request(http)
          .post('/api/v1/chantiers')
          .set(auth(admin))
          .send({ clientId, adresse: '3 rue du Port, Bizerte', chefChantierId: chefId })
          .expect(201)
      ).body.id;
      const materiau = await t.prisma.materiau.findFirstOrThrow({
        where: { actif: true, fournisseur: { actif: true } },
      });
      const cmd = await request(http)
        .post('/api/v1/commandes-fournisseur')
        .set(auth(admin))
        .send({
          fournisseurId: materiau.fournisseurId,
          chantierId,
          lignes: [{ materiauId: materiau.id, quantite: 10 }],
          notes: tag,
        })
        .expect(201);
      commandeId = cmd.body.id;
      ligneId = cmd.body.lignes[0].id;
    });

    afterAll(async () => {
      await t.prisma.commandeFournisseur.deleteMany({ where: { notes: tag } });
      await t.prisma.chantier.deleteMany({ where: { id: chantierId } });
      await t.prisma.client.deleteMany({ where: { id: clientId } });
      await t.close();
    });

    it('reads an invoice and flags the amounts that do not add up', async () => {
      llm.next = {
        lisible: true,
        fournisseur: 'Point P',
        numeroFacture: 'FA-118',
        dateFacture: '17/11/2026',
        montantHT: '1 000,00',
        montantTVA: 200,
        montantTTC: 1250,
        confiance: sure,
      };
      const res = await request(http)
        .post('/api/v1/ocr/facture-fournisseur')
        .set(auth(chef))
        .attach('photo', PNG, 'facture.png')
        .expect(200);
      expect(res.body.modeIA).toBe(true);
      expect(res.body.valeurs).toMatchObject({
        numeroFacture: 'FA-118',
        dateFacture: '2026-11-17',
        montantHT: 1000,
      });
      expect(res.body.champsDouteux).toEqual(['montantHT', 'montantTVA', 'montantTTC']);
      expect(llm.last[1].images?.[0]).toMatch(/^data:image\/png;base64,/);
    });

    it('reads a delivery note against the order lines (an unknown id is dropped)', async () => {
      llm.next = {
        lisible: true,
        numeroBL: 'BL-55',
        fournisseur: 'Point P',
        lignes: [
          { libelle: 'Colle C2', quantite: 8, unite: 'sac', ligneId, confiance: 0.95 },
          { libelle: 'Croisillons', quantite: 2, unite: null, ligneId: 999999, confiance: 0.9 },
        ],
      };
      const res = await request(http)
        .post('/api/v1/ocr/bon-livraison')
        .set(auth(chef))
        .field('commandeId', String(commandeId))
        .attach('photo', PNG, 'bl.png')
        .expect(200);
      expect(res.body.lignes).toEqual([
        expect.objectContaining({ libelle: 'Colle C2', quantite: 8, ligneId, douteux: false }),
        expect.objectContaining({ libelle: 'Croisillons', ligneId: null }),
      ]);
      // the model was given the lines of the order, never a price
      expect(llm.last[0].content).toContain(`#${ligneId}`);
      expect(llm.last[0].content).not.toMatch(/€|prix/i);
    });

    it('refuses a PDF, a missing photo, an AI failure and a supplier account', async () => {
      const pdf = await request(http)
        .post('/api/v1/ocr/facture-fournisseur')
        .set(auth(chef))
        .attach('photo', PDF, 'facture.pdf')
        .expect(422);
      expect(pdf.body.code).toBe('FICHIER_TYPE_REFUSE');

      const vide = await request(http)
        .post('/api/v1/ocr/facture-fournisseur')
        .set(auth(chef))
        .expect(422);
      expect(vide.body.code).toBe('PHOTO_MANQUANTE');

      llm.next = new Error('timeout');
      const panne = await request(http)
        .post('/api/v1/ocr/bon-livraison')
        .set(auth(chef))
        .field('commandeId', String(commandeId))
        .attach('photo', PNG, 'bl.png')
        .expect(422);
      expect(panne.body.code).toBe('IA_OCR_INDISPONIBLE');

      await request(http)
        .post('/api/v1/ocr/facture-fournisseur')
        .set(auth(fournisseur))
        .attach('photo', PNG, 'facture.png')
        .expect(403);
    });
  });
});
