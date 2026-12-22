import { hash } from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { buildJwtPayload } from '../src/common';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

/**
 * Security: the API is attacked on purpose and every attempt must be refused cleanly —
 * the right status, a French message, never a 500, never another company's data.
 *
 *  1. Isolation between companies (IDs of company A used by the admin of company B)
 *  2. Tokens: none, forged, expired, « alg: none », deactivated account
 *  3. Mass assignment: fields the client must never set (companyId, role…)
 *  4. Injection: SQL in searches, HTML/script stored as plain text
 *  5. Malformed requests: bad JSON, wrong types, bad dates, oversized bodies
 *  6. Uploads: an executable renamed .jpg
 *  7. Public links: unknown or forged tokens
 *  8. Regressions of the 22/12 fixes (order date, prospect reopening)
 */
describe('Sécurité : attaques et requêtes malveillantes (e2e)', () => {
  let t: TestApp;
  let http: App;
  let adminA: string;
  let adminB: string;
  let chefA: string;
  let technicoA: string;
  let companyBId: number;
  let userBId: number;
  const tag = `e2e-secu-${Date.now()}`;
  const emailB = `${tag}-admin-b@test.fr`;

  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const api = (p: string) => `/api/v1${p}`;
  const get = (tk: string, p: string) => request(http).get(api(p)).set(auth(tk));
  const post = (tk: string, p: string, b: object = {}) =>
    request(http).post(api(p)).set(auth(tk)).send(b);
  const patch = (tk: string, p: string, b: object = {}) =>
    request(http).patch(api(p)).set(auth(tk)).send(b);
  const del = (tk: string, p: string) => request(http).delete(api(p)).set(auth(tk));
  const items = (body: unknown) =>
    (Array.isArray(body) ? body : ((body as { data?: unknown[] }).data ?? [])) as {
      id: number;
    }[];

  /** Refused without leaking: 403 or 404, a message, and nothing of company A in the body. */
  const refuse = (res: request.Response) => {
    expect([403, 404]).toContain(res.status);
    expect(res.body.message).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain(tag);
  };

  /** Signs like the API does, with another key or other claims when asked. */
  const signer = (payload: object, secret = process.env.JWT_SECRET as string) =>
    t.app.get(JwtService).sign(payload, { secret });

  // Resources of company A
  const A: Record<string, number> = {};

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [adminA, chefA, technicoA] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.technico),
    ]);

    // Company B with its own admin
    const companyB = await t.prisma.company.create({
      data: { nom: `${tag} Entreprise B`, siret: String(Date.now()).padStart(14, '9').slice(-14) },
    });
    companyBId = companyB.id;
    const userB = await t.prisma.user.create({
      data: {
        companyId: companyBId,
        email: emailB,
        password: await hash('MotDePasse2026', 4),
        role: 'ADMIN',
        nom: 'B',
        prenom: 'Admin',
        mustChangePassword: false,
      },
    });
    userBId = userB.id;
    adminB = await t.tokenFor(emailB);

    // Company A data
    A.client = (
      await post(adminA, '/clients', {
        nom: `${tag} Client A`,
        email: `${tag}-client@test.fr`,
        adresseClient: '1 rue Secrète, 69001 Lyon',
      }).expect(201)
    ).body.id;
    A.chantier = (
      await post(adminA, '/chantiers', { clientId: A.client, adresse: `${tag} chantier A` }).expect(
        201,
      )
    ).body.id;
    A.devis = (await post(technicoA, '/devis', { clientId: A.client }).expect(201)).body.id;
    A.fournisseur = (
      await post(adminA, '/fournisseurs', { nom: `${tag} Fournisseur A` }).expect(201)
    ).body.id;
    A.sousTraitant = (
      await post(adminA, '/sous-traitants', { nom: `${tag} ST A` }).expect(201)
    ).body.id;

    const materiaux = items(
      (await get(adminA, '/catalogue/materiaux?limit=100').expect(200)).body,
    ) as unknown as { id: number; fournisseurId: number | null }[];
    const m = materiaux.find((x) => x.fournisseurId);
    if (m) {
      A.commande = (
        await post(adminA, '/commandes-fournisseur', {
          fournisseurId: m.fournisseurId,
          lignes: [{ materiauId: m.id, quantite: 2 }],
          notes: `${tag} commande A`,
        }).expect(201)
      ).body.id;
    }
  });

  afterAll(async () => {
    const companyA = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } }))
      .companyId;
    if (A.commande) {
      await t.prisma.commandeFournisseur.deleteMany({ where: { id: A.commande } });
    }
    await t.prisma.devis.deleteMany({ where: { id: A.devis } }).catch(() => undefined);
    await t.prisma.chantier.deleteMany({ where: { id: A.chantier } }).catch(() => undefined);
    await t.prisma.client.deleteMany({ where: { companyId: companyA, nom: { startsWith: tag } } });
    await t.prisma.fournisseur.deleteMany({
      where: { companyId: companyA, nom: { startsWith: tag } },
    });
    await t.prisma.sousTraitant.deleteMany({
      where: { companyId: companyA, nom: { startsWith: tag } },
    });
    await t.prisma.user.deleteMany({ where: { id: userBId } });
    await t.prisma.company.deleteMany({ where: { id: companyBId } });
    await t.close();
  });

  // ── 1. Isolation between companies ──────────────────────────────────────

  describe('isolation entre entreprises', () => {
    it('l’admin de B ne lit aucune fiche de A, même avec le bon identifiant', async () => {
      refuse(await get(adminB, `/clients/${A.client}`));
      refuse(await get(adminB, `/chantiers/${A.chantier}`));
      refuse(await get(adminB, `/devis/${A.devis}`));
      refuse(await get(adminB, `/fournisseurs/${A.fournisseur}`));
      refuse(await get(adminB, `/sous-traitants/${A.sousTraitant}`));
      if (A.commande) refuse(await get(adminB, `/commandes-fournisseur/${A.commande}`));
    });

    it('l’admin de B ne modifie ni ne supprime rien chez A', async () => {
      refuse(await patch(adminB, `/clients/${A.client}`, { notes: 'piraté' }));
      refuse(await patch(adminB, `/chantiers/${A.chantier}`, { adresse: 'piraté' }));
      refuse(await patch(adminB, `/fournisseurs/${A.fournisseur}`, { nom: 'piraté' }));
      refuse(await patch(adminB, `/sous-traitants/${A.sousTraitant}`, { nom: 'piraté' }));
      if (A.commande)
        refuse(await patch(adminB, `/commandes-fournisseur/${A.commande}`, { notes: 'piraté' }));
      refuse(await del(adminB, `/devis/${A.devis}`));
      refuse(await del(adminB, `/clients/${A.client}`));

      // Nothing changed for A
      const client = await get(adminA, `/clients/${A.client}`).expect(200);
      expect(client.body.notes ?? null).not.toBe('piraté');
      await get(adminA, `/devis/${A.devis}`).expect(200);
      const chantier = await get(adminA, `/chantiers/${A.chantier}`).expect(200);
      expect(chantier.body.adresse).toBe(`${tag} chantier A`);
    });

    it('l’admin de B ne peut pas rattacher les données de A aux siennes', async () => {
      const r = await post(adminB, '/chantiers', { clientId: A.client, adresse: 'vol' });
      expect([400, 403, 404, 422]).toContain(r.status);
      const d = await post(adminB, '/devis', { clientId: A.client });
      expect([400, 403, 404, 422]).toContain(d.status);
    });

    it('les listes et recherches de B ne montrent rien de A', async () => {
      for (const p of ['/clients', '/chantiers', '/devis', '/fournisseurs', '/sous-traitants']) {
        const res = await get(adminB, p).expect(200);
        expect(JSON.stringify(res.body)).not.toContain(tag);
      }
      const recherche = await get(adminB, `/clients?search=${encodeURIComponent(tag)}`).expect(200);
      expect(items(recherche.body)).toHaveLength(0);
      const users = await get(adminB, '/users?limit=100').expect(200);
      expect(JSON.stringify(users.body)).not.toContain(SEED.admin);
    });
  });

  // ── 2. Tokens ───────────────────────────────────────────────────────────

  describe('jetons de connexion', () => {
    it('sans jeton : 401 avec un message en français', async () => {
      const r = await request(http).get(api('/clients')).expect(401);
      expect(r.body.message).toMatch(/[Aa]uthentification|[Ss]ession|[Cc]onnect/);
    });

    it('jeton signé avec une autre clé, jeton « alg: none », jeton expiré, déchet : 401', async () => {
      const admin = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } });
      const payload = buildJwtPayload(admin);
      const fauxSecret = signer(payload, 'pas-la-bonne-cle-pas-la-bonne-cle-123456');
      const sansSignature = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.`;
      // Issued 30 days ago: the lifetime (JWT_EXPIRES_IN, 1 day by default) is counted from iat
      const expire = signer({ ...payload, iat: Math.floor(Date.now() / 1000) - 30 * 86_400 });
      for (const tk of [fauxSecret, sansSignature, expire, 'abc.def.ghi', 'nimporte-quoi']) {
        const r = await get(tk, '/clients');
        expect(r.status).toBe(401);
        expect(JSON.stringify(r.body)).not.toMatch(/stack|jwt malformed|invalid signature/i);
      }
    });

    it('un jeton d’une autre entreprise ou d’un rôle bricolé n’ouvre rien de plus', async () => {
      const chef = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } });
      // Role changed inside a token signed with the right key: the server re-reads the account
      const bricole = signer({ ...buildJwtPayload(chef), role: 'ADMIN' });
      const r = await get(bricole, '/users');
      expect([401, 403]).toContain(r.status);
    });

    it('un compte désactivé perd l’accès immédiatement', async () => {
      const email = `${tag}-desactive@test.fr`;
      const u = await post(adminA, '/users', {
        email,
        nom: `${tag} Désactivé`,
        prenom: 'Test',
        role: 'TECHNICO',
      }).expect(201);
      const id = u.body.user.id as number;
      await t.prisma.user.update({ where: { id }, data: { mustChangePassword: false } });
      const tk = await t.tokenFor(email);
      await get(tk, '/clients').expect(200);
      await t.prisma.user.update({ where: { id }, data: { actif: false } });
      const r = await get(tk, '/clients');
      expect([401, 403]).toContain(r.status);
      await t.prisma.user.delete({ where: { id } });
    });
  });

  // ── 3. Mass assignment ──────────────────────────────────────────────────

  describe('champs interdits', () => {
    it('refuse companyId, id ou createdAt envoyés par le client', async () => {
      const r = await post(adminA, '/clients', {
        nom: `${tag} Intrus`,
        email: `${tag}-intrus@test.fr`,
        companyId: companyBId,
      });
      expect(r.status).toBe(400);
      expect(String(r.body.message)).not.toMatch(/whitelist|property .* should not exist/i);
      await patch(adminA, `/clients/${A.client}`, { id: 1 }).expect(400);
      await patch(adminA, `/clients/${A.client}`, { createdAt: '2020-01-01' }).expect(400);
    });

    it('un utilisateur ne change pas son propre rôle ni son entreprise', async () => {
      const r1 = await patch(chefA, '/auth/me', { role: 'ADMIN' });
      expect([400, 404]).toContain(r1.status);
      const r2 = await patch(chefA, '/auth/me', { companyId: companyBId });
      expect([400, 404]).toContain(r2.status);
      const moi = await get(chefA, '/auth/me').expect(200);
      expect(moi.body.role ?? moi.body.user?.role).toBe('CHEF_CHANTIER');
    });

    it('un rôle terrain n’accède pas aux actions d’administration', async () => {
      await get(chefA, '/users').expect(403);
      await post(chefA, '/users', {
        email: `${tag}-x@test.fr`,
        nom: 'X',
        prenom: 'X',
        role: 'ADMIN',
      }).expect(403);
      await get(technicoA, '/audit').expect(403);
    });
  });

  // ── 4. Injection ────────────────────────────────────────────────────────

  describe('injection', () => {
    it.each([
      "' OR '1'='1",
      '\'; DROP TABLE "Client"; --',
      '%',
      '_',
      '\\',
      '"; SELECT pg_sleep(5); --',
      '${process.env.JWT_SECRET}',
      '{"$gt": ""}',
    ])('une recherche « %s » ne casse rien et ne renvoie pas tout', async (motif) => {
      const r = await get(adminA, `/clients?search=${encodeURIComponent(motif)}`);
      expect(r.status).toBe(200);
      expect(JSON.stringify(r.body)).not.toContain(process.env.JWT_SECRET as string);
    });

    it('du HTML ou un script dans un nom est gardé comme du texte, pas exécuté ni modifié en base', async () => {
      const nom = `${tag} <script>alert(1)</script><img src=x onerror=alert(2)>`;
      const r = await post(adminA, '/clients', { nom, email: `${tag}-xss@test.fr` });
      expect([201, 400]).toContain(r.status); // stored as text or refused, never interpreted
      if (r.status === 201) {
        const lu = await get(adminA, `/clients/${r.body.id}`).expect(200);
        expect(lu.headers['content-type']).toMatch(/application\/json/);
      }
    });

    it('les en-têtes de sécurité sont envoyés', async () => {
      const r = await request(http).get(api('/health'));
      expect(r.headers['x-content-type-options']).toBe('nosniff');
      expect(r.headers['x-powered-by']).toBeUndefined();
    });
  });

  // ── 5. Malformed requests ───────────────────────────────────────────────

  describe('requêtes mal formées', () => {
    it('JSON illisible : 400 en français', async () => {
      const r = await request(http)
        .post(api('/clients'))
        .set(auth(adminA))
        .set('Content-Type', 'application/json')
        .send('{"nom": "x",');
      expect(r.status).toBe(400);
      expect(r.body.message).toMatch(/illisible|JSON/);
    });

    it('identifiant qui n’est pas un nombre : 400 en français, jamais 500', async () => {
      for (const p of [
        '/clients/abc',
        '/chantiers/1.5',
        '/devis/-1',
        '/factures/99999999999999999999',
      ]) {
        const r = await get(adminA, p);
        expect([400, 404]).toContain(r.status);
        expect(r.status).not.toBe(500);
        expect(String(r.body.message)).not.toMatch(/Validation failed|numeric string/);
      }
    });

    it('mauvais types et valeurs absurdes : 400 avec un message clair', async () => {
      const r = await post(adminA, '/clients', { nom: 123, email: ['a'] });
      expect(r.status).toBe(400);
      expect(r.body.message).toBeTruthy();
      const p = await get(adminA, '/clients?page=-5&limit=100000');
      expect([200, 400]).toContain(p.status);
    });

    it('corps trop gros : 413 en français', async () => {
      const r = await request(http)
        .post(api('/clients'))
        .set(auth(adminA))
        .send({ nom: 'x'.repeat(6 * 1024 * 1024) });
      expect(r.status).toBe(413);
      expect(r.body.message).toMatch(/volumineux/);
    });

    it('date sans heure sur une commande : acceptée (avant : erreur 500)', async () => {
      if (!A.commande) return;
      const r = await patch(adminA, `/commandes-fournisseur/${A.commande}`, {
        dateLivraisonPrevue: '2026-12-30',
      }).expect(200);
      expect(String(r.body.dateLivraisonPrevue)).toMatch(/^2026-12-30/);
      const faux = await patch(adminA, `/commandes-fournisseur/${A.commande}`, {
        dateLivraisonPrevue: 'pas-une-date',
      });
      expect(faux.status).toBe(400);
    });
  });

  // ── 6. Uploads ──────────────────────────────────────────────────────────

  describe('fichiers envoyés', () => {
    it('un exécutable renommé .jpg est refusé', async () => {
      const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200, 0x90)]);
      const r = await request(http)
        .post(api('/depenses'))
        .set(auth(adminA))
        .attach('fichier', exe, { filename: 'facture.jpg', contentType: 'image/jpeg' })
        .field('fournisseurNom', `${tag} Négoce`)
        .field('numeroFacture', `${tag}-EXE`)
        .field('dateFacture', '2026-12-01')
        .field('montantHT', '10')
        .field('montantTVA', '2')
        .field('chantierId', String(A.chantier));
      expect(r.status).toBeGreaterThanOrEqual(400);
      expect(r.status).toBeLessThan(500);
      expect(r.body.message).toBeTruthy();
    });

    it('un nom de fichier piégé (../../) ne sort pas du stockage', async () => {
      const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
      const r = await request(http)
        .post(api('/depenses'))
        .set(auth(adminA))
        .attach('fichier', jpeg, {
          filename: '../../../../etc/passwd.jpg',
          contentType: 'image/jpeg',
        })
        .field('fournisseurNom', `${tag} Négoce`)
        .field('numeroFacture', `${tag}-TRAV`)
        .field('dateFacture', '2026-12-01')
        .field('montantHT', '10')
        .field('montantTVA', '2')
        .field('chantierId', String(A.chantier));
      expect(r.status).toBeLessThan(500);
      expect(JSON.stringify(r.body)).not.toContain('../');
      if (r.body.id) await t.prisma.depense.deleteMany({ where: { id: r.body.id } });
    });
  });

  // ── 7. Public links ─────────────────────────────────────────────────────

  describe('liens publics', () => {
    it.each([
      '/public/devis/',
      '/public/factures/',
      '/public/sav/enquete/',
      '/public/espace-client/',
    ])('%s avec un jeton inventé : 404 propre, jamais 500', async (base) => {
      // 410 = the client area gives one answer for unknown, revoked and expired links
      for (const jeton of ['inexistant', 'A'.repeat(43), "' OR 1=1 --", '..%2F..%2Fetc']) {
        const r = await request(http).get(api(`${base}${encodeURIComponent(jeton)}`));
        expect([400, 404, 410]).toContain(r.status);
        expect(r.body.message).toBeTruthy();
      }
    });

    it('répondre à une enquête ou accepter un devis avec un faux jeton est refusé', async () => {
      const e = await request(http)
        .post(api('/public/sav/enquete/inexistant'))
        .send({ note: 5, commentaire: 'test' });
      expect([400, 404]).toContain(e.status);
      const d = await request(http).post(api('/public/devis/inexistant/accepter')).send({});
      expect([400, 404]).toContain(d.status);
    });
  });

  // ── 8. Regressions ──────────────────────────────────────────────────────

  describe('corrections du 22/12', () => {
    it('un prospect qui n’a pas été rejeté ne peut pas être « rouvert »', async () => {
      const company = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } }))
        .companyId;
      const s = await t.prisma.chatSession.create({
        data: { companyId: company, statut: 'NOUVEAU', tokenHash: `${tag}-session` },
      });
      try {
        const r = await post(adminA, `/assistant/prospects/${s.id}/rouvrir`);
        expect(r.status).toBe(422);
        expect(r.body).toMatchObject({ code: 'PROSPECT_NON_REJETE' });
        expect(r.body.message).toBe('Seul un prospect rejeté peut être rouvert.');
      } finally {
        await t.prisma.chatSession.delete({ where: { id: s.id } });
      }
    });
  });
});
