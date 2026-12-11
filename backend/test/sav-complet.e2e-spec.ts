import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, SEED, type TestApp } from './helpers/test-app';

// The daily route (Vercel Cron) needs a secret: set before the app reads its configuration
const CRON_SECRET = 'e2e-cron-secret-'.padEnd(32, 'x');
process.env.CRON_SECRET = CRON_SECRET;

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
 * SAV branch (feature/SAV) end to end: tickets and their statuses, visits (interventions),
 * missions of a subcontractor, preventive maintenance, guarantees and reservations, the client
 * space, the satisfaction survey, the daily task, and who may do what.
 */
describe('SAV complet (e2e)', () => {
  let t: TestApp;
  let http: App;
  let admin: string;
  let resp: string;
  let agent: string;
  let chef: string;
  let st: string;
  let fournisseur: string;
  let agentId: number;
  let chefId: number;
  let stCompanyId: number;
  let clientId: number;
  let chantierId: number;
  let chantierEnCoursId: number;
  let logementId: number;
  const tag = `e2e-sav-${Date.now()}`;
  const clientEmail = `${tag}@client.test`;
  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const api = (p: string) => `/api/v1${p}`;
  const post = (tk: string, p: string, body: object = {}) =>
    request(http).post(api(p)).set(auth(tk)).send(body);
  const get = (tk: string, p: string) => request(http).get(api(p)).set(auth(tk));
  const nouveauTicket = async (titre: string) =>
    (
      await post(resp, '/sav', {
        clientId,
        chantierId,
        logementId,
        titre: `${tag} ${titre}`,
        description: 'Fuite sous l’évier',
      }).expect(201)
    ).body as { id: number; reference: string; statut: string };

  beforeAll(async () => {
    t = await createTestApp();
    http = t.http;
    [admin, resp, agent, chef, st, fournisseur] = await Promise.all([
      t.tokenFor(SEED.admin),
      t.tokenFor(SEED.responsableSav),
      t.tokenFor(SEED.agentSav),
      t.tokenFor(SEED.chef),
      t.tokenFor(SEED.sousTraitant),
      t.tokenFor(SEED.fournisseur),
    ]);
    agentId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.agentSav } })).id;
    chefId = (await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.chef } })).id;
    const stUserId = (
      await t.prisma.user.findUniqueOrThrow({ where: { email: SEED.sousTraitant } })
    ).id;
    stCompanyId = (await t.prisma.sousTraitant.findFirstOrThrow({ where: { userId: stUserId } }))
      .id;

    clientId = (
      await post(admin, '/clients', { nom: `${tag} Client`, email: clientEmail }).expect(201)
    ).body.id;
    chantierId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: '3 rue du SAV',
        chefChantierId: chefId,
      }).expect(201)
    ).body.id;
    chantierEnCoursId = (
      await post(admin, '/chantiers', {
        clientId,
        adresse: '5 rue du Chantier',
        chefChantierId: chefId,
      }).expect(201)
    ).body.id;
    // Works finished 10 days ago: the SAV opens only on a finished site, within the company's period
    await t.prisma.chantier.update({
      where: { id: chantierId },
      data: { statut: 'TERMINE', dateFin: new Date(Date.now() - 10 * 86_400_000) },
    });
    logementId = (
      await post(resp, `/chantiers/${chantierId}/logements`, {
        batiment: 'A',
        numero: '12',
      }).expect(201)
    ).body.id;
  });

  afterAll(async () => {
    // Tickets, visits, missions, surveys and site data are removed by cascade
    const tickets = await t.prisma.savTicket.findMany({
      where: { clientId },
      select: { id: true },
    });
    await t.prisma.fichier.deleteMany({
      where: {
        OR: [
          { savTicketId: { in: tickets.map((x) => x.id) } },
          { chantierId: { in: [chantierId, chantierEnCoursId] } },
        ],
      },
    });
    await t.prisma.savTicket.deleteMany({ where: { clientId } });
    await t.prisma.indisponibilite.deleteMany({ where: { userId: agentId, motif: tag } });
    await t.prisma.chantier.deleteMany({ where: { clientId } });
    await t.prisma.clientEspaceLien.deleteMany({ where: { clientId } });
    await t.prisma.client.delete({ where: { id: clientId } });
    await t.close();
  });

  describe('tickets', () => {
    it('opens a ticket on a finished site only (admin and SAV manager may override)', async () => {
      const refus = await post(agent, '/sav', {
        clientId,
        chantierId: chantierEnCoursId,
        titre: `${tag} trop tôt`,
        description: 'x',
      }).expect(422);
      expect(refus.body.code).toBe('CHANTIER_NON_TERMINE');
      await post(resp, '/sav', {
        clientId,
        chantierId: chantierEnCoursId,
        titre: `${tag} exception`,
        description: 'x',
      }).expect(201);

      const ticket = await nouveauTicket('Fuite');
      expect(ticket.statut).toBe('OUVERT');
      expect(ticket.reference).toBeTruthy();
    });

    it('agent SAV: no reject, reopen or close; a rejection needs a reason', async () => {
      const ticket = await nouveauTicket('Droits agent');
      await post(agent, `/sav/${ticket.id}/rejeter`, { motif: 'Hors garantie' }).expect(403);
      await post(agent, `/sav/${ticket.id}/cloturer`).expect(403);
      await post(resp, `/sav/${ticket.id}/rejeter`, {}).expect(400);
      await post(resp, `/sav/${ticket.id}/rejeter`, { motif: 'Hors garantie' }).expect(200);
      await post(agent, `/sav/${ticket.id}/rouvrir`).expect(403);
      const rouvert = await post(resp, `/sav/${ticket.id}/rouvrir`).expect(200);
      expect(rouvert.body.statut).toBe('EN_COURS');
    });

    it('a reply visible by the client is emailed; an internal note is not', async () => {
      const ticket = await nouveauTicket('Notes');
      const avant = t.mail.sent.filter((m) => m.to === clientEmail).length;
      await post(agent, `/sav/${ticket.id}/notes`, { contenu: 'Note interne' }).expect(201);
      await post(agent, `/sav/${ticket.id}/notes`, {
        contenu: 'Nous passons jeudi',
        visibleClient: true,
      }).expect(201);
      await new Promise((r) => setTimeout(r, 100));
      const mails = t.mail.sent.filter((m) => m.to === clientEmail);
      expect(mails.length).toBe(avant + 1);
      expect(mails.at(-1)?.text).toContain('Nous passons jeudi');
      expect(mails.at(-1)?.text).not.toContain('Note interne');
    });

    it('full life: taken in charge, solved, closed; history kept; survey sent once, answered once', async () => {
      const ticket = await nouveauTicket('Cycle complet');
      await post(agent, `/sav/${ticket.id}/prendre-en-charge`).expect(200);
      await post(agent, `/sav/${ticket.id}/resoudre`, { note: 'Joint changé' }).expect(200);
      await post(resp, `/sav/${ticket.id}/cloturer`).expect(200);

      const fiche = await get(resp, `/sav/${ticket.id}`).expect(200);
      expect(fiche.body.statut).toBe('CLOTURE');
      const etapes = fiche.body.historique.map((h: { statut: string }) => h.statut);
      expect(etapes).toEqual(expect.arrayContaining(['EN_COURS', 'RESOLU', 'CLOTURE']));

      await new Promise((r) => setTimeout(r, 100));
      const lien = /\/sav\/enquete\/([A-Za-z0-9_-]{20,})/.exec(
        t.mail.lastTo(clientEmail)?.text ?? '',
      )?.[1];
      expect(lien).toBeDefined();
      await request(http)
        .get(api(`/public/sav/enquete/${lien}`))
        .expect(200);
      await request(http)
        .post(api(`/public/sav/enquete/${lien}`))
        .send({ note: 6 })
        .expect(400);
      await request(http)
        .post(api(`/public/sav/enquete/${lien}`))
        .send({ note: 5, commentaire: 'Rapide' })
        .expect(200);
      const encore = await request(http)
        .post(api(`/public/sav/enquete/${lien}`))
        .send({ note: 1 });
      expect(encore.status).toBeGreaterThanOrEqual(400);
      await request(http)
        .get(api(`/public/sav/enquete/${lien}x`))
        .expect(404);

      const apres = await get(resp, `/sav/${ticket.id}`).expect(200);
      expect(apres.body.enquete).toMatchObject({ note: 5 });
    });

    it('CSV export, dashboard and indicators answer for the SAV team', async () => {
      const ticket = await nouveauTicket('Export');
      const csv = await get(resp, '/sav/export').expect(200);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect(csv.text).toContain(ticket.reference);
      await get(resp, '/sav/tableau-de-bord').expect(200);
      await get(resp, '/sav-indicateurs').expect(200);
      await get(resp, '/sav-planning/equipe').expect(200);
    });
  });

  describe('interventions', () => {
    let ticketId: number;
    let iid: number;

    it('plans a visit: client emailed, ticket « Planifié », double booking refused', async () => {
      ticketId = (await nouveauTicket('Interventions')).id;
      const avant = t.mail.sent.filter((m) => m.to === clientEmail).length;
      const r = await post(resp, `/sav/${ticketId}/interventions`, {
        technicienId: agentId,
        debut: jour(2, 9),
        fin: jour(2, 11),
        consignes: 'Clé chez la gardienne',
      }).expect(201);
      iid = (r.body.interventions as { id: number }[]).at(-1)!.id;
      expect(r.body.statut).toBe('PLANIFIE');
      await new Promise((r2) => setTimeout(r2, 100));
      expect(t.mail.sent.filter((m) => m.to === clientEmail).length).toBe(avant + 1);

      const conflit = await post(resp, `/sav/${ticketId}/interventions`, {
        technicienId: agentId,
        debut: jour(2, 10),
        fin: jour(2, 12),
      });
      expect(conflit.status).toBe(422);
    });

    it('refuses a visit on a day the technician is absent', async () => {
      await post(resp, '/sav-planning/absences', {
        userId: agentId,
        debut: jour(6, 0),
        fin: jour(6, 23),
        type: 'CONGE',
        motif: tag,
      }).expect(201);
      const r = await post(resp, `/sav/${ticketId}/interventions`, {
        technicienId: agentId,
        debut: jour(6, 9),
        fin: jour(6, 10),
      });
      expect(r.status).toBe(422);
    });

    it('moving a visit needs a reason and is counted', async () => {
      await post(resp, `/sav/interventions/${iid}/replanifier`, {
        debut: jour(3, 9),
        fin: jour(3, 11),
      }).expect(400);
      const r = await post(resp, `/sav/interventions/${iid}/replanifier`, {
        debut: jour(3, 9),
        fin: jour(3, 11),
        motif: 'Client absent',
      }).expect(200);
      const i = (r.body.interventions as { id: number; nbReports: number }[]).find(
        (x) => x.id === iid,
      );
      expect(i?.nbReports).toBe(1);
    });

    it('start, report (work done required), photos by phase, signature (reservations required on refusal)', async () => {
      await post(agent, `/sav/interventions/${iid}/demarrer`).expect(200);
      await post(agent, `/sav/interventions/${iid}/terminer`, { diagnostic: 'Joint usé' }).expect(
        400,
      );
      await post(agent, `/sav/interventions/${iid}/terminer`, {
        travaux: 'Joint changé',
        piecesUtilisees: '1 joint',
      }).expect(200);

      await request(http)
        .post(api(`/sav/interventions/${iid}/photos`))
        .set(auth(agent))
        .field('phase', 'APRES')
        .field('legende', 'Fini')
        .attach('photos', PNG, 'a.png')
        .expect(201);
      await request(http)
        .post(api(`/sav/interventions/${iid}/photos`))
        .set(auth(agent))
        .field('phase', 'PLUS_TARD')
        .attach('photos', PNG, 'a.png')
        .expect(400);
      const trop = request(http)
        .post(api(`/sav/interventions/${iid}/photos`))
        .set(auth(agent))
        .field('phase', 'APRES');
      for (let k = 0; k < 13; k++) trop.attach('photos', PNG, `p${k}.png`);
      expect((await trop).status).toBeGreaterThanOrEqual(400);

      const signature = `data:image/png;base64,${PNG.toString('base64')}`;
      const sansReserves = await post(agent, `/sav/interventions/${iid}/signer`, {
        signataireNom: 'M. Client',
        signatureBase64: signature,
        accepte: false,
      });
      expect(sansReserves.status).toBe(422);
      const r = await post(agent, `/sav/interventions/${iid}/signer`, {
        signataireNom: 'M. Client',
        signatureBase64: signature,
        accepte: false,
        reserves: 'Trace au mur',
      }).expect(200);
      const i = (
        r.body.interventions as { id: number; statut: string; clientAccepte: boolean }[]
      ).find((x) => x.id === iid);
      expect(i).toMatchObject({ statut: 'REALISEE', clientAccepte: false });
    });

    it('cancelling a visit needs a reason', async () => {
      const r = await post(resp, `/sav/${ticketId}/interventions`, {
        technicienId: agentId,
        debut: jour(4, 14),
        fin: jour(4, 15),
      }).expect(201);
      const autre = (r.body.interventions as { id: number }[]).at(-1)!.id;
      await post(resp, `/sav/interventions/${autre}/annuler`, {}).expect(400);
      const a = await post(resp, `/sav/interventions/${autre}/annuler`, {
        motif: 'Doublon',
      }).expect(200);
      expect(
        (a.body.interventions as { id: number; statut: string }[]).find((x) => x.id === autre)
          ?.statut,
      ).toBe('ANNULEE');
    });
  });

  describe('missions of a subcontractor', () => {
    let ticketId: number;
    let missionId: number;

    it('only the SAV management gives a mission; the subcontractor sees it to answer', async () => {
      ticketId = (await nouveauTicket('Mission')).id;
      await post(agent, `/sav/${ticketId}/missions`, { sousTraitantId: stCompanyId }).expect(403);
      // Given = sent at once to the subcontractor (portal + email)
      const mission = await post(resp, `/sav/${ticketId}/missions`, {
        sousTraitantId: stCompanyId,
        instructions: 'Voir le siphon',
      }).expect(201);
      missionId = mission.body.id;
      expect(mission.body.statut).toBe('TRANSMISE');

      const aTraiter = await get(st, '/sav-missions/a-traiter').expect(200);
      expect(aTraiter.body.map((m: { id: number }) => m.id)).toContain(missionId);
      await get(st, `/sav-missions/${missionId}`).expect(200);
    });

    it('subcontractor: question, accept, a slot in the future only', async () => {
      await post(st, `/sav-missions/${missionId}/infos`, { message: 'Code d’accès ?' }).expect(200);
      expect(
        (
          await post(st, `/sav-missions/${missionId}/proposer-rdv`, {
            technicienNom: 'Karim',
            debut: jour(5, 9),
            fin: jour(5, 10),
          })
        ).status,
      ).toBe(422);
      expect((await post(st, `/sav-missions/${missionId}/accepter`).expect(200)).body.statut).toBe(
        'ACCEPTEE',
      );
      expect(
        (
          await post(st, `/sav-missions/${missionId}/proposer-rdv`, {
            technicienNom: 'Karim',
            debut: jour(-1, 9),
            fin: jour(-1, 10),
          })
        ).status,
      ).toBe(422);
      const rdv = await post(st, `/sav-missions/${missionId}/proposer-rdv`, {
        technicienNom: 'Karim',
        technicienTelephone: '0600000000',
        debut: jour(5, 9),
        fin: jour(5, 10),
      }).expect(200);
      expect(rdv.body.statut).toBe('RDV_PROPOSE');
    });

    it('slot validated → a visit is planned; the subcontractor reports → « Compte rendu » ; a re-do needs a reason', async () => {
      expect(
        (await post(resp, `/sav-missions/${missionId}/valider-rdv`).expect(200)).body.statut,
      ).toBe('PLANIFIEE');
      const fiche = await get(st, `/sav/${ticketId}`).expect(200);
      const visite = (fiche.body.interventions as { id: number; statut: string }[]).find(
        (i) => i.statut === 'PLANIFIEE',
      );
      expect(visite).toBeDefined();

      await post(st, `/sav/interventions/${visite!.id}/demarrer`).expect(200);
      await post(st, `/sav/interventions/${visite!.id}/terminer`, {
        travaux: 'Siphon remplacé',
      }).expect(200);
      expect((await get(resp, `/sav-missions/${missionId}`).expect(200)).body.statut).toBe(
        'CR_SOUMIS',
      );

      await post(resp, `/sav-missions/${missionId}/reprise`, {}).expect(400);
      expect(
        (
          await post(resp, `/sav-missions/${missionId}/reprise`, {
            motif: 'Fuite persistante',
          }).expect(200)
        ).body.statut,
      ).toBe('REPRISE_DEMANDEE');
    });

    it('subcontractor: refusing needs a reason; he never reaches a ticket that is not his', async () => {
      const autreTicket = (await nouveauTicket('Mission refusée')).id;
      const autre = (
        await post(resp, `/sav/${autreTicket}/missions`, { sousTraitantId: stCompanyId }).expect(
          201,
        )
      ).body.id;
      await post(st, `/sav-missions/${autre}/refuser`, {}).expect(400);
      expect(
        (await post(st, `/sav-missions/${autre}/refuser`, { motif: 'Pas disponible' }).expect(200))
          .body.statut,
      ).toBe('REFUSEE');

      const sansMission = (await nouveauTicket('Pas pour le ST')).id;
      const r = await get(st, `/sav/${sansMission}`);
      expect([403, 404]).toContain(r.status);
    });
  });

  describe('preventive maintenance', () => {
    let equipementId: number;
    let ordreId: number;

    it('equipment + plan → the daily task creates the order to validate', async () => {
      equipementId = (
        await post(resp, '/maintenance/equipements', {
          chantierId,
          logementId,
          categorie: 'Chaudière',
          marque: 'Viessmann',
        }).expect(201)
      ).body.id;
      await post(agent, `/maintenance/equipements/${equipementId}/plans`, {
        libelle: 'Entretien annuel',
        periodiciteMois: 12,
        prochaineEcheance: jour(5, 12),
      }).expect(403);
      await post(resp, `/maintenance/equipements/${equipementId}/plans`, {
        libelle: 'Entretien annuel',
        periodiciteMois: 12,
        prochaineEcheance: jour(5, 12),
        checklist: ['Pression', 'Filtre'],
      }).expect(201);

      await request(http).get(api('/taches-planifiees/quotidiennes')).expect(401);
      const cron = await request(http)
        .get(api('/taches-planifiees/quotidiennes'))
        .set(auth(CRON_SECRET))
        .expect(200);
      expect(cron.body.ok).toBe(true);

      const ordres = await get(resp, `/maintenance/ordres?equipementId=${equipementId}`).expect(
        200,
      );
      expect(ordres.body).toHaveLength(1);
      ordreId = ordres.body[0].id;
      expect(ordres.body[0].statut).toBe('A_VALIDER');
    });

    it('validate and plan (management), start and close (field): checklist comments and report required', async () => {
      await post(agent, `/maintenance/ordres/${ordreId}/valider`).expect(403);
      expect(
        (await post(resp, `/maintenance/ordres/${ordreId}/valider`).expect(201)).body.statut,
      ).toBe('A_PLANIFIER');
      expect(
        (
          await post(resp, `/maintenance/ordres/${ordreId}/planifier`, {
            debut: jour(5, 8),
            fin: jour(5, 9),
            technicienId: agentId,
          }).expect(201)
        ).body.statut,
      ).toBe('PLANIFIE');
      await post(agent, `/maintenance/ordres/${ordreId}/demarrer`).expect(201);

      const checklist = [
        { libelle: 'Pression', fait: true },
        { libelle: 'Filtre', fait: false },
      ];
      expect(
        (
          await post(agent, `/maintenance/ordres/${ordreId}/cloturer`, {
            checklist,
            rapport: 'RAS',
          })
        ).status,
      ).toBe(422);
      expect(
        (
          await post(agent, `/maintenance/ordres/${ordreId}/cloturer`, {
            checklist: [checklist[0], { ...checklist[1], commentaire: 'Pièce à commander' }],
            rapport: '',
          })
        ).status,
      ).toBeGreaterThanOrEqual(400);
      const fin = await post(agent, `/maintenance/ordres/${ordreId}/cloturer`, {
        checklist: [checklist[0], { ...checklist[1], commentaire: 'Pièce à commander' }],
        rapport: 'Entretien fait, filtre à changer',
        releves: '1,5 bar',
      }).expect(201);
      expect(fin.body.statut).toBe('REALISE');

      const plan = await t.prisma.planMaintenance.findFirstOrThrow({ where: { equipementId } });
      expect(plan.prochaineEcheance.getTime()).toBeGreaterThan(Date.now() + 300 * 86_400_000);
    });

    it('an anomaly opens a corrective SAV ticket; the subcontractor does not see orders that are not his', async () => {
      await post(agent, `/maintenance/ordres/${ordreId}/correctif`, {
        titre: 'ab',
        description: 'Fuite',
      }).expect(400);
      const ticket = await post(agent, `/maintenance/ordres/${ordreId}/correctif`, {
        titre: 'Fuite circulateur',
        description: 'Goutte à goutte',
        priorite: 'HAUTE',
      }).expect(201);
      const ordre = await get(resp, `/maintenance/ordres/${ordreId}`).expect(200);
      expect(ordre.body.ticketsCorrectifs.map((x: { id: number }) => x.id)).toContain(
        ticket.body.id,
      );

      const siens = await get(st, `/maintenance/ordres?equipementId=${equipementId}`).expect(200);
      expect(siens.body).toHaveLength(0);
      const r = await get(st, `/maintenance/ordres/${ordreId}`);
      expect([403, 404]).toContain(r.status);
    });
  });

  describe('guarantees and reservations', () => {
    it('legal guarantees are generated from the reception; a reservation is lifted with a comment', async () => {
      await post(agent, `/chantiers/${chantierId}/garanties/legales`).expect(201);
      const garanties = await get(resp, `/garanties?chantierId=${chantierId}`).expect(200);
      const types = (garanties.body.data ?? garanties.body).map((g: { type: string }) => g.type);
      expect(types).toEqual(
        expect.arrayContaining(['PARFAIT_ACHEVEMENT', 'BIENNALE', 'DECENNALE']),
      );

      const reserve = (
        await post(agent, '/reserves', {
          chantierId,
          description: 'Plinthe décollée',
          localisation: 'Séjour',
        }).expect(201)
      ).body;
      await post(agent, `/reserves/${reserve.id}/lever`, {}).expect(400);
      // A reservation is lifted on proof: a photo first
      expect(
        (await post(agent, `/reserves/${reserve.id}/lever`, { commentaire: 'Plinthe recollée' }))
          .status,
      ).toBe(422);
      await request(http)
        .post(api(`/reserves/${reserve.id}/preuves`))
        .set(auth(agent))
        .attach('photos', PNG, 'preuve.png')
        .expect(201);
      expect(
        (
          await post(agent, `/reserves/${reserve.id}/lever`, {
            commentaire: 'Plinthe recollée',
          }).expect(200)
        ).body.statut,
      ).toBe('LEVEE');
    });

    it('only admin and the SAV manager decide if the guarantee covers a ticket; a reason is required', async () => {
      const ticket = await nouveauTicket('Garantie');
      await post(agent, `/sav/${ticket.id}/garantie`, {
        decision: 'COUVERT',
        motif: 'Biennale',
      }).expect(403);
      await post(resp, `/sav/${ticket.id}/garantie`, { decision: 'COUVERT' }).expect(400);
      expect(
        (await post(resp, `/sav/${ticket.id}/garantie`, { decision: 'COUVERT', motif: 'Biennale' }))
          .status,
      ).toBe(422);
      const garanties = await get(resp, `/garanties?chantierId=${chantierId}`).expect(200);
      const biennale = (garanties.body.data ?? garanties.body).find(
        (g: { type: string }) => g.type === 'BIENNALE',
      );
      await post(resp, `/sav/${ticket.id}/garantie`, {
        decision: 'COUVERT',
        garantieId: biennale.id,
        motif: 'Équipement sous biennale',
      }).expect(200);
      await get(resp, `/sav/${ticket.id}/garantie`).expect(200);
    });
  });

  describe('client space and access', () => {
    it('the client opens a request with a photo, on a finished site only', async () => {
      const lien = await post(admin, `/clients/${clientId}/espace/lien`).expect(201);
      const token = String(lien.body.url).split('/').pop()!;
      const espace = (p: string) => api(`/public/espace-client/${token}${p}`);

      const refus = await request(http)
        .post(espace('/sav'))
        .field('titre', 'Fissure')
        .field('description', 'Au plafond')
        .field('chantierId', String(chantierEnCoursId));
      expect(refus.status).toBe(422);
      const ok = await request(http)
        .post(espace('/sav'))
        .field('titre', `${tag} Fissure`)
        .field('description', 'Au plafond')
        .field('chantierId', String(chantierId))
        .attach('photos', PNG, 'fissure.png')
        .expect(201);
      expect(ok.body.reference ?? ok.body.ticket?.reference).toBeTruthy();
      const faux = await request(http)
        .post(api('/public/espace-client/faux-jeton/sav'))
        .send({ titre: 'x', description: 'y', chantierId });
      expect([404, 410]).toContain(faux.status);
    });

    it('who may see the SAV: chef of the site yes, supplier never', async () => {
      const ticket = await nouveauTicket('Accès');
      await get(chef, `/sav/${ticket.id}`).expect(200);
      await get(fournisseur, '/sav').expect(403);
      await get(fournisseur, `/sav/${ticket.id}`).expect(403);
      await request(http)
        .get(api(`/sav/${ticket.id}`))
        .expect(401);
    });
  });
});
