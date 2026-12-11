import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PNG_BIN = Buffer.from(PNG.split(',')[1], 'base64');
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

/**
 * Coverage of the actions no other e2e test called (11/12): client space (links, previews,
 * public quote and invoice, message on a ticket), sous-traitant and supplier portals,
 * notifications, phones, field prospects, demo requests, sent messages and their templates,
 * chatbot feedback, prospects and knowledge base of the assistant.
 */
describe('Couverture : portails, communication, assistant (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  let assistante: string;
  let chef: string;
  let st: string;
  let fournisseur: string;
  let resp: string;
  let companyId: number;
  let clientId: number;
  let chantierId: number;
  let devisId: number;
  let factureId: number;
  let token: string;
  const tag = `e2e-cov-port-${Date.now()}`;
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
  const espace = (p = '') => api(`/public/espace-client/${token}${p}`);

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico, assistante, chef, st, fournisseur, resp] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.technico),
      t.tokenFor(SEED.assistante),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.sousTraitant),
      t.tokenFor(SEED.fournisseur),
      t.tokenFor(SEED.responsableSav),
    ]);
    companyId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.admin } })).companyId;
    await put(technico, '/auth/me/signature', { signatureBase64: PNG }).expect(200);
    clientId = (
      await post(admin, '/clients', {
        nom: `${tag} Client`,
        email: clientEmail,
        adresseClient: '4 rue du Portail, 75011 Paris',
      }).expect(201)
    ).body.id;

    // A sent and signed quote, its deposit invoice issued
    const chapeId = (
      await get(technico, `/catalogue/prestations?search=${encodeURIComponent('Chape béton')}`)
    ).body.data[0].id as number;
    const detail = await get(technico, `/catalogue/prestations/${chapeId}`).expect(200);
    const choixIds = (
      detail.body.options as { obligatoire: boolean; choix: { id: number }[] }[]
    ).flatMap((o) => (o.obligatoire ? [o.choix[0].id] : []));
    devisId = (await post(technico, '/devis', { clientId }).expect(201)).body.id;
    await post(technico, `/devis/${devisId}/lignes`, {
      prestationId: chapeId,
      choixIds,
      quantite: 8,
    }).expect(201);
    await post(technico, `/devis/${devisId}/envoyer`).expect(200);
    await post(technico, `/devis/${devisId}/signer-conseiller`, { verbal: true }).expect(200);
    factureId = (
      (await get(admin, `/factures?devisId=${devisId}`).expect(200)).body.data as { id: number }[]
    )[0].id;
    await post(admin, `/factures/${factureId}/emettre`, {}).expect(200);

    const lien = await post(admin, `/clients/${clientId}/espace/lien`).expect(201);
    token = String(lien.body.url).split('/').pop()!;

    const chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;
    chantierId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: '4 rue du Portail, 75011 Paris',
        chefChantierId: chefId,
      }).expect(201)
    ).body.id;
  });

  afterAll(async () => {
    const tickets = await t.prisma.savTicket.findMany({
      where: { clientId },
      select: { id: true },
    });
    await t.prisma.fichier.deleteMany({
      where: { OR: [{ savTicketId: { in: tickets.map((x) => x.id) } }, { chantierId }] },
    });
    await t.prisma.savTicket.deleteMany({ where: { clientId } });
    await t.prisma.facture.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.commandeFournisseur.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.devis.deleteMany({ where: { clientId } });
    await t.prisma.clientEspaceLien.deleteMany({ where: { clientId } });
    await t.prisma.demandeDevisFichier.deleteMany({
      where: { demandeDevis: { client: { nom: { startsWith: tag } } } },
    });
    await t.prisma.demandeDevis.deleteMany({ where: { client: { nom: { startsWith: tag } } } });
    await t.prisma.client.deleteMany({ where: { nom: { startsWith: tag } } });
    await t.prisma.demoRequest.deleteMany({ where: { email: { startsWith: tag } } });
    await t.prisma.chatSession.deleteMany({
      where: { messages: { some: { contenu: { contains: tag } } } },
    });
    await t.prisma.ragDocument.deleteMany({ where: { titre: { startsWith: tag } } });
    await t.prisma.modeleMessage.deleteMany({
      where: { companyId, code: { in: ['MAIL_SAV_CREE', 'WA_SAV_CREE'] } },
    });
    await t.prisma.user.update({
      where: { email: SEED.technico },
      data: { signatureBase64: null, signatureUpdatedAt: null },
    });
    await t.close();
  });

  // ── Espace client ───────────────────────────────────────────────────────

  it('liens de l’espace client et aperçu du devis et de la facture par le bureau', async () => {
    const liens = await get(assistante, `/clients/${clientId}/espace/liens`).expect(200);
    expect(JSON.stringify(liens.body)).toMatch(/createdAt|expiresAt|actif/);
    await get(chef, `/clients/${clientId}/espace/liens`).expect(403);

    const d = await get(technico, `/clients/${clientId}/espace/apercu/devis/${devisId}`).expect(
      200,
    );
    expect(JSON.stringify(d.body)).not.toMatch(/"coutTotal"|"margeTotale"|"prixAchat"/);
    const f = await get(admin, `/clients/${clientId}/espace/apercu/factures/${factureId}`).expect(
      200,
    );
    expect(f.body).toBeDefined();
    await get(admin, `/clients/${clientId}/espace/apercu/devis/999999999`).expect(404);
  });

  it('le client voit son devis et sa facture avec son lien ; pas ceux d’un autre', async () => {
    const d = await request(http)
      .get(espace(`/devis/${devisId}`))
      .expect(200);
    expect(JSON.stringify(d.body)).not.toMatch(/"coutTotal"|"margeTotale"|"prixAchat"/);
    await request(http)
      .get(espace(`/factures/${factureId}`))
      .expect(200);
    await request(http)
      .get(api(`/public/espace-client/faux/devis/${devisId}`))
      .expect(410);

    const autre = await t.prisma.devis.findFirst({ where: { clientId: { not: clientId } } });
    if (autre)
      await request(http)
        .get(espace(`/devis/${autre.id}`))
        .expect(404);
  });

  it('le client répond sur son ticket SAV ; l’équipe voit le message', async () => {
    await t.prisma.chantier.update({
      where: { id: chantierId },
      data: { statut: 'TERMINE', dateFin: new Date(Date.now() - 5 * 86_400_000) },
    });
    const ticket = await post(resp, '/sav', {
      clientId,
      chantierId,
      titre: `${tag} Volet`,
      description: 'Le volet bloque',
    }).expect(201);
    await request(http)
      .post(espace(`/sav/${ticket.body.id}/messages`))
      .send({ contenu: '' })
      .expect(400);
    await request(http)
      .post(espace(`/sav/${ticket.body.id}/messages`))
      .send({ contenu: `${tag} Je suis là mardi` })
      .expect(201);
    const fiche = await get(resp, `/sav/${ticket.body.id}`).expect(200);
    expect(JSON.stringify(fiche.body.notes)).toContain(`${tag} Je suis là mardi`);
    await request(http).post(espace('/sav/999999999/messages')).send({ contenu: 'x' }).expect(404);
  });

  // ── Portails ────────────────────────────────────────────────────────────

  it('portail du sous-traitant : profil, tableau de bord, commentaires d’une tâche, rapports', async () => {
    const profil = await get(st, '/portail/sous-traitant/profil').expect(200);
    expect(profil.body.compte?.email ?? profil.body.email).toBe(SEED.sousTraitant);
    expect(JSON.stringify(profil.body)).not.toMatch(/"password"/);
    await get(chef, '/portail/sous-traitant/profil').expect(403);
    await get(st, '/portail/sous-traitant/tableau-de-bord').expect(200);

    const stUserId = (
      await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } })
    ).id;
    const tache = await post(admin, `/chantiers/${chantierId}/taches`, {
      libelle: `${tag} Peinture`,
      dateDebut: new Date().toISOString(),
      assigneeIds: [stUserId],
    });
    // The site may already be TERMINE (previous test): reopen it for the task
    let tacheId = tache.body.id as number | undefined;
    if (tache.status !== 201) {
      await t.prisma.chantier.update({ where: { id: chantierId }, data: { statut: 'EN_COURS' } });
      tacheId = (
        await post(admin, `/chantiers/${chantierId}/taches`, {
          libelle: `${tag} Peinture`,
          dateDebut: new Date().toISOString(),
          assigneeIds: [stUserId],
        }).expect(201)
      ).body.id;
    }
    await t.prisma.chantier.update({ where: { id: chantierId }, data: { statut: 'EN_COURS' } });
    await post(st, `/portail/sous-traitant/taches/${tacheId}/commentaires`, {
      texte: `${tag} Peinture livrée jeudi`,
    }).expect(201);
    const commentaires = await get(
      st,
      `/portail/sous-traitant/taches/${tacheId}/commentaires`,
    ).expect(200);
    expect(JSON.stringify(commentaires.body)).toContain(`${tag} Peinture livrée jeudi`);
    await get(st, '/portail/sous-traitant/taches/999999999/commentaires').expect(404);

    await request(http)
      .post(api('/portail/sous-traitant/rapports'))
      .set(auth(st))
      .field('chantierId', String(chantierId))
      .field('tacheId', String(tacheId))
      .field('contenu', `${tag} Première couche`)
      .field('avancement', '30')
      .attach('photos', PNG_BIN, { filename: 'p.png', contentType: 'image/png' })
      .expect(201);
    const rapports = await get(
      st,
      `/portail/sous-traitant/rapports?chantierId=${chantierId}`,
    ).expect(200);
    expect(JSON.stringify(rapports.body)).toContain(`${tag} Première couche`);
  });

  it('portail du fournisseur : tableau de bord (le sien seulement)', async () => {
    const tdb = await get(fournisseur, '/portail/fournisseur/tableau-de-bord').expect(200);
    expect(tdb.body).toBeDefined();
    await get(admin, '/portail/fournisseur/tableau-de-bord').expect(403);
  });

  // ── Notifications, téléphones, prospects terrain ────────────────────────

  it('toutes les notifications marquées lues ; liste des téléphones', async () => {
    const chefUser = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } });
    await t.prisma.notification.create({
      data: { userId: chefUser.id, companyId, type: 'INFO', titre: `${tag}`, message: tag },
    });
    const r = await post(chef, '/notifications/tout-lire').expect(200);
    expect(r.body.nonLues).toBe(0);
    expect(await t.prisma.notification.count({ where: { userId: chefUser.id, lueAt: null } })).toBe(
      0,
    );
    await t.prisma.notification.deleteMany({ where: { userId: chefUser.id, titre: tag } });

    const jeton = `ExponentPushToken[${tag.replace(/-/g, '')}]`.slice(0, 60);
    await post(chef, '/mobile/appareils', {
      jeton: 'ExponentPushToken[CovPortail0123456789]',
      nom: 'Tél test',
    }).expect(200);
    const appareils = await get(chef, '/mobile/appareils').expect(200);
    expect((appareils.body as { nom: string }[]).map((a) => a.nom)).toContain('Tél test');
    await request(http).get(api('/mobile/appareils')).expect(401);
    await del(
      chef,
      `/mobile/appareils/${encodeURIComponent('ExponentPushToken[CovPortail0123456789]')}`,
    ).expect(204);
    expect(jeton).toBeTruthy();
  });

  it('prospect terrain : fiche et pièce jointe supprimée', async () => {
    const p = await post(chef, '/prospects-terrain', {
      client: { nom: `${tag} Voisin`, prenom: 'Marc', telephone: '0698765432' },
      description: 'Veut une terrasse',
    }).expect(201);
    const piece = await request(http)
      .post(api(`/prospects-terrain/${p.body.id}/fichiers`))
      .set(auth(chef))
      .attach('fichier', JPEG, 'terrasse.jpg')
      .expect(201);
    const fiche = await get(chef, `/prospects-terrain/${p.body.id}`).expect(200);
    expect(fiche.body.fichiers).toHaveLength(1);
    await get(st, `/prospects-terrain/${p.body.id}`).expect(403);

    await del(st, `/prospects-terrain/${p.body.id}/fichiers/${piece.body.id}`).expect(403);
    const sup = await del(chef, `/prospects-terrain/${p.body.id}/fichiers/${piece.body.id}`);
    expect([200, 204]).toContain(sup.status);
    expect(
      (await get(chef, `/prospects-terrain/${p.body.id}`).expect(200)).body.fichiers,
    ).toHaveLength(0);
  });

  // ── Démos, envois et modèles ────────────────────────────────────────────

  it('demande de démo : fiche, modification, terminée ; une autre annulée', async () => {
    for (const nom of ['A', 'B']) {
      await request(http)
        .post(api('/public/demo-requests'))
        .send({ nom: `Démo ${nom}`, email: `${tag}-${nom.toLowerCase()}@prospect.test` })
        .expect(201);
    }
    const [a, b] = await Promise.all(
      ['a', 'b'].map((x) =>
        t.prisma.demoRequest.findFirstOrThrow({ where: { email: `${tag}-${x}@prospect.test` } }),
      ),
    );
    const fiche = await get(technico, `/demo-requests/${a.id}`).expect(200);
    expect(fiche.body.email).toBe(`${tag}-a@prospect.test`);
    await get(assistante, `/demo-requests/${a.id}`).expect(403);

    const m = await patch(technico, `/demo-requests/${a.id}`, {
      notes: `${tag} rappeler lundi`,
    }).expect(200);
    expect(m.body.notes).toBe(`${tag} rappeler lundi`);

    await post(technico, `/demo-requests/${a.id}/terminer`).expect(422); // not planned
    await post(technico, `/demo-requests/${a.id}/planifier`, {
      dateDemo: new Date(Date.now() + 86_400_000).toISOString(),
    }).expect(200);
    expect((await post(admin, `/demo-requests/${a.id}/terminer`).expect(200)).body.statut).toBe(
      'DONE',
    );
    await post(admin, `/demo-requests/${a.id}/annuler`).expect(422);
    expect((await post(technico, `/demo-requests/${b.id}/annuler`).expect(200)).body.statut).toBe(
      'CANCELED',
    );
  });

  it('modèles d’email et WhatsApp ; journal des envois et renvoi', async () => {
    await get(technico, '/envois/modeles-email').expect(403);
    const modeles = await get(resp, '/envois/modeles-email').expect(200);
    expect((modeles.body as { evenement: string }[]).map((x) => x.evenement)).toContain('SAV_CREE');

    await put(resp, '/envois/modeles-email/SAV_CREE', { sujet: 'x', corps: 'y' }).expect(403);
    await put(admin, '/envois/modeles-email/INCONNU', { sujet: 'x', corps: 'y' }).expect(404);
    await put(admin, '/envois/modeles-email/SAV_CREE', { sujet: ' ', corps: 'y' }).expect(422);
    const perso = await put(admin, '/envois/modeles-email/SAV_CREE', {
      sujet: `${tag} Ticket {{2}} bien reçu`,
      corps: 'Bonjour {{1}},\n\nNous avons bien reçu votre demande {{2}}.',
    }).expect(200);
    expect(
      (perso.body as { evenement: string; personnalise: boolean }[]).find(
        (x) => x.evenement === 'SAV_CREE',
      )?.personnalise,
    ).toBe(true);

    // A new ticket uses the company's own email text
    await t.prisma.chantier.update({
      where: { id: chantierId },
      data: { statut: 'TERMINE', dateFin: new Date(Date.now() - 5 * 86_400_000) },
    });
    const ticket = await post(resp, '/sav', {
      clientId,
      chantierId,
      titre: `${tag} Modèle`,
      description: 'Test du modèle',
    }).expect(201);
    await new Promise((r) => setTimeout(r, 200));
    const mail = t.mail.lastTo(clientEmail);
    expect(mail?.subject).toBe(`${tag} Ticket ${ticket.body.reference} bien reçu`);

    const reset = await del(admin, '/envois/modeles-email/SAV_CREE').expect(200);
    expect(
      (reset.body as { evenement: string; personnalise: boolean }[]).find(
        (x) => x.evenement === 'SAV_CREE',
      )?.personnalise,
    ).toBe(false);

    const wa = await get(resp, '/envois/modeles').expect(200);
    expect((wa.body as { code: string }[]).map((x) => x.code)).toContain('WA_SAV_CREE');
    await put(admin, '/envois/modeles/WA_INCONNU', { corps: 'fr' }).expect(404);
    const waPerso = await put(admin, '/envois/modeles/WA_SAV_CREE', {
      sujet: 'mon_modele_meta',
      corps: 'fr_FR',
    }).expect(200);
    expect(
      (waPerso.body as { code: string; template: string }[]).find((x) => x.code === 'WA_SAV_CREE')
        ?.template,
    ).toBe('mon_modele_meta');

    const journal = await get(resp, `/envois?search=${encodeURIComponent(clientEmail)}`).expect(
      200,
    );
    expect(journal.body).toHaveProperty('parStatut');
    await get(technico, '/envois').expect(403);
    const envoi = (journal.body.data as { id: number }[])[0];
    if (envoi) {
      const renvoi = await post(resp, `/envois/${envoi.id}/renvoyer`).expect(201);
      expect(renvoi.body).toHaveProperty('ok');
    }
    await post(resp, '/envois/999999999/renvoyer').expect(404);
  });

  // ── Assistant IA ────────────────────────────────────────────────────────

  it('chatbot : avis du visiteur ; prospects : stats, erreurs, correction, rejet puis réouverture', async () => {
    const s = await request(http)
      .post(api('/public/assistant/sessions'))
      .send({ companyId })
      .expect(201);
    const id = s.body.sessionId as number;
    const jeton = s.body.token as string;
    await request(http)
      .post(api(`/public/assistant/sessions/${id}/messages`))
      .set('x-chat-token', jeton)
      .send({ contenu: `Bonjour, projet de salle de bain ${tag}` })
      .expect(200);

    await request(http)
      .post(api(`/public/assistant/sessions/${id}/feedback`))
      .set('x-chat-token', 'mauvais-jeton')
      .send({ rating: 'UTILE' })
      .expect(404);
    await request(http)
      .post(api(`/public/assistant/sessions/${id}/feedback`))
      .set('x-chat-token', jeton)
      .send({ rating: 'BOF' })
      .expect(400);
    const fb = await request(http)
      .post(api(`/public/assistant/sessions/${id}/feedback`))
      .set('x-chat-token', jeton)
      .send({ rating: 'UTILE', commentaire: 'Clair' })
      .expect(200);
    expect(fb.body.message).toBeTruthy();

    const stats = await get(assistante, '/assistant/prospects/statistiques').expect(200);
    expect(stats.body).toBeDefined();
    await get(technico, '/assistant/prospects/erreurs').expect(403);
    await get(admin, '/assistant/prospects/erreurs').expect(200);

    await patch(technico, `/assistant/prospects/${id}`, { clientTelephone: 'abc' }).expect(422);
    const m = await patch(technico, `/assistant/prospects/${id}`, {
      clientNom: `${tag} Prospect`,
      clientEmail: `${tag}-prospect@test.fr`,
    }).expect(200);
    expect(m.body.clientNom).toBe(`${tag} Prospect`);
    expect(m.body.feedbacks).toHaveLength(1);

    await post(technico, `/assistant/prospects/${id}/rejeter`, { motif: 'Hors zone' }).expect(200);
    const rouvert = await post(assistante, `/assistant/prospects/${id}/rouvrir`).expect(200);
    expect(rouvert.body.statut).toBe('A_QUALIFIER');
    await post(st, `/assistant/prospects/${id}/rouvrir`).expect(403);
  });

  it('base de connaissances : liste, catégories, modification, suppression (admin seulement)', async () => {
    const doc = await post(admin, '/assistant/connaissances', {
      titre: `${tag} Délais`,
      categorie: `${tag} Cat`,
      contenu: 'Nous intervenons sous 48 heures.',
    }).expect(201);
    const liste = await get(
      technico,
      `/assistant/connaissances?search=${encodeURIComponent(tag)}`,
    ).expect(200);
    expect(JSON.stringify(liste.body)).toContain(`${tag} Délais`);
    const cats = await get(assistante, '/assistant/connaissances/categories').expect(200);
    expect(JSON.stringify(cats.body)).toContain(`${tag} Cat`);

    await patch(technico, `/assistant/connaissances/${doc.body.id}`, { titre: 'x' }).expect(403);
    const m = await patch(admin, `/assistant/connaissances/${doc.body.id}`, {
      contenu: 'Nous intervenons sous 24 heures.',
    }).expect(200);
    expect(m.body.contenu).toBe('Nous intervenons sous 24 heures.');

    await del(technico, `/assistant/connaissances/${doc.body.id}`).expect(403);
    await del(admin, `/assistant/connaissances/${doc.body.id}`).expect(204);
    await patch(admin, `/assistant/connaissances/${doc.body.id}`, { titre: 'x' }).expect(404);
  });
});
