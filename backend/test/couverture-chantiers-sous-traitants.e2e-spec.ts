import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

/**
 * Coverage of the actions no other e2e test called (11/12): job site statuses, CSV import,
 * 2D plan, documents, tasks and checklist; dwellings (logements); delegated installation
 * (change, cancel, PV refused, PV PDF); sous-traitant record, portal account link,
 * insurances, availabilities, ratings and contracts.
 */
describe('Couverture : chantiers, logements, installations, sous-traitants (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let technico: string;
  let assistante: string;
  let chef: string;
  let agentSav: string;
  let installateur: string;
  let chefId: number;
  let installateurStId: number;
  let installateurEtaitPoseur: boolean;
  let clientId: number;
  const tag = `e2e-cov-ch-${Date.now()}`;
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
  const nouveauChantier = async (adresse: string, avecChef = true) =>
    (
      await post(admin, '/chantiers', {
        clientId,
        adresse: `${adresse} ${tag}`,
        ...(avecChef && { chefChantierId: chefId }),
      }).expect(201)
    ).body.id as number;
  const nouveauST = async (nom: string) =>
    (await post(admin, '/sous-traitants', { nom: `${tag} ${nom}` }).expect(201)).body.id as number;

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, technico, assistante, chef, agentSav, installateur] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.technico),
      t.tokenFor(SEED.assistante),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.agentSav),
      t.tokenFor(SEED.sousTraitant),
    ]);
    chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;
    const stUserId = (
      await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } })
    ).id;
    const st = await t.prisma.sousTraitant.findFirstOrThrow({ where: { userId: stUserId } });
    installateurStId = st.id;
    installateurEtaitPoseur = st.installateur;
    await t.prisma.sousTraitant.update({ where: { id: st.id }, data: { installateur: true } });
    clientId = (
      await post(admin, '/clients', {
        nom: `${tag} Client`,
        email: clientEmail,
        adresseClient: '9 rue du Test, Lyon',
      }).expect(201)
    ).body.id;
  });

  afterAll(async () => {
    const installations = await t.prisma.installation.findMany({
      where: { chantier: { clientId } },
      select: { id: true, pvFichierId: true },
    });
    const ids = installations.map((i) => i.id);
    await t.prisma.fichier.deleteMany({
      where: {
        OR: [
          { installationId: { in: ids } },
          { id: { in: installations.flatMap((i) => (i.pvFichierId ? [i.pvFichierId] : [])) } },
        ],
      },
    });
    await t.prisma.installation.deleteMany({ where: { id: { in: ids } } });
    await t.prisma.logement.deleteMany({ where: { chantier: { clientId } } });
    const sts = await t.prisma.sousTraitant.findMany({
      where: { nom: { startsWith: tag } },
      select: { id: true },
    });
    const stIds = sts.map((s) => s.id);
    await t.prisma.paiementSousTraitant.deleteMany({ where: { sousTraitantId: { in: stIds } } });
    await t.prisma.contratSousTraitant.deleteMany({
      where: { OR: [{ sousTraitantId: { in: stIds } }, { chantier: { clientId } }] },
    });
    await t.prisma.sousTraitant.deleteMany({ where: { id: { in: stIds } } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.client.delete({ where: { id: clientId } });
    await t.prisma.user.deleteMany({ where: { email: { startsWith: tag } } });
    await t.prisma.sousTraitant.update({
      where: { id: installateurStId },
      data: { installateur: installateurEtaitPoseur },
    });
    await t.close();
  });

  // ── Chantiers ───────────────────────────────────────────────────────────

  it('statuts : démarrer, suspendre, reprendre, annuler ; un chantier annulé est figé', async () => {
    const id = await nouveauChantier('1 rue Statuts');
    await post(chef, `/chantiers/${id}/suspendre`).expect(422); // still PLANIFIE
    await post(admin, `/chantiers/${id}/demarrer`).expect(200);

    await post(technico, `/chantiers/${id}/suspendre`).expect(403);
    expect((await post(chef, `/chantiers/${id}/suspendre`).expect(200)).body.statut).toBe(
      'SUSPENDU',
    );
    expect((await post(assistante, `/chantiers/${id}/reprendre`).expect(200)).body.statut).toBe(
      'EN_COURS',
    );
    await post(chef, `/chantiers/${id}/annuler`).expect(403);
    expect((await post(admin, `/chantiers/${id}/annuler`).expect(200)).body.statut).toBe('ANNULE');
    await post(admin, `/chantiers/${id}/reprendre`).expect(422);
    const fige = await put(admin, `/chantiers/${id}/plan-2d`, { plan: { murs: [] } }).expect(422);
    expect(fige.body.code).toBe('CHANTIER_FERME');
  });

  it('plan 2D enregistré puis effacé ; document lien ajouté puis supprimé', async () => {
    const id = await nouveauChantier('2 rue Plan');
    const plan = { murs: [{ x1: 0, y1: 0, x2: 400, y2: 0 }], echelle: 1 };
    await put(technico, `/chantiers/${id}/plan-2d`, { plan }).expect(403);
    expect((await put(chef, `/chantiers/${id}/plan-2d`, { plan }).expect(200)).body.saved).toBe(
      true,
    );
    expect((await get(admin, `/chantiers/${id}`).expect(200)).body.plan2d).toEqual(plan);
    await put(admin, `/chantiers/${id}/plan-2d`, { plan: 'pas un objet' }).expect(400);
    await del(assistante, `/chantiers/${id}/plan-2d`).expect(204);
    expect((await get(admin, `/chantiers/${id}`).expect(200)).body.plan2d).toBeNull();

    const doc = await post(admin, `/chantiers/${id}/documents`, {
      nom: 'Permis',
      type: 'ADMIN',
      url: 'https://exemple.fr/permis.pdf',
    }).expect(201);
    const docId = (doc.body.id ?? doc.body.documents?.at(-1)?.id) as number;
    expect(docId).toBeDefined();
    await del(technico, `/chantiers/${id}/documents/${docId}`).expect(403);
    await del(chef, `/chantiers/${id}/documents/${docId}`).expect(204);
    await del(chef, `/chantiers/${id}/documents/${docId}`).expect(404);
  });

  it('tâches du chantier listées ; point de checklist supprimé', async () => {
    const id = await nouveauChantier('3 rue Taches');
    const tache = await post(admin, `/chantiers/${id}/taches`, {
      libelle: `${tag} Carrelage`,
      dateDebut: new Date().toISOString(),
    }).expect(201);
    const tacheId = tache.body.id as number;
    const avec = await post(admin, `/chantiers/${id}/taches/${tacheId}/checklist`, {
      libelle: 'Mur cuisine',
    }).expect(201);
    const itemId = avec.body.checklist[0].id as number;

    const liste = await get(chef, `/chantiers/${id}/taches`).expect(200);
    const trouvee = (liste.body as { id: number; libelle: string }[]).find((x) => x.id === tacheId);
    expect(trouvee?.libelle).toBe(`${tag} Carrelage`);
    await get(agentSav, `/chantiers/${id}/taches`).expect(403);

    await del(technico, `/chantiers/${id}/taches/${tacheId}/checklist/${itemId}`).expect(403);
    const apres = await del(chef, `/chantiers/${id}/taches/${tacheId}/checklist/${itemId}`).expect(
      200,
    );
    expect(apres.body.checklist).toHaveLength(0);
    await del(chef, `/chantiers/${id}/taches/${tacheId}/checklist/${itemId}`).expect(404);
  });

  it('import CSV de chantiers : simulation, puis création, doublons ignorés, erreurs par ligne', async () => {
    const csv = [
      'client;adresse;description;debut;fin',
      `${clientEmail};10 rue Import ${tag};Cuisine;2027-01-10;2027-01-20`,
      `${clientEmail};11 rue Import ${tag};Salle de bain;;`,
      `Inconnu ${tag};12 rue Import;;;`,
      `${clientEmail};;;;`,
    ].join('\n');
    await post(chef, '/chantiers/import', { csv }).expect(403);

    const simu = await post(technico, '/chantiers/import?simulation=1', { csv }).expect(201);
    expect(simu.body).toMatchObject({ lignes: 4, crees: 2, simulation: true });
    expect(simu.body.erreurs).toHaveLength(2);
    expect(
      await t.prisma.chantier.count({ where: { clientId, adresse: { contains: 'rue Import' } } }),
    ).toBe(0);

    const vrai = await post(assistante, '/chantiers/import', { csv }).expect(201);
    expect(vrai.body).toMatchObject({ crees: 2, simulation: false });
    expect(
      await t.prisma.chantier.count({ where: { clientId, adresse: { contains: 'rue Import' } } }),
    ).toBe(2);

    const encore = await post(assistante, '/chantiers/import', { csv }).expect(201);
    expect(encore.body).toMatchObject({ crees: 0, ignores: 2 });
    await post(admin, '/chantiers/import', { csv: '' }).expect(422);
  });

  // ── Logements ───────────────────────────────────────────────────────────

  it('logements : import CSV, liste, choix, modification, suppression', async () => {
    const id = await nouveauChantier('4 rue Logements');
    const csv = [
      'batiment;etage;numero;type;surface;partie commune',
      'A;1;101;T3;65,5;non',
      'A;1;102;T2;45;non',
      'A;;Hall;;;oui',
      'A;2;;T2;;non',
    ].join('\n');
    await post(chef, `/chantiers/${id}/logements/import`, { csv }).expect(403);
    const simu = await post(agentSav, `/chantiers/${id}/logements/import?simulation=1`, {
      csv,
    }).expect(201);
    expect(simu.body).toMatchObject({ crees: 3, misAJour: 0, simulation: true });
    expect(simu.body.erreurs).toHaveLength(1);

    await post(agentSav, `/chantiers/${id}/logements/import`, { csv }).expect(201);
    const encore = await post(admin, `/chantiers/${id}/logements/import`, { csv }).expect(201);
    expect(encore.body).toMatchObject({ crees: 0, misAJour: 3 });

    const liste = await get(chef, `/chantiers/${id}/logements`).expect(200);
    const tous = JSON.stringify(liste.body);
    expect(tous).toContain('101');
    expect(tous).toContain('Hall');
    const options = await get(agentSav, `/chantiers/${id}/logements/options`).expect(200);
    expect(options.body.length).toBeGreaterThanOrEqual(3);

    const l101 = await t.prisma.logement.findFirstOrThrow({
      where: { chantierId: id, numero: '101' },
    });
    await patch(chef, `/logements/${l101.id}`, { notes: 'x' }).expect(403);
    const m = await patch(agentSav, `/logements/${l101.id}`, {
      type: 'T4',
      notes: `${tag}`,
    }).expect(200);
    expect(m.body).toMatchObject({ type: 'T4', notes: tag });

    await del(chef, `/logements/${l101.id}`).expect(403);
    await del(technico, `/logements/${l101.id}`).expect(204);
    await del(technico, `/logements/${l101.id}`).expect(404);
  });

  // ── Installations déléguées ─────────────────────────────────────────────

  describe('installation déléguée', () => {
    const chantierLesDeux = async (adresse: string) => {
      const id = await nouveauChantier(adresse, false);
      await patch(admin, `/chantiers/${id}`, { modeInstallation: 'LES_DEUX' }).expect(200);
      return id;
    };
    const proposee = async (adresse: string) => {
      const chantierId = await chantierLesDeux(adresse);
      const inst = await post(admin, '/installations', { chantierId }).expect(201);
      const id = inst.body.id as number;
      await post(admin, `/installations/${id}/attribuer`, {
        sousTraitantId: installateurStId,
        dateSouhaitee: '2027-02-01',
      }).expect(200);
      return id;
    };

    it('date et note modifiées par le bureau ; annulée avant acceptation seulement', async () => {
      const id = await proposee('5 rue Pose');
      await patch(technico, `/installations/${id}`, { note: 'x' }).expect(403);
      const m = await patch(assistante, `/installations/${id}`, {
        dateSouhaitee: '2027-02-15',
        note: `${tag} accès par la cour`,
      }).expect(200);
      expect(m.body.dateSouhaitee).toContain('2027-02-15');
      expect(JSON.stringify(m.body)).toContain('accès par la cour');

      await del(technico, `/installations/${id}`).expect(403);
      await del(admin, `/installations/${id}`).expect(204);
      await get(admin, `/installations/${id}`).expect(404);

      const id2 = await proposee('6 rue Pose');
      await post(installateur, `/installateur/missions/${id2}/accepter`).expect(200);
      const refus = await del(admin, `/installations/${id2}`).expect(422);
      expect(refus.body.code).toBeDefined();
    });

    it('PV : PDF à imprimer ; PV illisible refusé par le bureau, l’installateur renvoie', async () => {
      const id = await proposee('7 rue Pose');
      await post(installateur, `/installateur/missions/${id}/accepter`).expect(200);
      await post(installateur, `/installateur/missions/${id}/dates/confirmer`).expect(200);
      for (const etape of ['LIVRAISON', 'POSE'] as const) {
        await request(http)
          .post(api(`/installateur/missions/${id}/etapes/${etape}/photos`))
          .set(auth(installateur))
          .attach('photos', JPEG, `${etape}.jpg`)
          .expect(201);
        await post(installateur, `/installateur/missions/${id}/avancer`, {
          etape: etape === 'LIVRAISON' ? 'POSE' : 'FINITIONS',
        }).expect(200);
      }

      const pdf = await get(assistante, `/installations/${id}/pv`)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200);
      expect(pdf.headers['content-type']).toMatch(/application\/pdf/);
      expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
      await get(technico, `/installations/${id}/pv`).expect(403);

      await post(admin, `/installations/${id}/pv/rejeter`, { motif: 'x' }).expect(422); // no PV yet
      await request(http)
        .post(api(`/installateur/missions/${id}/pv`))
        .set(auth(installateur))
        .attach('fichier', JPEG, 'pv-flou.jpg')
        .expect(201);
      await post(admin, `/installations/${id}/pv/rejeter`, {}).expect(400);
      const rejete = await post(assistante, `/installations/${id}/pv/rejeter`, {
        motif: 'QR illisible, reprenez la photo',
      }).expect(200);
      expect(rejete.body).toMatchObject({ etape: 'FINITIONS', pvAVerifier: false });
      // The installer can send it again
      await request(http)
        .post(api(`/installateur/missions/${id}/pv`))
        .set(auth(installateur))
        .attach('fichier', JPEG, 'pv-net.jpg')
        .expect(201);
    });
  });

  // ── Sous-traitants ──────────────────────────────────────────────────────

  it('fiche modifiée ; compte du portail lié / délié (rôle SOUS_TRAITANT seulement)', async () => {
    const id = await nouveauST('Plomberie');
    await patch(chef, `/sous-traitants/${id}`, { telephone: '0600000000' }).expect(403);
    const m = await patch(admin, `/sous-traitants/${id}`, {
      specialite: 'Plomberie',
      telephone: '0611223344',
    }).expect(200);
    expect(m.body.telephone).toBeTruthy();

    const chefCompte = await put(admin, `/sous-traitants/${id}/compte`, { userId: chefId }).expect(
      422,
    );
    expect(chefCompte.body.code).toBe('COMPTE_INVALIDE');
    const seedSt = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } }))
      .id;
    const deja = await put(admin, `/sous-traitants/${id}/compte`, { userId: seedSt }).expect(422);
    expect(deja.body.code).toBe('COMPTE_DEJA_LIE');

    // 22/12: a SOUS_TRAITANT account is created linked to its subcontractor. Created on a
    // holder record, then unlinked, to test linking an existing free account below.
    const email = `${tag}-st@test.fr`;
    const support = await nouveauST('Support compte');
    const nouveau = await post(admin, '/users', {
      email,
      nom: `${tag} ST`,
      prenom: 'Test',
      role: 'SOUS_TRAITANT',
      sousTraitantId: support,
    }).expect(201);
    const userId = nouveau.body.user.id as number;
    await put(admin, `/sous-traitants/${support}/compte`, { userId: null }).expect(200);
    await put(technico, `/sous-traitants/${id}/compte`, { userId }).expect(403);
    expect(
      (await put(admin, `/sous-traitants/${id}/compte`, { userId }).expect(200)).body.userId,
    ).toBe(userId);
    // The new account reaches its portal
    await get(await t.tokenFor(email), '/portail/sous-traitant/profil').expect(200);
    expect(
      (await put(admin, `/sous-traitants/${id}/compte`, { userId: null }).expect(200)).body.userId,
    ).toBeNull();
  });

  it('assurance, disponibilité et notation supprimées', async () => {
    const id = await nouveauST('Électricité');
    const chantierId = await nouveauChantier('8 rue Notation');
    const a = await post(admin, `/sous-traitants/${id}/assurances`, {
      typeAssurance: 'DECENNALE',
      numeroAttestation: 'D-9',
      compagnieAssurance: 'SMABTP',
      dateExpiration: '2030-01-01',
    }).expect(201);
    await del(chef, `/sous-traitants/${id}/assurances/${a.body.id}`).expect(403);
    await del(admin, `/sous-traitants/${id}/assurances/${a.body.id}`).expect(204);
    await del(admin, `/sous-traitants/${id}/assurances/${a.body.id}`).expect(404);

    await post(admin, `/sous-traitants/${id}/disponibilites`, {
      dateDebut: '2027-03-10',
      dateFin: '2027-03-01',
    }).expect(422);
    await post(chef, `/sous-traitants/${id}/disponibilites`, {
      dateDebut: '2027-03-01',
      dateFin: '2027-03-10',
    }).expect(403);
    const d = await post(admin, `/sous-traitants/${id}/disponibilites`, {
      dateDebut: '2027-03-01',
      dateFin: '2027-03-10',
      disponible: false,
      notes: 'Congés',
    }).expect(201);
    expect(d.body.disponible).toBe(false);
    await del(chef, `/sous-traitants/${id}/disponibilites/${d.body.id}`).expect(403);
    await del(admin, `/sous-traitants/${id}/disponibilites/${d.body.id}`).expect(204);
    await del(admin, `/sous-traitants/${id}/disponibilites/${d.body.id}`).expect(404);

    const n = await post(admin, `/sous-traitants/${id}/notations`, {
      chantierId,
      noteQualite: 5,
      noteDelai: 5,
      noteCommunication: 5,
    }).expect(201);
    await del(chef, `/sous-traitants/${id}/notations/${n.body.id}`).expect(403);
    await del(admin, `/sous-traitants/${id}/notations/${n.body.id}`).expect(204);
    await del(admin, `/sous-traitants/${id}/notations/${n.body.id}`).expect(404);
  });

  it('contrats : liste, montant modifié, terminer ou résilier', async () => {
    const st = await nouveauST('Maçonnerie');
    const chantierId = await nouveauChantier('9 rue Contrat');
    const creer = async (montantHT: number) =>
      (
        await post(admin, '/contrats-sous-traitance', {
          sousTraitantId: st,
          chantierId,
          montantHT,
        }).expect(201)
      ).body.id as number;

    const c1 = await creer(1000);
    const liste = await get(assistante, `/contrats-sous-traitance?sousTraitantId=${st}`).expect(
      200,
    );
    expect(JSON.stringify(liste.body)).toContain(String(c1));
    const vuChef = await get(chef, `/contrats-sous-traitance?chantierId=${chantierId}`).expect(200);
    expect(JSON.stringify(vuChef.body)).not.toMatch(/"montantHT"/);
    await get(technico, '/contrats-sous-traitance').expect(403);

    await patch(assistante, `/contrats-sous-traitance/${c1}`, { montantHT: 1 }).expect(403);
    const m = await patch(admin, `/contrats-sous-traitance/${c1}`, {
      montantHT: 1200,
      dateDebut: '2027-01-01',
      dateFin: '2027-02-01',
    }).expect(200);
    expect(Number(m.body.montantHT)).toBe(1200);

    await post(admin, `/contrats-sous-traitance/${c1}/terminer`).expect(422); // still a draft
    // Activation needs a valid ten-year insurance (décennale)
    const sans = await post(admin, `/contrats-sous-traitance/${c1}/activer`).expect(422);
    expect(sans.body.code).toBe('DECENNALE_MANQUANTE');
    await post(admin, `/sous-traitants/${st}/assurances`, {
      typeAssurance: 'DECENNALE',
      numeroAttestation: 'D-10',
      compagnieAssurance: 'SMABTP',
      dateExpiration: '2030-01-01',
    }).expect(201);
    await post(admin, `/contrats-sous-traitance/${c1}/activer`).expect(200);
    expect(
      (await post(admin, `/contrats-sous-traitance/${c1}/terminer`).expect(200)).body.statut,
    ).toBe('TERMINE');
    await post(admin, `/contrats-sous-traitance/${c1}/resilier`).expect(422);

    const c2 = await creer(500);
    await post(assistante, `/contrats-sous-traitance/${c2}/resilier`).expect(403);
    expect(
      (await post(admin, `/contrats-sous-traitance/${c2}/resilier`).expect(200)).body.statut,
    ).toBe('RESILIE');
  });
});
