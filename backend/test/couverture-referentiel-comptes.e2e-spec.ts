import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

/**
 * Coverage of the actions no other e2e test called (11/12): project types, catalogue
 * (labour services, categories, sub-categories, options, prestations, materials), products
 * of a client, unarchive, supplier account link, account activation, own profile and signature.
 */
describe('Couverture : référentiel, comptes et rôles (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  let chef: string;
  let agentSav: string;
  let fournisseurTk: string;
  const tag = `e2e-cov-ref-${Date.now()}`;
  const users: number[] = [];
  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const api = (p: string) => `/api/v1${p}`;
  const get = (tk: string, p: string) => request(http).get(api(p)).set(auth(tk));
  const post = (tk: string, p: string, b: object = {}) =>
    request(http).post(api(p)).set(auth(tk)).send(b);
  const patch = (tk: string, p: string, b: object = {}) =>
    request(http).patch(api(p)).set(auth(tk)).send(b);
  const put = (tk: string, p: string, b: object = {}) =>
    request(http).put(api(p)).set(auth(tk)).send(b);
  const del = (tk: string, p: string) => request(http).delete(api(p)).set(auth(tk));

  const nouveauCompte = async (role: string, lien: object = {}) => {
    const email = `${tag}-${role.toLowerCase()}-${users.length}@test.fr`;
    const res = await post(admin, '/users', {
      email,
      nom: `${tag} ${role}`,
      prenom: 'Test',
      role,
      ...lien,
    }).expect(201);
    users.push(res.body.user.id as number);
    return { id: res.body.user.id as number, email };
  };

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico, chef, agentSav, fournisseurTk] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.technico),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.agentSav),
      t.tokenFor(SEED.fournisseur),
    ]);
  });

  afterAll(async () => {
    const companyId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } }))
      .companyId;
    await t.prisma.fournisseur.deleteMany({ where: { companyId, nom: { startsWith: tag } } });
    await t.prisma.user.deleteMany({ where: { id: { in: users } } });
    await t.close();
  });

  // ── Types de projet ─────────────────────────────────────────────────────

  it('types de projet : créer, voir, modifier, désactiver, supprimer (admin seulement)', async () => {
    await post(technico, '/types-projet', { nom: `${tag} TP` }).expect(403);
    const tp = await post(admin, '/types-projet', { nom: `${tag} TP`, description: 'Test' }).expect(
      201,
    );
    const id = tp.body.id as number;

    const vu = await get(chef, `/types-projet/${id}`).expect(200);
    expect(vu.body.nom).toBe(`${tag} TP`);

    await patch(technico, `/types-projet/${id}`, { nom: 'x' }).expect(403);
    const modifie = await patch(admin, `/types-projet/${id}`, {
      nom: `${tag} TP2`,
      actif: false,
    }).expect(200);
    expect(modifie.body.nom).toBe(`${tag} TP2`);
    expect(modifie.body.actif).toBe(false);

    await del(technico, `/types-projet/${id}`).expect(403);
    await del(admin, `/types-projet/${id}`).expect(204);
    await get(admin, `/types-projet/${id}`).expect(404);
  });

  // ── Catalogue ───────────────────────────────────────────────────────────

  it('main-d’œuvre : liste, fiche, modification, suppression', async () => {
    const s = await post(admin, '/catalogue/services-mo', {
      nom: `${tag} Pose`,
      unite: 'M2',
      prixUnitaire: 25,
    }).expect(201);
    const id = s.body.id as number;

    const liste = await get(
      technico,
      `/catalogue/services-mo?search=${encodeURIComponent(tag)}`,
    ).expect(200);
    expect(JSON.stringify(liste.body)).toContain(`${tag} Pose`);
    const fiche = await get(chef, `/catalogue/services-mo/${id}`).expect(200);
    expect(fiche.body.nom).toBe(`${tag} Pose`);

    await patch(technico, `/catalogue/services-mo/${id}`, { prixUnitaire: 1 }).expect(403);
    const m = await patch(admin, `/catalogue/services-mo/${id}`, { prixUnitaire: 30 }).expect(200);
    expect(Number(m.body.prixUnitaire)).toBe(30);

    await del(technico, `/catalogue/services-mo/${id}`).expect(403);
    await del(admin, `/catalogue/services-mo/${id}`).expect(204);
    await get(admin, `/catalogue/services-mo/${id}`).expect(404);
  });

  it('catégories, sous-catégories, prestation, option et matériau', async () => {
    const cat = await post(admin, '/catalogue/categories', { nom: `${tag} Cat` }).expect(201);
    const catId = cat.body.id as number;
    await patch(technico, `/catalogue/categories/${catId}`, { nom: 'x' }).expect(403);
    const catModif = await patch(admin, `/catalogue/categories/${catId}`, {
      nom: `${tag} Cat2`,
    }).expect(200);
    expect(catModif.body.nom).toBe(`${tag} Cat2`);

    await post(technico, `/catalogue/categories/${catId}/sous-categories`, { nom: 'x' }).expect(
      403,
    );
    const sc = await post(admin, `/catalogue/categories/${catId}/sous-categories`, {
      nom: `${tag} SC`,
    }).expect(201);
    const scId = sc.body.id as number;
    const scModif = await patch(admin, `/catalogue/sous-categories/${scId}`, {
      nom: `${tag} SC2`,
    }).expect(200);
    expect(scModif.body.nom).toBe(`${tag} SC2`);

    const p = await post(admin, '/catalogue/prestations', {
      categorieId: catId,
      sousCategorieId: scId,
      nom: `${tag} Prestation`,
      unite: 'M2',
      prixVenteMin: 10,
      prixVenteMax: 20,
    }).expect(201);
    const pId = p.body.id as number;
    await patch(technico, `/catalogue/prestations/${pId}`, { prixVenteMax: 1 }).expect(403);
    const pModif = await patch(admin, `/catalogue/prestations/${pId}`, {
      nom: `${tag} Prestation2`,
      prixVenteMax: 25,
    }).expect(200);
    expect(pModif.body.nom).toBe(`${tag} Prestation2`);

    const opt = await post(admin, `/catalogue/prestations/${pId}/options`, {
      nom: `${tag} Opt`,
    }).expect(201);
    await patch(technico, `/catalogue/options/${opt.body.id}`, { nom: 'x' }).expect(403);
    const optModif = await patch(admin, `/catalogue/options/${opt.body.id}`, {
      nom: `${tag} Opt2`,
      obligatoire: true,
    }).expect(200);
    expect(optModif.body.nom).toBe(`${tag} Opt2`);
    expect(optModif.body.obligatoire).toBe(true);

    const mat = await post(admin, '/catalogue/materiaux', {
      nom: `${tag} Mat`,
      prixAchatFixe: 3,
    }).expect(201);
    const matVu = await get(chef, `/catalogue/materiaux/${mat.body.id}`).expect(200);
    expect(matVu.body.nom).toBe(`${tag} Mat`);
    await get(admin, '/catalogue/materiaux/999999999').expect(404);

    // A used category cannot be deleted (prestation inside): 409/422, then it can
    const refus = await del(admin, `/catalogue/categories/${catId}`);
    expect([409, 422]).toContain(refus.status);
    await del(admin, `/catalogue/prestations/${pId}`).expect(204);
    await del(technico, `/catalogue/sous-categories/${scId}`).expect(403);
    await del(admin, `/catalogue/sous-categories/${scId}`).expect(204);
    await del(technico, `/catalogue/categories/${catId}`).expect(403);
    await del(admin, `/catalogue/categories/${catId}`).expect(204);
    await del(admin, `/catalogue/materiaux/${mat.body.id}`).expect(204);
  });

  // ── Clients : produits posés, archivage ─────────────────────────────────

  it('produits posés chez un client, puis archiver / désarchiver le client', async () => {
    const c = await post(admin, '/clients', {
      typeClient: 'PARTICULIER',
      nom: `${tag} Client`,
    }).expect(201);
    const clientId = c.body.id as number;

    const options = await get(agentSav, `/clients/${clientId}/produits/options`).expect(200);
    expect(Array.isArray(options.body.prestations)).toBe(true);
    expect(Array.isArray(options.body.sousTraitants)).toBe(true);
    const prestationId = (options.body.prestations as { id: number }[])[0].id;

    await post(chef, `/clients/${clientId}/produits`, { prestationId }).expect(403);
    await post(admin, `/clients/${clientId}/produits`, { prestationId: 999999999 }).expect(422);
    const produit = await post(agentSav, `/clients/${clientId}/produits`, { prestationId }).expect(
      201,
    );
    expect(produit.body.prestation.id).toBe(prestationId);

    const liste = await get(technico, `/clients/${clientId}/produits`).expect(200);
    expect(liste.body).toHaveLength(1);

    await del(agentSav, `/clients/${clientId}/produits/${produit.body.id}`).expect(204);
    await del(agentSav, `/clients/${clientId}/produits/${produit.body.id}`).expect(404);
    expect((await get(admin, `/clients/${clientId}/produits`).expect(200)).body).toHaveLength(0);

    await post(admin, `/clients/${clientId}/archive`).expect(200);
    expect((await get(admin, `/clients/${clientId}`).expect(200)).body.archivedAt).toBeTruthy();
    await post(chef, `/clients/${clientId}/unarchive`).expect(403);
    await post(technico, `/clients/${clientId}/unarchive`).expect(200);
    expect((await get(admin, `/clients/${clientId}`).expect(200)).body.archivedAt).toBeNull();

    await t.prisma.client.delete({ where: { id: clientId } });
  });

  // ── Liens rôle ↔ compte ─────────────────────────────────────────────────

  it('fournisseur : fiche, lier / délier son compte du portail (rôle FOURNISSEUR seulement)', async () => {
    const f = await post(admin, '/fournisseurs', { nom: `${tag} Fournisseur` }).expect(201);
    const id = f.body.id as number;
    const fiche = await get(technico, `/fournisseurs/${id}`).expect(200);
    expect(fiche.body.nom).toBe(`${tag} Fournisseur`);

    const chefUser = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } });
    const nonFournisseur = await put(admin, `/fournisseurs/${id}/compte`, {
      userId: chefUser.id,
    }).expect(422);
    expect(nonFournisseur.body.code).toBe('COMPTE_INVALIDE');

    // The seeded supplier account is already linked to the seeded supplier
    const seedF = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.fournisseur } });
    const dejaLie = await t.prisma.fournisseur.findFirst({ where: { userId: seedF.id } });
    if (dejaLie) {
      const r = await put(admin, `/fournisseurs/${id}/compte`, { userId: seedF.id }).expect(422);
      expect(r.body.code).toBe('COMPTE_DEJA_LIE');
    }

    // 22/12: a FOURNISSEUR account is created linked to its supplier. Created on a holder
    // supplier, then unlinked, to test linking an existing free account below.
    const support = await post(admin, '/fournisseurs', { nom: `${tag} Support` }).expect(201);
    const compte = await nouveauCompte('FOURNISSEUR', { fournisseurId: support.body.id as number });
    await put(admin, `/fournisseurs/${support.body.id}/compte`, { userId: null }).expect(200);
    await put(technico, `/fournisseurs/${id}/compte`, { userId: compte.id }).expect(403);
    const lie = await put(admin, `/fournisseurs/${id}/compte`, { userId: compte.id }).expect(200);
    expect(lie.body.userId).toBe(compte.id);

    // The new account sees its own supplier portal
    const tk = await t.tokenFor(compte.email);
    await get(tk, '/portail/fournisseur/tableau-de-bord').expect(200);
    await get(fournisseurTk, '/portail/fournisseur/tableau-de-bord').expect(200);

    const delie = await put(admin, `/fournisseurs/${id}/compte`, { userId: null }).expect(200);
    expect(delie.body.userId).toBeNull();
  });

  it('compte désactivé puis réactivé par l’admin', async () => {
    const compte = await nouveauCompte('CHEF_CHANTIER');
    const tk = await t.tokenFor(compte.email);
    await get(tk, '/auth/me').expect(200);

    await post(admin, `/users/${compte.id}/deactivate`).expect(200);
    await get(tk, '/auth/me').expect(401);

    await post(technico, `/users/${compte.id}/activate`).expect(403);
    const actif = await post(admin, `/users/${compte.id}/activate`).expect(200);
    expect(actif.body.actif).toBe(true);
    await get(tk, '/auth/me').expect(200);
    await post(admin, '/users/999999999/activate').expect(404);
  });

  it('mon profil : nom, téléphone ; changer d’email exige le mot de passe', async () => {
    const compte = await nouveauCompte('TECHNICO');
    const tk = await t.tokenFor(compte.email);
    const r = await patch(tk, '/auth/me', {
      nom: `${tag} Nouveau`,
      telephone: '0612345678',
    }).expect(200);
    expect(r.body.nom).toBe(`${tag} Nouveau`);
    expect(r.body.password).toBeUndefined();

    await patch(tk, '/auth/me', { email: `${tag}-autre@test.fr` }).expect(400);
    const faux = await patch(tk, '/auth/me', {
      email: `${tag}-autre@test.fr`,
      currentPassword: 'mauvais-mot-de-passe',
    }).expect(422);
    expect(faux.body.code).toBe('MOT_DE_PASSE_ACTUEL_INCORRECT');
    // Another user's email: refused (unique)
    await patch(tk, '/auth/me', { email: SEED.chef, currentPassword: 'x' }).expect(422);
  });

  it('signature du conseiller : enregistrer, voir, supprimer (pas pour le sous-traitant)', async () => {
    const compte = await nouveauCompte('TECHNICO');
    const tk = await t.tokenFor(compte.email);
    expect((await get(tk, '/auth/me/signature').expect(200)).body.signatureBase64).toBeNull();
    await put(tk, '/auth/me/signature', { signatureBase64: PNG }).expect(200);
    expect((await get(tk, '/auth/me/signature').expect(200)).body.signatureBase64).toBe(PNG);
    await del(tk, '/auth/me/signature').expect(204);
    expect((await get(tk, '/auth/me/signature').expect(200)).body.signatureBase64).toBeNull();

    const st = await t.tokenFor(SEED.sousTraitant);
    await get(st, '/auth/me/signature').expect(403);
    await del(st, '/auth/me/signature').expect(403);
  });
});
