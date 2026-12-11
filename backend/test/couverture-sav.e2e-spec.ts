import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** A day from today at a given hour (local time), as ISO. */
const jour = (dans: number, heure: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dans);
  d.setHours(heure, 0, 0, 0);
  return d.toISOString();
};

/**
 * Coverage of the SAV actions no other e2e test called (11/12): ticket edit, qualify, plan, wait
 * for the client, take back from a subcontractor, duplicates, late and survey figures, Excel
 * export; planning, technician profile, absences, suggestions; missions sent by hand, slot refused,
 * report validated, mission cancelled; guarantees and reservations; preventive maintenance.
 */
describe('Couverture : SAV, garanties, maintenance (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let resp: string;
  let agent: string;
  let chef: string;
  let st: string;
  let technico: string;
  let agentId: number;
  let stCompanyId: number;
  let companyId: number;
  let transmissionManuelleAvant: boolean;
  let clientId: number;
  let chantierId: number;
  let logementId: number;
  const tag = `e2e-cov-sav-${Date.now()}`;
  const clientEmail = `${tag}@client.test`;
  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const api = (p: string) => `/api/v1${p}`;
  const get = (tk: string, p: string) => request(http).get(api(p)).set(auth(tk));
  const post = (tk: string, p: string, b: object = {}) =>
    request(http).post(api(p)).set(auth(tk)).send(b);
  const patch = (tk: string, p: string, b: object = {}) =>
    request(http).patch(api(p)).set(auth(tk)).send(b);
  const del = (tk: string, p: string) => request(http).delete(api(p)).set(auth(tk));
  const nouveauTicket = async (titre: string, extra: object = {}) =>
    (
      await post(resp, '/sav', {
        clientId,
        chantierId,
        logementId,
        titre: `${tag} ${titre}`,
        description: 'Fuite sous l’évier',
        ...extra,
      }).expect(201)
    ).body as { id: number; reference: string; statut: string };

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, resp, agent, chef, st, technico] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.responsableSav),
      t.tokenFor(SEED.agentSav),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.sousTraitant),
      t.tokenFor(SEED.technico),
    ]);
    const agentUser = await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.agentSav } });
    agentId = agentUser.id;
    companyId = agentUser.companyId;
    const stUserId = (
      await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } })
    ).id;
    stCompanyId = (await t.prisma.sousTraitant.findFirstOrThrow({ where: { userId: stUserId } }))
      .id;
    transmissionManuelleAvant = (
      await t.prisma.company.findUniqueOrThrow({ where: { id: companyId } })
    ).savTransmissionManuelle;
    const chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;

    clientId = (
      await post(admin, '/clients', {
        nom: `${tag} Client`,
        email: clientEmail,
        adresseClient: '3 rue du SAV, 75011 Paris',
      }).expect(201)
    ).body.id;
    chantierId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: '3 rue du SAV, 75011 Paris',
        chefChantierId: chefId,
      }).expect(201)
    ).body.id;
    await t.prisma.chantier.update({
      where: { id: chantierId },
      data: { statut: 'TERMINE', dateFin: new Date(Date.now() - 10 * 86_400_000) },
    });
    logementId = (
      await post(resp, `/chantiers/${chantierId}/logements`, { batiment: 'B', numero: '7' }).expect(
        201,
      )
    ).body.id;
  });

  afterAll(async () => {
    const tickets = await t.prisma.savTicket.findMany({
      where: { clientId },
      select: { id: true },
    });
    const ordres = await t.prisma.ordreMaintenance.findMany({
      where: { equipement: { chantierId } },
      select: { id: true },
    });
    await t.prisma.fichier.deleteMany({
      where: {
        OR: [
          { savTicketId: { in: tickets.map((x) => x.id) } },
          { chantierId },
          { ordreMaintenanceId: { in: ordres.map((o) => o.id) } },
          { garantie: { chantierId } },
          { reserve: { chantierId } },
        ],
      },
    });
    await t.prisma.savTicket.deleteMany({ where: { clientId } });
    await t.prisma.ordreMaintenance.deleteMany({ where: { id: { in: ordres.map((o) => o.id) } } });
    await t.prisma.planMaintenance.deleteMany({ where: { equipement: { chantierId } } });
    await t.prisma.equipement.deleteMany({ where: { chantierId } });
    await t.prisma.reserve.deleteMany({ where: { chantierId } });
    await t.prisma.garantie.deleteMany({ where: { chantierId } });
    await t.prisma.indisponibilite.deleteMany({ where: { motif: tag } });
    await t.prisma.clientProduit.deleteMany({ where: { clientId } });
    await t.prisma.logement.deleteMany({ where: { chantierId } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.clientEspaceLien.deleteMany({ where: { clientId } });
    await t.prisma.client.delete({ where: { id: clientId } });
    await t.prisma.company.update({
      where: { id: companyId },
      data: { savTransmissionManuelle: transmissionManuelleAvant },
    });
    await t.close();
  });

  // ── Tickets ─────────────────────────────────────────────────────────────

  it('ticket modifié : titre, priorité, technicien, échéance', async () => {
    const ticket = await nouveauTicket('Modifier');
    await patch(st, `/sav/${ticket.id}`, { titre: 'x' }).expect(403);
    const m = await patch(agent, `/sav/${ticket.id}`, {
      titre: `${tag} Modifié`,
      priorite: 'HAUTE',
      assignedToId: agentId,
      dateEcheance: jour(3, 12),
    }).expect(200);
    expect(m.body).toMatchObject({ titre: `${tag} Modifié`, priorite: 'HAUTE' });
    expect(m.body.assignedTo.id).toBe(agentId);
    await patch(agent, `/sav/${ticket.id}`, { priorite: 'PAS_UNE_PRIORITE' }).expect(400);
  });

  it('ticket du client qualifié ; planifié, en attente du client, avec un message visible', async () => {
    const lien = await post(admin, `/clients/${clientId}/espace/lien`).expect(201);
    const token = String(lien.body.url).split('/').pop()!;
    await request(http)
      .post(api(`/public/espace-client/${token}/sav`))
      .field('titre', `${tag} depuis l’espace`)
      .field('description', 'Le joint fuit')
      .field('chantierId', String(chantierId))
      .attach('photos', PNG, 'fuite.png')
      .expect(201);
    const ticket = await t.prisma.savTicket.findFirstOrThrow({
      where: { clientId, titre: `${tag} depuis l’espace` },
    });
    expect(ticket.statut).toBe('A_QUALIFIER');

    await post(st, `/sav/${ticket.id}/qualifier`).expect(403);
    expect((await post(agent, `/sav/${ticket.id}/qualifier`).expect(200)).body.statut).toBe(
      'OUVERT',
    );
    await post(agent, `/sav/${ticket.id}/qualifier`).expect(422);

    const avant = t.mail.sent.filter((m) => m.to === clientEmail).length;
    const planifie = await post(agent, `/sav/${ticket.id}/planifier`, {
      note: 'Passage jeudi matin',
      visibleClient: true,
    }).expect(200);
    expect(planifie.body.statut).toBe('PLANIFIE');
    await new Promise((r) => setTimeout(r, 100));
    const mails = t.mail.sent.filter((m) => m.to === clientEmail);
    expect(mails.length).toBeGreaterThan(avant);
    expect(mails.at(-1)?.text).toContain('Passage jeudi matin');

    expect((await post(agent, `/sav/${ticket.id}/attente-client`).expect(200)).body.statut).toBe(
      'EN_ATTENTE_CLIENT',
    );
    const fiche = await get(resp, `/sav/${ticket.id}`).expect(200);
    expect(fiche.body.historique.map((h: { statut: string }) => h.statut)).toEqual(
      expect.arrayContaining(['OUVERT', 'PLANIFIE', 'EN_ATTENTE_CLIENT']),
    );
  });

  it('doublons : tickets ouverts du même client / chantier / logement', async () => {
    const ticket = await nouveauTicket('Doublon');
    const r = await get(
      agent,
      `/sav/doublons?clientId=${clientId}&logementId=${logementId}`,
    ).expect(200);
    expect((r.body as { id: number }[]).map((x) => x.id)).toContain(ticket.id);
    expect((await get(agent, '/sav/doublons').expect(200)).body).toEqual([]);
    await get(agent, '/sav/doublons?clientId=abc').expect(400);
  });

  it('chiffres : retards, satisfaction, export Excel des indicateurs', async () => {
    const retards = await get(chef, '/sav/retards/stats?jours=30').expect(200);
    expect(retards.body).toBeDefined();
    const enquetes = await get(resp, '/sav/enquetes/stats').expect(200);
    expect(enquetes.body).toHaveProperty('envoyees');
    await get(chef, '/sav/enquetes/stats').expect(403);
    await get(agent, '/sav/enquetes/stats').expect(403);

    const xls = await get(resp, '/sav-indicateurs/export.xls?jours=30').expect(200);
    expect(xls.headers['content-type']).toContain('application/vnd.ms-excel');
    expect(xls.headers['content-disposition']).toContain('indicateurs-sav.xls');
    await get(agent, '/sav-indicateurs/export.xls').expect(403);
  });

  // ── Planning de l'équipe ────────────────────────────────────────────────

  it('planning, profil du technicien, absence supprimée, techniciens proposés', async () => {
    const planning = await get(agent, `/sav-planning?debut=${jour(0, 0)}&fin=${jour(7, 0)}`).expect(
      200,
    );
    expect(planning.body).toBeDefined();
    await get(agent, '/sav-planning').expect(400);

    await patch(agent, `/sav-planning/equipe/${agentId}`, { zones: ['75'] }).expect(403);
    const profil = await patch(resp, `/sav-planning/equipe/${agentId}`, {
      competences: ['Plomberie'],
      zones: ['75', '92'],
      habilitations: [],
    }).expect(200);
    expect(profil.body.competences).toEqual(['Plomberie']);
    expect(profil.body.zones).toEqual(['75', '92']);
    const clientUser = await t.prisma.user.findUniqueOrThrow({
      where: { email: SEED.fournisseur },
    });
    await patch(resp, `/sav-planning/equipe/${clientUser.id}`, { zones: ['75'] }).expect(404);

    const absence = await post(resp, '/sav-planning/absences', {
      userId: agentId,
      debut: jour(20, 0),
      fin: jour(20, 23),
      type: 'FORMATION',
      motif: tag,
    }).expect(201);
    const absenceId = absence.body.absence.id as number;
    await del(agent, `/sav-planning/absences/${absenceId}`).expect(403);
    await del(resp, `/sav-planning/absences/${absenceId}`).expect(204);
    await del(resp, `/sav-planning/absences/${absenceId}`).expect(404);

    const ticket = await nouveauTicket('Suggestions', { competenceRequise: 'Plomberie' });
    const sugg = await get(
      resp,
      `/sav/${ticket.id}/suggestions?debut=${jour(2, 9)}&fin=${jour(2, 10)}`,
    ).expect(200);
    expect(Array.isArray(sugg.body) || typeof sugg.body === 'object').toBe(true);
    expect(JSON.stringify(sugg.body)).toContain(String(agentId));
  });

  // ── Missions confiées à un sous-traitant ────────────────────────────────

  describe('missions de sous-traitance', () => {
    it('mission « à transmettre » envoyée à la main, puis annulée', async () => {
      await t.prisma.company.update({
        where: { id: companyId },
        data: { savTransmissionManuelle: true },
      });
      const produit = await post(admin, `/clients/${clientId}/produits`, {
        prestationId: (await t.prisma.prestation.findFirstOrThrow({ where: { companyId } })).id,
        sousTraitantId: stCompanyId,
        chantierId,
      }).expect(201);
      const ticket = await nouveauTicket('Produit du ST', { clientProduitId: produit.body.id });
      const mission = await t.prisma.missionSousTraitance.findFirstOrThrow({
        where: { ticketId: ticket.id },
      });
      expect(mission.statut).toBe('A_TRANSMETTRE');

      await post(agent, `/sav-missions/${mission.id}/transmettre`).expect(403);
      const envoyee = await post(resp, `/sav-missions/${mission.id}/transmettre`, {
        instructions: 'Clé chez la gardienne',
      }).expect(200);
      expect(envoyee.body.statut).toBe('TRANSMISE');
      await post(resp, `/sav-missions/${mission.id}/transmettre`).expect(422);

      // The company takes the ticket back: the mission is cancelled
      await post(agent, `/sav/${ticket.id}/reprendre`).expect(403);
      const repris = await post(resp, `/sav/${ticket.id}/reprendre`).expect(200);
      expect(repris.body.sousTraitant).toBeNull();
      expect(
        (await t.prisma.missionSousTraitance.findUniqueOrThrow({ where: { id: mission.id } }))
          .statut,
      ).toBe('ANNULEE');
      await post(resp, `/sav/${ticket.id}/reprendre`).expect(422);

      const autre = await post(resp, `/sav/${ticket.id}/missions`, {
        sousTraitantId: stCompanyId,
      }).expect(201);
      await post(st, `/sav-missions/${autre.body.id}/annuler`).expect(403);
      expect(
        (
          await post(resp, `/sav-missions/${autre.body.id}/annuler`, {
            motif: 'Fait en interne',
          }).expect(200)
        ).body.statut,
      ).toBe('ANNULEE');
      await post(resp, `/sav-missions/${autre.body.id}/annuler`).expect(422);
    });

    it('créneau refusé par le bureau, nouveau créneau validé, compte rendu validé', async () => {
      await t.prisma.company.update({
        where: { id: companyId },
        data: { savTransmissionManuelle: false },
      });
      const ticket = await nouveauTicket('Mission complète');
      const m = await post(resp, `/sav/${ticket.id}/missions`, {
        sousTraitantId: stCompanyId,
      }).expect(201);
      const id = m.body.id as number;
      await post(st, `/sav-missions/${id}/accepter`).expect(200);
      await post(st, `/sav-missions/${id}/proposer-rdv`, {
        technicienNom: 'Karim',
        debut: jour(4, 9),
        fin: jour(4, 10),
      }).expect(200);

      await post(resp, `/sav-missions/${id}/refuser-rdv`, {}).expect(400);
      await post(st, `/sav-missions/${id}/refuser-rdv`, { motif: 'x' }).expect(403);
      const refus = await post(resp, `/sav-missions/${id}/refuser-rdv`, {
        motif: 'Le client n’est pas là ce jour',
      }).expect(200);
      expect(refus.body.statut).toBe('ACCEPTEE');
      await post(resp, `/sav-missions/${id}/refuser-rdv`, { motif: 'x' }).expect(422);

      await post(st, `/sav-missions/${id}/proposer-rdv`, {
        technicienNom: 'Karim',
        debut: jour(5, 14),
        fin: jour(5, 15),
      }).expect(200);
      await post(resp, `/sav-missions/${id}/valider-rdv`).expect(200);
      await post(resp, `/sav-missions/${id}/valider`, {}).expect(422); // no report yet

      const fiche = await get(st, `/sav/${ticket.id}`).expect(200);
      const visite = (fiche.body.interventions as { id: number; statut: string }[]).find(
        (i) => i.statut === 'PLANIFIEE',
      )!;
      await post(st, `/sav/interventions/${visite.id}/demarrer`).expect(200);
      await post(st, `/sav/interventions/${visite.id}/terminer`, {
        travaux: 'Joint changé',
      }).expect(200);

      await post(st, `/sav-missions/${id}/valider`, {}).expect(403);
      const ok = await post(resp, `/sav-missions/${id}/valider`, { commentaire: 'Parfait' }).expect(
        200,
      );
      expect(ok.body.statut).toBe('VALIDEE');
    });
  });

  // ── Garanties et réserves ───────────────────────────────────────────────

  it('garantie : créée, modifiée, documents, résumé, supprimée', async () => {
    await post(chef, '/garanties', {
      chantierId,
      type: 'BIENNALE',
      dateDebut: jour(-10, 0),
      dateFin: jour(700, 0),
    }).expect(403);
    await post(agent, '/garanties', {
      chantierId,
      type: 'BIENNALE',
      dateDebut: jour(10, 0),
      dateFin: jour(0, 0),
    }).expect(422);
    const g = await post(agent, '/garanties', {
      chantierId,
      type: 'BIENNALE',
      libelle: `${tag} Chaudière`,
      dateDebut: jour(-10, 0),
      dateFin: jour(700, 0),
    }).expect(201);
    const id = g.body.id as number;
    const m = await patch(resp, `/garanties/${id}`, { libelle: `${tag} Chaudière B7` }).expect(200);
    expect(m.body.libelle).toBe(`${tag} Chaudière B7`);

    const docs = await request(http)
      .post(api(`/garanties/${id}/documents`))
      .set(auth(agent))
      .attach('fichiers', PNG, 'attestation.png')
      .expect(201);
    const fichiers = (docs.body.documents ?? docs.body.fichiers ?? docs.body) as { id: number }[];
    const fid = (Array.isArray(fichiers) ? fichiers : [fichiers]).at(-1)!.id;
    expect(fid).toBeDefined();
    await request(http)
      .post(api(`/garanties/${id}/documents`))
      .set(auth(agent))
      .expect(422);

    const resume = await get(chef, '/garanties/resume').expect(200);
    expect(resume.body).toBeDefined();

    await del(chef, `/garanties/${id}/documents/${fid}`).expect(403);
    const sansDoc = await del(agent, `/garanties/${id}/documents/${fid}`);
    expect([200, 204]).toContain(sansDoc.status);
    expect([404, 422]).toContain((await del(agent, `/garanties/${id}/documents/${fid}`)).status);

    await del(chef, `/garanties/${id}`).expect(403);
    expect([200, 204]).toContain((await del(technico, `/garanties/${id}`)).status);
    await patch(resp, `/garanties/${id}`, { libelle: 'x' }).expect(404);
  });

  it('réserve : choix, liste, modifiée, preuve supprimée, levée puis rouverte, supprimée', async () => {
    const options = await get(chef, '/reserves/options').expect(200);
    expect(options.body).toBeDefined();
    const r = await post(agent, '/reserves', {
      chantierId,
      description: `${tag} Plinthe`,
      localisation: 'Séjour',
    }).expect(201);
    const id = r.body.id as number;

    const liste = await get(chef, `/reserves?chantierId=${chantierId}`).expect(200);
    expect(JSON.stringify(liste.body)).toContain(`${tag} Plinthe`);
    const m = await patch(chef, `/reserves/${id}`, {
      description: `${tag} Plinthe décollée`,
      statut: 'EN_COURS',
    }).expect(200);
    expect(m.body).toMatchObject({ description: `${tag} Plinthe décollée`, statut: 'EN_COURS' });

    const preuves = await request(http)
      .post(api(`/reserves/${id}/preuves`))
      .set(auth(agent))
      .attach('photos', PNG, 'p1.png')
      .attach('photos', PNG, 'p2.png')
      .expect(201);
    const liste2 = (preuves.body.preuves ?? preuves.body) as { id: number }[];
    const premiere = (Array.isArray(liste2) ? liste2 : [liste2])[0].id;
    const sansPreuve = await del(chef, `/reserves/${id}/preuves/${premiere}`);
    expect([200, 204]).toContain(sansPreuve.status);

    await post(agent, `/reserves/${id}/lever`, { commentaire: 'Plinthe recollée' }).expect(200);
    await post(chef, `/reserves/${id}/rouvrir`).expect(403);
    const rouverte = await post(agent, `/reserves/${id}/rouvrir`).expect(200);
    expect(rouverte.body.statut).not.toBe('LEVEE');
    await post(agent, `/reserves/${id}/rouvrir`).expect(422);

    await del(chef, `/reserves/${id}`).expect(403);
    expect([200, 204]).toContain((await del(resp, `/reserves/${id}`)).status);
  });

  // ── Maintenance préventive ──────────────────────────────────────────────

  it('maintenance : import des équipements, fiche, modification, plan, report, annulation, photos', async () => {
    const csv = [
      'categorie;marque;modele;numero serie;batiment;numero;date installation',
      `Chaudière;Viessmann;V200;${tag}-1;B;7;2026-01-15`,
      `VMC;Atlantic;;${tag}-2;;;`,
      `;Sans catégorie;;;;;`,
      `Clim;Daikin;;${tag}-3;Z;99;`,
    ].join('\n');
    await post(chef, `/maintenance/chantiers/${chantierId}/equipements/import`, { csv }).expect(
      403,
    );
    const simu = await post(
      agent,
      `/maintenance/chantiers/${chantierId}/equipements/import?simulation=1`,
      {
        csv,
      },
    ).expect(201);
    expect(simu.body.erreurs).toHaveLength(2);
    expect(await t.prisma.equipement.count({ where: { chantierId } })).toBe(0);
    await post(agent, `/maintenance/chantiers/${chantierId}/equipements/import`, { csv }).expect(
      201,
    );
    expect(await t.prisma.equipement.count({ where: { chantierId } })).toBe(2);
    // Same serial numbers: updated, not duplicated
    await post(agent, `/maintenance/chantiers/${chantierId}/equipements/import`, { csv }).expect(
      201,
    );
    expect(await t.prisma.equipement.count({ where: { chantierId } })).toBe(2);

    const liste = await get(chef, `/maintenance/equipements?chantierId=${chantierId}`).expect(200);
    expect(JSON.stringify(liste.body)).toContain(`${tag}-1`);
    const chaudiere = await t.prisma.equipement.findFirstOrThrow({
      where: { chantierId, numeroSerie: `${tag}-1` },
    });
    expect(chaudiere.logementId).toBe(logementId);
    const fiche = await get(chef, `/maintenance/equipements/${chaudiere.id}`).expect(200);
    expect(fiche.body.marque).toBe('Viessmann');

    await patch(chef, `/maintenance/equipements/${chaudiere.id}`, { modele: 'x' }).expect(403);
    const m = await patch(agent, `/maintenance/equipements/${chaudiere.id}`, {
      modele: 'V300',
      dateInstallation: '2026-02-01',
    }).expect(200);
    expect(m.body.modele).toBe('V300');

    // Plan due in 5 days: an order is created at once (validation by the management)
    const plan = await post(resp, `/maintenance/equipements/${chaudiere.id}/plans`, {
      libelle: 'Entretien annuel',
      periodiciteMois: 12,
      prochaineEcheance: jour(5, 12),
      checklist: ['Pression'],
    }).expect(201);
    await patch(agent, `/maintenance/plans/${plan.body.id}`, { libelle: 'x' }).expect(403);
    const planModif = await patch(resp, `/maintenance/plans/${plan.body.id}`, {
      libelle: 'Entretien annuel chaudière',
      dureeEstimeeMinutes: 90,
    }).expect(200);
    expect(planModif.body.libelle).toBe('Entretien annuel chaudière');

    const [ordre] = (
      await get(resp, `/maintenance/ordres?equipementId=${chaudiere.id}`).expect(200)
    ).body as { id: number; statut: string }[];
    expect(ordre.statut).toBe('A_VALIDER');

    const tdb = await get(chef, '/maintenance/tableau-de-bord').expect(200);
    expect(tdb.body).toBeDefined();

    await request(http)
      .post(api(`/maintenance/ordres/${ordre.id}/photos`))
      .set(auth(resp))
      .field('phase', 'AVANT')
      .attach('photos', PNG, 'avant.png')
      .expect(422); // not on an order still to validate

    await post(resp, `/maintenance/ordres/${ordre.id}/valider`).expect(201);
    await post(agent, `/maintenance/ordres/${ordre.id}/reporter`, { motif: 'x' }).expect(403);
    await post(resp, `/maintenance/ordres/${ordre.id}/reporter`, {}).expect(400);
    expect(
      (await post(resp, `/maintenance/ordres/${ordre.id}/reporter`, { motif: 'Client absent' }))
        .body.statut,
    ).toBe('REPORTE');

    const photo = await request(http)
      .post(api(`/maintenance/ordres/${ordre.id}/photos`))
      .set(auth(resp))
      .field('phase', 'AVANT')
      .field('legende', 'Chaudière avant')
      .attach('photos', PNG, 'avant.png');
    expect(photo.status).toBe(201);
    await request(http)
      .post(api(`/maintenance/ordres/${ordre.id}/photos`))
      .set(auth(resp))
      .field('phase', 'JAMAIS')
      .attach('photos', PNG, 'x.png')
      .expect(400);

    await post(agent, `/maintenance/ordres/${ordre.id}/annuler`, { motif: 'x' }).expect(403);
    expect(
      (await post(resp, `/maintenance/ordres/${ordre.id}/annuler`, { motif: 'Contrat arrêté' }))
        .body.statut,
    ).toBe('ANNULE');
    await post(resp, `/maintenance/ordres/${ordre.id}/annuler`, { motif: 'encore' }).expect(422);
  });
});
