import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG_DATA =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG = Buffer.from(PNG_DATA.split(',')[1], 'base64');
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

/**
 * 11/12: actions that other e2e tests only called on a refusal (403, 404, 422…). Here the
 * normal case succeeds: delete a photo, a job site, a draft invoice, a supplier, an account;
 * edit an invoice and an account; file details; installer mission; supplier orders; chatbot
 * history; reset code; refused expense, report and visit; invoice reminder.
 */
describe('Couverture : cas réussis des actions testées seulement en refus (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  let assistante: string;
  let chef: string;
  let st: string;
  let fournisseur: string;
  let chefId: number;
  let stUserId: number;
  let clientId: number;
  const tag = `e2e-cov-ok-${Date.now()}`;
  const clientEmail = `${tag}@client.test`;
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

  /** Sent quote, signed by the advisor: its deposit invoice is a draft. */
  const factureBrouillon = async () => {
    const chapeId = (
      await get(technico, `/catalogue/prestations?search=${encodeURIComponent('Chape béton')}`)
    ).body.data[0].id as number;
    const detail = await get(technico, `/catalogue/prestations/${chapeId}`).expect(200);
    const choixIds = (
      detail.body.options as { obligatoire: boolean; choix: { id: number }[] }[]
    ).flatMap((o) => (o.obligatoire ? [o.choix[0].id] : []));
    const devisId = (await post(technico, '/devis', { clientId }).expect(201)).body.id as number;
    await post(technico, `/devis/${devisId}/lignes`, {
      prestationId: chapeId,
      choixIds,
      quantite: 6,
    }).expect(201);
    await post(technico, `/devis/${devisId}/envoyer`).expect(200);
    await post(technico, `/devis/${devisId}/signer-conseiller`, { verbal: true }).expect(200);
    return (
      (await get(admin, `/factures?devisId=${devisId}`).expect(200)).body.data as {
        id: number;
      }[]
    )[0].id;
  };

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico, assistante, chef, st, fournisseur] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.technico),
      t.tokenFor(SEED.assistante),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.sousTraitant),
      t.tokenFor(SEED.fournisseur),
    ]);
    chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;
    stUserId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } })).id;
    await put(technico, '/auth/me/signature', { signatureBase64: PNG_DATA }).expect(200);
    clientId = (
      await post(admin, '/clients', {
        nom: `${tag} Client`,
        email: clientEmail,
        adresseClient: '6 rue du Test, Lyon',
      }).expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await t.prisma.user.update({
      where: { email: SEED.technico },
      data: { signatureBase64: null, signatureUpdatedAt: null },
    });
    const installations = await t.prisma.installation.findMany({
      where: { chantier: { clientId } },
      select: { id: true },
    });
    await t.prisma.fichier.deleteMany({
      where: {
        OR: [
          { installationId: { in: installations.map((i) => i.id) } },
          { depense: { notes: tag } },
          { chantier: { clientId } },
        ],
      },
    });
    await t.prisma.installation.deleteMany({
      where: { id: { in: installations.map((i) => i.id) } },
    });
    await t.prisma.depense.deleteMany({ where: { notes: tag } });
    await t.prisma.relance.deleteMany({ where: { facture: { devis: { clientId } } } });
    await t.prisma.facture.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.commandeFournisseur.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.rapportChantier.deleteMany({ where: { chantier: { clientId } } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.devis.deleteMany({ where: { clientId } });
    await t.prisma.visite.deleteMany({ where: { clientId } });
    await t.prisma.client.delete({ where: { id: clientId } });
    await t.prisma.fournisseur.deleteMany({ where: { nom: { startsWith: tag } } });
    await t.prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
    await t.prisma.chatSession.deleteMany({
      where: { messages: { some: { contenu: { contains: tag } } } },
    });
    await t.close();
  });

  it('facture brouillon : modifiée puis supprimée ; facture émise relancée', async () => {
    const id = await factureBrouillon();
    const m = await patch(assistante, `/factures/${id}`, {
      conditionsPaiement: `${tag} 30 jours`,
      notesLegales: 'Pénalités de retard : 3 fois le taux légal.',
    }).expect(200);
    expect(m.body.conditionsPaiement).toBe(`${tag} 30 jours`);
    await del(assistante, `/factures/${id}`).expect(204);
    await get(admin, `/factures/${id}`).expect(404);

    const emise = await factureBrouillon();
    await post(admin, `/factures/${emise}/emettre`, {}).expect(200);
    await patch(admin, `/factures/${emise}`, { notesLegales: 'x' }).expect(422);
    await post(technico, `/factures/${emise}/relancer`).expect(403);
    const relance = await post(assistante, `/factures/${emise}/relancer`);
    expect([200, 201]).toContain(relance.status);
    await new Promise((r) => setTimeout(r, 100));
    expect(t.mail.lastTo(clientEmail)?.subject).toBeDefined();
    const relances = await get(admin, `/relances?factureId=${emise}`).expect(200);
    expect((relances.body as unknown[]).length).toBeGreaterThan(0);
  });

  it('chantier créé par erreur supprimé ; photo envoyée par erreur supprimée dans les 15 min', async () => {
    const erreur = (
      await post(admin, '/chantiers', { clientId, adresse: `${tag} erreur` }).expect(201)
    ).body.id as number;
    await del(chef, `/chantiers/${erreur}`).expect(403);
    const r = await del(admin, `/chantiers/${erreur}`);
    expect([200, 204]).toContain(r.status);
    await get(admin, `/chantiers/${erreur}`).expect(404);

    const chantierId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: `${tag} photos`,
        chefChantierId: chefId,
      }).expect(201)
    ).body.id as number;
    const tacheId = (
      await post(admin, `/chantiers/${chantierId}/taches`, { libelle: `${tag} Sol` }).expect(201)
    ).body.id as number;
    const photos = await request(http)
      .post(api(`/chantiers/${chantierId}/photos`))
      .set(auth(chef))
      .field('tacheId', String(tacheId))
      .field('moment', 'AVANT')
      .attach('photos', PNG, 'avant.png')
      .expect(201);
    const photo = (
      photos.body as { id: number; fichier?: { id: number }; fichierId?: number }[]
    )[0];

    // File details (meta) for the office
    const fichierId =
      photo.fichierId ??
      photo.fichier?.id ??
      (await t.prisma.photoAvancement.findUniqueOrThrow({ where: { id: photo.id } })).fichierId;
    const meta = await get(admin, `/fichiers/${fichierId}`).expect(200);
    expect(meta.body.id).toBe(fichierId);
    expect(JSON.stringify(meta.body)).toMatch(/image\/png|mimeType|nom/);

    await del(assistante, `/chantiers/${chantierId}/photos/${photo.id}`).expect(404); // not the author
    const sup = await del(chef, `/chantiers/${chantierId}/photos/${photo.id}`);
    expect([200, 204]).toContain(sup.status);
    await get(admin, `/fichiers/${fichierId}`).expect(404);
  });

  it('fournisseur sans matériau supprimé ; compte sans historique modifié puis supprimé', async () => {
    const f = await post(admin, '/fournisseurs', { nom: `${tag} Fournisseur` }).expect(201);
    const r = await del(admin, `/fournisseurs/${f.body.id}`);
    expect([200, 204]).toContain(r.status);
    await get(admin, `/fournisseurs/${f.body.id}`).expect(404);

    const u = await post(admin, '/users', {
      email: `${tag}-compte@test.fr`,
      nom: 'Avant',
      prenom: 'Test',
      role: 'ASSISTANTE',
    }).expect(201);
    const id = u.body.user.id as number;
    const m = await patch(admin, `/users/${id}`, { nom: 'Après', role: 'TECHNICO' }).expect(200);
    expect(m.body).toMatchObject({ nom: 'Après', role: 'TECHNICO' });
    await patch(technico, `/users/${id}`, { nom: 'x' }).expect(403);
    const d = await del(admin, `/users/${id}`);
    expect([200, 204]).toContain(d.status);
    await get(admin, `/users/${id}`).expect(404);
  });

  it('code de réinitialisation reçu par email vérifié', async () => {
    const email = `${tag}-reset@test.fr`;
    const u = await post(admin, '/users', {
      email,
      nom: 'Reset',
      prenom: 'Test',
      role: 'TECHNICO',
    }).expect(201);
    const login = await request(http)
      .post(api('/auth/login'))
      .send({ email, password: u.body.temporaryPassword })
      .expect(200);
    await request(http)
      .post(api('/auth/change-password'))
      .set(auth(login.body.passwordChangeToken))
      .send({ currentPassword: u.body.temporaryPassword, newPassword: 'NouveauMdp2026' })
      .expect(200);

    await request(http).post(api('/auth/forgot-password')).send({ email }).expect(200);
    await new Promise((r) => setTimeout(r, 50));
    const code = /(\d{6})/.exec(t.mail.lastTo(email)?.text ?? '')?.[1];
    expect(code).toBeDefined();
    const ok = await request(http)
      .post(api('/auth/verify-reset-code'))
      .send({ email, code })
      .expect(200);
    expect(ok.body.valid).toBe(true);
  }, 15_000);

  it('dépense refusée avec un motif ; visite annulée', async () => {
    const d = await request(http)
      .post(api('/depenses'))
      .set(auth(chef))
      .attach('fichier', JPEG, 'facture.jpg')
      .field('fournisseurNom', `${tag} Négoce`)
      .field('numeroFacture', `${tag}-R`)
      .field('dateFacture', '2026-11-20')
      .field('montantHT', '50')
      .field('montantTVA', '10')
      .field('montantTTC', '60')
      .field('notes', tag)
      .expect(201);
    await post(chef, `/depenses/${d.body.id}/refuser`, { motif: 'x' }).expect(403);
    const refus = await post(assistante, `/depenses/${d.body.id}/refuser`, {
      motif: 'Facture illisible',
    });
    expect([200, 201]).toContain(refus.status);
    expect(refus.body.statut).toBe('REFUSEE');

    const demain = new Date(Date.now() + 86_400_000).toISOString();
    const v = await post(technico, '/visites', {
      clientId,
      dateHeure: demain,
      objet: 'Métré',
    }).expect(201);
    const annulee = await post(technico, `/visites/${v.body.id}/annuler`, {
      motif: 'Client absent',
    });
    expect([200, 201]).toContain(annulee.status);
    expect(annulee.body.statut).toBe('ANNULEE');
  });

  it('rapport du sous-traitant rejeté par le chef', async () => {
    const chantierId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: `${tag} rapport`,
        chefChantierId: chefId,
      }).expect(201)
    ).body.id as number;
    await post(admin, `/chantiers/${chantierId}/demarrer`).expect(200);
    const tacheId = (
      await post(admin, `/chantiers/${chantierId}/taches`, {
        libelle: `${tag} Faïence`,
        dateDebut: new Date().toISOString(),
        assigneeIds: [stUserId],
      }).expect(201)
    ).body.id as number;
    const rapport = await request(http)
      .post(api('/portail/sous-traitant/rapports'))
      .set(auth(st))
      .field('chantierId', String(chantierId))
      .field('tacheId', String(tacheId))
      .field('contenu', 'Faïence posée')
      .field('avancement', '50')
      .attach('photos', PNG, { filename: 'p.png', contentType: 'image/png' })
      .expect(201);
    const rejet = await post(chef, `/rapports/${rapport.body.id}/rejeter`, {
      commentaire: 'Joints à refaire',
    });
    expect([200, 201]).toContain(rejet.status);
    expect(rejet.body.statut).toBe('REJETE');
  });

  it('installations du bureau, mission vue par l’installateur, commandes du fournisseur, historique du chatbot', async () => {
    const st = await t.prisma.sousTraitant.findFirstOrThrow({ where: { userId: stUserId } });
    const etaitPoseur = st.installateur;
    await t.prisma.sousTraitant.update({ where: { id: st.id }, data: { installateur: true } });
    try {
      const chantierId = (
        await post(admin, '/chantiers', { clientId, adresse: `${tag} pose` }).expect(201)
      ).body.id as number;
      await patch(admin, `/chantiers/${chantierId}`, { modeInstallation: 'LES_DEUX' }).expect(200);
      const inst = await post(admin, '/installations', { chantierId }).expect(201);
      await post(admin, `/installations/${inst.body.id}/attribuer`, {
        sousTraitantId: st.id,
        dateSouhaitee: '2027-03-01',
      }).expect(200);

      const liste = await get(assistante, '/installations').expect(200);
      expect(JSON.stringify(liste.body)).toContain(String(inst.body.id));
      const proposees = await get(admin, '/installations?etape=INSTALLATEUR_PROPOSE').expect(200);
      expect(JSON.stringify(proposees.body)).toContain(String(inst.body.id));

      const installateur = await t.tokenFor(SEED.sousTraitant);
      const mission = await get(installateur, `/installateur/missions/${inst.body.id}`).expect(200);
      expect(JSON.stringify(mission.body)).not.toMatch(/"prixUnitaire|"montant|"totalHT"/);
    } finally {
      await t.prisma.sousTraitant.update({
        where: { id: st.id },
        data: { installateur: etaitPoseur },
      });
    }

    const commandes = await get(fournisseur, '/portail/fournisseur/commandes').expect(200);
    expect(commandes.body).toHaveProperty('data');

    const s = await request(http)
      .post(api('/public/assistant/sessions'))
      .send({
        companyId: (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } }))
          .companyId,
      })
      .expect(201);
    await request(http)
      .post(api(`/public/assistant/sessions/${s.body.sessionId}/messages`))
      .set('x-chat-token', s.body.token)
      .send({ contenu: `Bonjour ${tag}` })
      .expect(200);
    const historique = await request(http)
      .get(api(`/public/assistant/sessions/${s.body.sessionId}`))
      .set('x-chat-token', s.body.token)
      .expect(200);
    expect(JSON.stringify(historique.body)).toContain(`Bonjour ${tag}`);
  });
});
