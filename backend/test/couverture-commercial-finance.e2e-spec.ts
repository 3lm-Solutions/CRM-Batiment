import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

/**
 * Coverage of the actions no other e2e test called (11/12): quote edits, line order, new link,
 * refusal by the client, request statuses, visits, invoice lines and sending, supplier order
 * statuses and quantities, a page added to a supplier invoice, stock movements.
 */
describe('Couverture : commercial et finance (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  let assistante: string;
  let chef: string;
  let clientId: number;
  let chapeId: number;
  let choixObligatoires: number[];
  const tag = `e2e-cov-com-${Date.now()}`;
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
  const lienDansEmail = () => {
    const text = t.mail.lastTo(clientEmail)?.text ?? '';
    const token = /\/devis\/lien\/([A-Za-z0-9_-]+)/.exec(text)?.[1];
    if (!token) throw new Error('pas de lien dans le dernier email');
    return token;
  };

  /** Draft quote with two catalogue lines. */
  const devisAvecDeuxLignes = async () => {
    const d = await post(technico, '/devis', { clientId }).expect(201);
    for (const quantite of [10, 5]) {
      await post(technico, `/devis/${d.body.id}/lignes`, {
        prestationId: chapeId,
        choixIds: choixObligatoires,
        quantite,
      }).expect(201);
    }
    return d.body.id as number;
  };
  const lignesDe = async (devisId: number) =>
    ((await get(technico, `/devis/${devisId}`).expect(200)).body.lignes as { id: number }[]).map(
      (l) => l.id,
    );

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico, assistante, chef] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.technico),
      t.tokenFor(SEED.assistante),
      t.tokenFor(SEED.chef),
    ]);
    await put(technico, '/auth/me/signature', { signatureBase64: PNG }).expect(200);
    clientId = (
      await post(admin, '/clients', {
        nom: `${tag} Client`,
        email: clientEmail,
        adresseClient: '5 rue du Test, 75011 Paris',
      }).expect(201)
    ).body.id;
    chapeId = (
      await get(technico, `/catalogue/prestations?search=${encodeURIComponent('Chape béton')}`)
    ).body.data[0].id;
    const detail = await get(technico, `/catalogue/prestations/${chapeId}`).expect(200);
    choixObligatoires = (
      detail.body.options as { obligatoire: boolean; choix: { id: number }[] }[]
    ).flatMap((o) => (o.obligatoire ? [o.choix[0].id] : []));
  });

  afterAll(async () => {
    await t.prisma.user.update({
      where: { email: SEED.technico },
      data: { signatureBase64: null, signatureUpdatedAt: null },
    });
    await t.prisma.fichier.deleteMany({ where: { depense: { notes: tag } } });
    await t.prisma.depense.deleteMany({ where: { notes: tag } });
    await t.prisma.facture.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.commandeFournisseur.deleteMany({ where: { devis: { clientId } } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.devis.deleteMany({ where: { clientId } });
    await t.prisma.visite.deleteMany({ where: { clientId } });
    await t.prisma.demandeDevis.deleteMany({ where: { clientId } });
    await t.prisma.client.delete({ where: { id: clientId } });
    await t.close();
  });

  // ── Devis ───────────────────────────────────────────────────────────────

  it('devis brouillon : TVA et notes, ligne modifiée, ordre des lignes, ligne supprimée', async () => {
    const id = await devisAvecDeuxLignes();
    await patch(chef, `/devis/${id}`, { notes: 'x' }).expect(403);
    const m = await patch(technico, `/devis/${id}`, { tauxTVA: 10, notes: `${tag} notes` }).expect(
      200,
    );
    expect(Number(m.body.tauxTVA)).toBe(10);
    expect(m.body.notes).toBe(`${tag} notes`);

    const [l1, l2] = await lignesDe(id);
    await patch(technico, `/devis/${id}/lignes/${l1}`, {
      quantite: 12,
      description: `${tag} ligne`,
    }).expect(200);
    const apres = await get(technico, `/devis/${id}`).expect(200);
    const ligne = (
      apres.body.lignes as { id: number; quantite: string; description: string }[]
    ).find((l) => l.id === l1)!;
    expect(Number(ligne.quantite)).toBe(12);
    expect(ligne.description).toBe(`${tag} ligne`);

    await put(technico, `/devis/${id}/lignes/ordre`, { ligneIds: [l2, l1] }).expect(200);
    expect(await lignesDe(id)).toEqual([l2, l1]);
    await put(technico, `/devis/${id}/lignes/ordre`, { ligneIds: [l1] }).expect(422);

    await del(chef, `/devis/${id}/lignes/${l2}`).expect(403);
    await del(technico, `/devis/${id}/lignes/${l2}`).expect(200);
    expect(await lignesDe(id)).toEqual([l1]);
    await patch(technico, `/devis/${id}/lignes/${l2}`, { quantite: 1 }).expect(404);
  });

  it('devis envoyé : plus modifiable, nouveau lien, le client refuse', async () => {
    const id = await devisAvecDeuxLignes();
    await post(technico, `/devis/${id}/renvoyer-lien`).expect(422); // not sent yet
    await post(technico, `/devis/${id}/envoyer`).expect(200);
    const premier = lienDansEmail();

    const bloque = await patch(technico, `/devis/${id}`, { notes: 'x' });
    expect(bloque.status).toBe(422);

    const nouveau = await post(technico, `/devis/${id}/renvoyer-lien`).expect(200);
    expect(nouveau.body.emailSent).toBe(true);
    const second = lienDansEmail();
    expect(second).not.toBe(premier);

    const refus = await request(http)
      .post(api(`/public/devis/${second}/refuser`))
      .send({ motif: 'Trop cher' })
      .expect(200);
    expect(refus.body.message).toContain('bien été enregistrée');
    expect((await get(technico, `/devis/${id}`).expect(200)).body.statut).toBe('REFUSE');
    await request(http)
      .post(api(`/public/devis/${second}/refuser`))
      .send({})
      .expect(410);
    await request(http).post(api('/public/devis/faux-jeton/refuser')).send({}).expect(404);
  });

  // ── Demandes de devis, visites ──────────────────────────────────────────

  it('demande de devis : prendre en charge, perdre, rouvrir', async () => {
    const d = await post(assistante, '/demandes-devis', {
      clientId,
      description: `${tag} cuisine`,
      source: 'APPEL',
    }).expect(201);
    const id = d.body.id as number;
    await post(chef, `/demandes-devis/${id}/prendre-en-charge`).expect(403);
    expect(
      (await post(technico, `/demandes-devis/${id}/prendre-en-charge`).expect(200)).body.statut,
    ).toBe('EN_COURS');
    expect((await post(assistante, `/demandes-devis/${id}/perdre`).expect(200)).body.statut).toBe(
      'PERDU',
    );
    expect((await post(technico, `/demandes-devis/${id}/reouvrir`).expect(200)).body.statut).toBe(
      'EN_COURS',
    );
    const r = await post(technico, `/demandes-devis/${id}/reouvrir`).expect(422);
    expect(r.body.code).toBe('TRANSITION_DEMANDE_INTERDITE');
  });

  it('visite : voir, déplacer ; une visite faite ne se modifie plus', async () => {
    const demain = new Date();
    demain.setDate(demain.getDate() + 1);
    demain.setHours(10, 0, 0, 0);
    const v = await post(technico, '/visites', {
      clientId,
      dateHeure: demain.toISOString(),
      objet: 'Métré',
    }).expect(201);
    const id = v.body.id as number;

    const vue = await get(assistante, `/visites/${id}`).expect(200);
    expect(vue.body.objet).toBe('Métré');
    await get(chef, `/visites/${id}`).expect(403);

    const apres = new Date(demain);
    apres.setDate(apres.getDate() + 2);
    const m = await patch(technico, `/visites/${id}`, {
      dateHeure: apres.toISOString(),
      dureeMinutes: 90,
      objet: 'Métré cuisine',
    }).expect(200);
    expect(new Date(m.body.dateHeure).toISOString()).toBe(apres.toISOString());
    expect(m.body.objet).toBe('Métré cuisine');

    await post(technico, `/visites/${id}/faite`, {}).expect(200);
    await patch(technico, `/visites/${id}`, { objet: 'x' }).expect(422);
  });

  // ── Factures ────────────────────────────────────────────────────────────

  it('facture brouillon : ajouter, modifier, supprimer une ligne ; envoyer après émission', async () => {
    const devisId = await devisAvecDeuxLignes();
    await post(technico, `/devis/${devisId}/envoyer`).expect(200);
    await post(technico, `/devis/${devisId}/signer-conseiller`, { verbal: true }).expect(200);
    const [facture] = (await get(admin, `/factures?devisId=${devisId}`).expect(200)).body.data as {
      id: number;
      statut: string;
    }[];
    expect(facture.statut).toBe('BROUILLON');
    const id = facture.id;

    await post(technico, `/factures/${id}/lignes`, {
      description: 'x',
      quantite: 1,
      prixUnitaireHT: 1,
    }).expect(403);
    const ajout = await post(assistante, `/factures/${id}/lignes`, {
      description: `${tag} frais`,
      quantite: 2,
      unite: 'u',
      prixUnitaireHT: 50,
    }).expect(201);
    const ligne = (ajout.body.lignes as { id: number; description: string }[]).find(
      (l) => l.description === `${tag} frais`,
    )!;
    expect(ligne).toBeDefined();

    const modif = await patch(assistante, `/factures/${id}/lignes/${ligne.id}`, {
      description: `${tag} frais 2`,
      quantite: 3,
      prixUnitaireHT: 50,
    }).expect(200);
    expect(JSON.stringify(modif.body)).toContain(`${tag} frais 2`);

    await del(assistante, `/factures/${id}/lignes/${ligne.id}`).expect(200);
    await del(assistante, `/factures/${id}/lignes/${ligne.id}`).expect(404);

    await post(admin, `/factures/${id}/envoyer`).expect(422); // draft: not sent
    await post(admin, `/factures/${id}/emettre`, {}).expect(200);
    await post(admin, `/factures/${id}/lignes`, {
      description: 'x',
      quantite: 1,
      prixUnitaireHT: 1,
    }).expect(422);
    const envoi = await post(assistante, `/factures/${id}/envoyer`).expect(200);
    expect(envoi.body.emailSent).toBe(true);
    expect(t.mail.lastTo(clientEmail)).toBeDefined();
  });

  // ── Commandes fournisseur, dépenses, stock ──────────────────────────────

  describe('commandes fournisseur', () => {
    let fournisseurId: number;
    let materiauId: number;
    let stockAvant: number;
    const nouvelleCommande = async (notes: string) =>
      (
        await post(admin, '/commandes-fournisseur', {
          fournisseurId,
          lignes: [{ materiauId, quantite: 10 }],
          notes,
        }).expect(201)
      ).body as { id: number; lignes: { id: number }[] };

    beforeAll(async () => {
      const m = await t.prisma.materiau.findFirstOrThrow({
        where: { actif: true, fournisseur: { actif: true, email: { not: null } } },
      });
      materiauId = m.id;
      fournisseurId = m.fournisseurId!;
      stockAvant = m.stockActuel.toNumber();
    });

    afterAll(async () => {
      // Orders, receptions and stock movements removed; stock put back for the other suites
      const commandes = await t.prisma.commandeFournisseur.findMany({
        where: { notes: { startsWith: tag } },
        select: { id: true, reference: true },
      });
      const ids = commandes.map((c) => c.id);
      const rids = (
        await t.prisma.reception.findMany({
          where: { commandeFournisseurId: { in: ids } },
          select: { id: true },
        })
      ).map((r) => r.id);
      await t.prisma.fichier.deleteMany({ where: { receptionId: { in: rids } } });
      await t.prisma.mouvementStock.deleteMany({
        where: { reference: { in: commandes.map((c) => c.reference) } },
      });
      await t.prisma.reception.deleteMany({ where: { id: { in: rids } } });
      await t.prisma.commandeFournisseur.deleteMany({ where: { id: { in: ids } } });
      await t.prisma.materiau.update({
        where: { id: materiauId },
        data: { stockActuel: stockAvant },
      });
    });

    it('avant envoi : date, notes et quantités ; puis envoyée, expédiée, reçue, clôturée', async () => {
      const c = await nouvelleCommande(`${tag} a`);
      // Sent like the web does (fromDateInput: noon, full ISO date)
      const demain = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const m = await patch(technico, `/commandes-fournisseur/${c.id}`, {
        dateLivraisonPrevue: new Date(`${demain}T12:00:00`).toISOString(),
        notes: `${tag} a2`,
      }).expect(200);
      expect(m.body.notes).toBe(`${tag} a2`);
      expect(m.body.dateLivraisonPrevue).toContain(demain);

      const q = await put(assistante, `/commandes-fournisseur/${c.id}/lignes`, {
        lignes: [{ ligneId: c.lignes[0].id, quantite: 12 }],
      }).expect(200);
      expect(Number(q.body.lignes[0].quantite)).toBe(12);
      await put(assistante, `/commandes-fournisseur/${c.id}/lignes`, {
        lignes: [{ ligneId: 999999999, quantite: 1 }],
      }).expect(422);

      await post(admin, `/commandes-fournisseur/${c.id}/expediee`).expect(422); // not sent yet
      await post(admin, `/commandes-fournisseur/${c.id}/envoyer`).expect(200);
      await put(assistante, `/commandes-fournisseur/${c.id}/lignes`, {
        lignes: [{ ligneId: c.lignes[0].id, quantite: 1 }],
      }).expect(422);

      expect(
        (await post(technico, `/commandes-fournisseur/${c.id}/expediee`).expect(200)).body
          .statutLivraison,
      ).toBe('EXPEDIEE');
      await post(admin, `/commandes-fournisseur/${c.id}/annuler`).expect(422);

      // (the chef only sees the orders of his job sites: this one has none)
      await post(admin, `/commandes-fournisseur/${c.id}/receptions`, {
        lignes: [{ ligneId: c.lignes[0].id, quantite: 12 }],
      }).expect(201);
      expect(
        (await post(admin, `/commandes-fournisseur/${c.id}/cloturer`).expect(200)).body
          .statutLivraison,
      ).toBe('CLOTUREE');
      await post(admin, `/commandes-fournisseur/${c.id}/cloturer`).expect(422);

      const mouvements = await get(chef, `/stock/mouvements?materiauId=${materiauId}`).expect(200);
      expect(mouvements.body.data.length).toBeGreaterThan(0);
      expect(mouvements.body.data[0].materiauId ?? mouvements.body.data[0].materiau?.id).toBe(
        materiauId,
      );
      await get(await t.tokenFor(SEED.sousTraitant), '/stock/mouvements').expect(403);
    });

    it('une commande non reçue s’annule ; le chef ne peut pas', async () => {
      const c = await nouvelleCommande(`${tag} b`);
      await post(chef, `/commandes-fournisseur/${c.id}/annuler`).expect(403);
      expect(
        (await post(admin, `/commandes-fournisseur/${c.id}/annuler`).expect(200)).body
          .statutLivraison,
      ).toBe('ANNULEE');
      await patch(admin, `/commandes-fournisseur/${c.id}`, { notes: 'x' }).expect(422);
    });
  });

  it('dépense : ajouter une page tant qu’elle est en brouillon', async () => {
    const d = await request(http)
      .post(api('/depenses'))
      .set(auth(chef))
      .attach('fichier', JPEG, 'facture.jpg')
      .field('fournisseurNom', `${tag} Point P`)
      .field('numeroFacture', `${tag}-1`)
      .field('dateFacture', '2026-11-17')
      .field('montantHT', '100')
      .field('montantTVA', '20')
      .field('montantTTC', '120')
      .field('notes', tag)
      .expect(201);
    const id = d.body.id as number;

    const page = await request(http)
      .post(api(`/depenses/${id}/fichiers`))
      .set(auth(chef))
      .attach('fichier', JPEG, 'page2.jpg')
      .field('latitude', '48.85')
      .field('longitude', '2.35')
      .expect(201);
    expect(page.body.id).toBeDefined();
    const fiche = await get(assistante, `/depenses/${id}`).expect(200);
    expect(fiche.body.fichiers).toHaveLength(2);

    await request(http)
      .post(api(`/depenses/${id}/fichiers`))
      .set(auth(chef))
      .expect(422);
    await post(assistante, `/depenses/${id}/valider`).expect(200);
    await request(http)
      .post(api(`/depenses/${id}/fichiers`))
      .set(auth(chef))
      .attach('fichier', JPEG, 'page3.jpg')
      .expect(422);
  });
});
