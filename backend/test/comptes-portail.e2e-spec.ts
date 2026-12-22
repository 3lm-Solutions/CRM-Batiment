import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

/**
 * 22/12: a FOURNISSEUR or SOUS_TRAITANT account never exists without its supplier /
 * subcontractor record (otherwise it opens an empty portal):
 *  - the record is chosen when the account is created (account + link, or nothing);
 *  - a linked account keeps its role; an account given a portal role gets its record at once;
 *  - the admin sees the accounts left without record (old accounts, unlinked ones).
 */
describe('Comptes de portail toujours liés à leur fiche (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  const tag = `e2e-portail-${Date.now()}`;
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

  const compte = (role: string, lien: object = {}) =>
    post(admin, '/users', {
      email: `${tag}-${role.toLowerCase()}-${users.length}-${Math.random().toString(36).slice(2, 6)}@test.fr`,
      nom: `${tag} ${role}`,
      prenom: 'Test',
      role,
      ...lien,
    });
  const garder = (res: request.Response) => {
    if (res.body?.user?.id) users.push(res.body.user.id as number);
    return res;
  };
  const nouveauFournisseur = async () =>
    (
      await post(admin, '/fournisseurs', {
        nom: `${tag} Fournisseur ${users.length}-${Math.random()}`,
      }).expect(201)
    ).body.id as number;
  const nouveauSt = async () =>
    (
      await post(admin, '/sous-traitants', {
        nom: `${tag} ST ${users.length}-${Math.random()}`,
      }).expect(201)
    ).body.id as number;

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico] = await Promise.all([t.tokenFor(SEED.admin), t.tokenFor(SEED.technico)]);
  });

  afterAll(async () => {
    const companyId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } }))
      .companyId;
    await t.prisma.fournisseur.deleteMany({ where: { companyId, nom: { startsWith: tag } } });
    await t.prisma.sousTraitant.deleteMany({ where: { companyId, nom: { startsWith: tag } } });
    await t.prisma.user.deleteMany({ where: { id: { in: users } } });
    await t.close();
  });

  it('création : un compte fournisseur ou sous-traitant sans sa fiche est refusé', async () => {
    const f = garder(await compte('FOURNISSEUR'));
    expect(f.status).toBe(422);
    expect(f.body).toMatchObject({ code: 'FOURNISSEUR_REQUIS' });
    expect(f.body.message).toMatch(/Choisissez le fournisseur/);

    const st = garder(await compte('SOUS_TRAITANT'));
    expect(st.status).toBe(422);
    expect(st.body).toMatchObject({ code: 'SOUS_TRAITANT_REQUIS' });

    // nothing was created
    const restes = await t.prisma.user.count({ where: { email: { startsWith: tag } } });
    expect(restes).toBe(0);
  });

  it('création : compte et lien ensemble, le portail s’ouvre tout de suite', async () => {
    const fournisseurId = await nouveauFournisseur();
    const f = garder(await compte('FOURNISSEUR', { fournisseurId }).expect(201));
    const fiche = await get(admin, `/fournisseurs/${fournisseurId}`).expect(200);
    expect(fiche.body.userId).toBe(f.body.user.id);
    await get(
      await t.tokenFor(f.body.user.email as string),
      '/portail/fournisseur/tableau-de-bord',
    ).expect(200);

    const sousTraitantId = await nouveauSt();
    const st = garder(await compte('SOUS_TRAITANT', { sousTraitantId }).expect(201));
    await get(
      await t.tokenFor(st.body.user.email as string),
      '/portail/sous-traitant/profil',
    ).expect(200);
  });

  it('création : fiche déjà liée, d’une autre entreprise, ou lien qui ne va pas avec le rôle', async () => {
    const fournisseurId = await nouveauFournisseur();
    garder(await compte('FOURNISSEUR', { fournisseurId }).expect(201));
    const deja = garder(await compte('FOURNISSEUR', { fournisseurId }));
    expect(deja.status).toBe(422);
    expect(deja.body).toMatchObject({ code: 'COMPTE_DEJA_LIE' });

    garder(await compte('FOURNISSEUR', { fournisseurId: 999_999_999 }).expect(404));
    const mauvais = garder(await compte('TECHNICO', { fournisseurId }));
    expect(mauvais.status).toBe(422);
    expect(mauvais.body).toMatchObject({ code: 'LIEN_PORTAIL_INVALIDE' });
    const croise = garder(await compte('SOUS_TRAITANT', { fournisseurId }));
    expect(croise.status).toBe(422);
  });

  it('rôle : un compte lié garde son rôle', async () => {
    const fournisseurId = await nouveauFournisseur();
    const f = garder(await compte('FOURNISSEUR', { fournisseurId }).expect(201));
    const r = await patch(admin, `/users/${f.body.user.id}`, { role: 'TECHNICO' });
    expect(r.status).toBe(422);
    expect(r.body).toMatchObject({ code: 'COMPTE_PORTAIL_LIE' });
    expect(r.body.message).toMatch(/Déliez-le d’abord/);
    // still a supplier account, still linked
    expect((await get(admin, `/users/${f.body.user.id}`).expect(200)).body.role).toBe(
      'FOURNISSEUR',
    );
    expect((await get(admin, `/fournisseurs/${fournisseurId}`).expect(200)).body.userId).toBe(
      f.body.user.id,
    );
  });

  it('rôle : un compte qui devient fournisseur reçoit sa fiche en même temps', async () => {
    const tech = garder(await compte('TECHNICO').expect(201));
    const id = tech.body.user.id as number;
    const sans = await patch(admin, `/users/${id}`, { role: 'FOURNISSEUR' });
    expect(sans.status).toBe(422);
    expect(sans.body).toMatchObject({ code: 'FOURNISSEUR_REQUIS' });
    expect((await get(admin, `/users/${id}`).expect(200)).body.role).toBe('TECHNICO');

    const fournisseurId = await nouveauFournisseur();
    const ok = await patch(admin, `/users/${id}`, { role: 'FOURNISSEUR', fournisseurId }).expect(
      200,
    );
    expect(ok.body.role).toBe('FOURNISSEUR');
    expect((await get(admin, `/fournisseurs/${fournisseurId}`).expect(200)).body.userId).toBe(id);

    // A link without a role change goes through the supplier page
    const autre = await nouveauFournisseur();
    const r = await patch(admin, `/users/${id}`, { fournisseurId: autre });
    expect(r.status).toBe(422);
    expect(r.body).toMatchObject({ code: 'LIEN_PORTAIL_INVALIDE' });
  });

  it('liste des comptes sans fiche, pour l’admin seulement', async () => {
    const fournisseurId = await nouveauFournisseur();
    const f = garder(await compte('FOURNISSEUR', { fournisseurId }).expect(201));
    const id = f.body.user.id as number;

    let liste = await get(admin, '/users/sans-portail').expect(200);
    expect((liste.body as { id: number }[]).some((u) => u.id === id)).toBe(false);

    // Unlinked from the supplier page: the account shows up in the list
    await put(admin, `/fournisseurs/${fournisseurId}/compte`, { userId: null }).expect(200);
    liste = await get(admin, '/users/sans-portail').expect(200);
    expect((liste.body as { id: number }[]).some((u) => u.id === id)).toBe(true);

    // Deactivated: no longer a problem, it leaves the list
    await post(admin, `/users/${id}/deactivate`).expect(200);
    liste = await get(admin, '/users/sans-portail').expect(200);
    expect((liste.body as { id: number }[]).some((u) => u.id === id)).toBe(false);

    await get(technico, '/users/sans-portail').expect(403);
  });
});
