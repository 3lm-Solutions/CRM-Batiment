import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const ANNUAIRE = 'recherche-entreprises.api.gouv.fr';
const SIRET = '73282932000074';
const AUTRE_SIRET = '73282932000082';
const TVA = 'FR44732829320';

const reponseAnnuaire = {
  results: [
    {
      siren: '732829320',
      nom_complet: 'BATI PRO',
      etat_administratif: 'A',
      siege: { siret: SIRET, adresse: '1 rue du Port 7000 Bizerte', etat_administratif: 'A' },
      matching_etablissements: [
        { siret: AUTRE_SIRET, adresse: '2 rue Neuve', etat_administratif: 'F' },
      ],
    },
  ],
};

/** Company lookup by SIRET / VAT number: our clients + the State directory (simulated). */
describe('Recherche d’entreprise (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let agent: string;
  let fournisseur: string;
  let clientId: number;
  let annuaireEnPanne = false;
  const tag = `e2e-siret-${Date.now()}`;
  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const chercher = (tk: string, q: string) =>
    request(http).get('/api/v1/clients/recherche-entreprise').query({ q }).set(auth(tk));

  beforeAll(async () => {
    const vraiFetch = globalThis.fetch;
    jest.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
      const adresse = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;
      if (!adresse.includes(ANNUAIRE)) return vraiFetch(url, init);
      if (annuaireEnPanne) return Promise.reject(new Error('panne'));
      return Promise.resolve(new Response(JSON.stringify(reponseAnnuaire), { status: 200 }));
    });
    t = await createTestApp();
    http = t.http;
    [admin, agent, fournisseur] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.agentSav),
      t.tokenFor(SEED.fournisseur),
    ]);
    const c = await request(http)
      .post('/api/v1/clients')
      .set(auth(admin))
      .send({
        typeClient: 'PROFESSIONNEL',
        nom: `${tag} Bati Pro`,
        siret: '732 829 320 00074',
        tvaIntracom: TVA,
      })
      .expect(201);
    clientId = c.body.id;
  });

  afterAll(async () => {
    await t.prisma.client.deleteMany({ where: { nom: { startsWith: tag } } });
    jest.restoreAllMocks();
    await t.close();
  });

  it('refuses what is not a SIREN, a SIRET or a French VAT number', async () => {
    const r = await chercher(admin, 'abc').expect(400);
    expect(r.body.code).toBe('NUMERO_INVALIDE');
    await chercher(admin, 'FR00732829320').expect(400);
  });

  it('finds our client: same establishment by SIRET (even saved with spaces), same company otherwise', async () => {
    const meme = await chercher(admin, SIRET).expect(200);
    expect(meme.body.clients).toEqual([
      expect.objectContaining({ id: clientId, correspondance: 'ETABLISSEMENT' }),
    ]);
    const autre = await chercher(admin, AUTRE_SIRET).expect(200);
    expect(autre.body.clients).toEqual([
      expect.objectContaining({ id: clientId, correspondance: 'ENTREPRISE' }),
    ]);
    const parTva = await chercher(admin, 'fr 44 732 829 320').expect(200);
    expect(parTva.body.clients).toEqual([
      expect.objectContaining({ id: clientId, correspondance: 'ENTREPRISE' }),
    ]);
    const sansLui = await request(http)
      .get('/api/v1/clients/recherche-entreprise')
      .query({ q: SIRET, excludeId: clientId })
      .set(auth(admin))
      .expect(200);
    expect(sansLui.body.clients).toEqual([]);
  });

  it('returns the establishments of the directory, the typed one first', async () => {
    const r = await chercher(admin, AUTRE_SIRET).expect(200);
    expect(r.body.annuaire).toBe('OK');
    expect(r.body.numero).toEqual({ siren: '732829320', siret: AUTRE_SIRET, tva: TVA });
    expect(r.body.etablissements.map((e: { siret: string }) => e.siret)).toEqual([
      AUTRE_SIRET,
      SIRET,
    ]);
    expect(r.body.etablissements[0]).toMatchObject({
      actif: false,
      raisonSociale: 'BATI PRO',
      tvaIntracom: TVA,
    });
  });

  it('directory down: our clients still come back, never a server error', async () => {
    annuaireEnPanne = true;
    const r = await chercher(admin, SIRET).expect(200);
    annuaireEnPanne = false;
    expect(r.body.annuaire).toBe('INDISPONIBLE');
    expect(r.body.etablissements).toEqual([]);
    expect(r.body.clients).toHaveLength(1);
  });

  it('same roles as creating a client', async () => {
    await chercher(agent, SIRET).expect(200);
    await chercher(fournisseur, SIRET).expect(403);
  });

  it('creating with the same SIRET is a duplicate; the same VAT number with another SIRET is not', async () => {
    const dto = {
      typeClient: 'PROFESSIONNEL',
      nom: `${tag} Doublon`,
      siret: SIRET,
      telephone: '0700000001',
    };
    const conflit = await request(http)
      .post('/api/v1/clients?verifierDoublons=true')
      .set(auth(admin))
      .send(dto)
      .expect(409);
    expect(conflit.body.code).toBe('CLIENT_EXISTANT');
    expect(conflit.body.details.doublons[0]).toMatchObject({
      id: clientId,
      correspondances: ['SIRET'],
    });
    await request(http)
      .post('/api/v1/clients?verifierDoublons=true')
      .set(auth(admin))
      .send({ ...dto, siret: AUTRE_SIRET, tvaIntracom: TVA, nom: `${tag} Agence` })
      .expect(201);
  });
});
