#!/usr/bin/env node
/**
 * BÂTIFLOW — vérification de toutes les fonctions du backend utilisées par l'application mobile.
 * Joue les parcours avec les comptes de démonstration et affiche ✔ / ✘ / ! dans le terminal.
 *
 *   node scripts/verif-mobile.mjs --test                      (serveur sur http://localhost:3000)
 *   node scripts/verif-mobile.mjs --test --api=http://192.168.1.12:3000/api/v1
 *
 * ⚠ À lancer SEULEMENT quand le serveur tourne sur la base de TEST (seed de démonstration) :
 * le script crée des clients, devis, chantiers… marqués « verif-… » et ne les supprime pas.
 * Node 18 ou plus (fetch intégré), aucun paquet à installer.
 */

const args = process.argv.slice(2);
if (!args.includes('--test')) {
  console.log(
    '\nCe script crée des données. Lancez-le seulement sur un serveur branché sur la base de TEST :\n' +
      '  node scripts/verif-mobile.mjs --test\n',
  );
  process.exit(1);
}
const API = (
  args.find((a) => a.startsWith('--api='))?.slice(6) ?? 'http://localhost:3000/api/v1'
).replace(/\/$/, '');

// Comptes de démonstration du seed (mots de passe publics de test, jamais en production)
const COMPTES = {
  admin: ['admin@batiment-pro.fr', 'Admin@2026!'],
  technico: ['technico@batiment-pro.fr', 'Technico@2026!'],
  assistante: ['assistante@batiment-pro.fr', 'Assistante@2026!'],
  chef: ['chef@batiment-pro.fr', 'Chef@2026!'],
  installateur: ['soustraitant@batiment-pro.fr', 'Soustraitant@2026!'],
};

const TAG = `verif-${Date.now()}`;
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(64).fill(1)]);
const C = {
  vert: '\x1b[32m',
  rouge: '\x1b[31m',
  jaune: '\x1b[33m',
  gris: '\x1b[90m',
  gras: '\x1b[1m',
  fin: '\x1b[0m',
};
const stats = { ok: 0, ko: 0, attention: 0 };
const T = {}; // jetons
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const telAuHasard = () => `07${String(Date.now()).slice(-8)}`;

// ── outils ──────────────────────────────────────────────────────────────────

async function api(qui, method, path, body, opts = {}) {
  const headers = { ...(opts.headers ?? {}) };
  if (qui && T[qui]) headers.Authorization = `Bearer ${T[qui]}`;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const t0 = Date.now();
  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: payload });
  } catch (e) {
    return {
      status: 0,
      body: { message: `Serveur injoignable : ${e.message}` },
      ms: Date.now() - t0,
    };
  }
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json')
    ? await res.json().catch(() => null)
    : Buffer.from(await res.arrayBuffer());
  return { status: res.status, body: data, headers: res.headers, ms: Date.now() - t0 };
}

function ok(libelle, condition, detail = '') {
  if (condition) {
    stats.ok++;
    console.log(`  ${C.vert}✔${C.fin} ${libelle}${detail ? ` ${C.gris}${detail}${C.fin}` : ''}`);
  } else {
    stats.ko++;
    console.log(`  ${C.rouge}✘ ${libelle}${C.fin}${detail ? ` ${C.rouge}${detail}${C.fin}` : ''}`);
  }
  return condition;
}
function attention(libelle, detail = '') {
  stats.attention++;
  console.log(`  ${C.jaune}! ${libelle}${C.fin}${detail ? ` ${C.gris}${detail}${C.fin}` : ''}`);
}
/** Vérifie le code HTTP attendu et affiche l'erreur du serveur sinon. */
function attendu(libelle, r, statut) {
  const statuts = Array.isArray(statut) ? statut : [statut];
  const detail = statuts.includes(r.status)
    ? `(${r.status}, ${r.ms} ms)`
    : `→ reçu ${r.status} au lieu de ${statuts.join('/')} : ${r.body?.code ?? ''} ${r.body?.message ?? ''}`;
  return ok(libelle, statuts.includes(r.status), detail);
}
function titre(t) {
  console.log(`\n${C.gras}${t}${C.fin}`);
}
const sansPrix = (body) =>
  !/"(prixUnitaire|prixUnitaireVente|totalHT|totalTTC|montantHT|montantTVA|montantTTC|prixAchatFixe|coutTotal|margePourcent)":/.test(
    JSON.stringify(body),
  );
const formulaire = (champs = {}, fichiers = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(champs))
    if (v !== undefined && v !== null) f.append(k, String(v));
  for (const [k, liste] of Object.entries(fichiers))
    for (const [i, octets] of liste.entries())
      f.append(k, new Blob([octets], { type: 'image/jpeg' }), `${k}-${i}.jpg`);
  return f;
};

// ── parcours ────────────────────────────────────────────────────────────────

async function partie1() {
  titre('PARTIE 1 — connexion, session, profil, notifications, hors ligne');
  for (const [role, [email, password]] of Object.entries(COMPTES)) {
    const mobile = role === 'installateur';
    const r = await api(
      null,
      'POST',
      '/auth/login',
      { email, password },
      mobile ? { headers: { 'x-client': 'mobile', 'x-appareil': `verif-${role}` } } : {},
    );
    if (
      attendu(`connexion ${role}${mobile ? ' (mobile)' : ''}`, r, [200, 201]) &&
      r.body?.accessToken
    ) {
      T[role] = r.body.accessToken;
      if (mobile) T.refresh = r.body.refreshToken;
    } else if (r.body?.passwordChangeToken) {
      attention(`${role} doit d'abord changer son mot de passe (premier login)`);
    }
  }
  if (!T.admin)
    throw new Error(
      'Connexion admin impossible : le serveur tourne-t-il ? les comptes du seed existent-ils ?',
    );

  const me = await api('admin', 'GET', '/auth/me');
  attendu('profil (/auth/me)', me, 200);
  ok(
    'mode d’installation dans le profil',
    !!me.body?.company?.modeInstallation,
    `→ ${me.body?.company?.modeInstallation}`,
  );

  if (T.refresh) {
    const r = await api(null, 'POST', '/auth/refresh', { refreshToken: T.refresh });
    if (attendu('rester connecté (refresh mobile)', r, [200, 201]) && r.body?.accessToken)
      T.installateur = r.body.accessToken;
  } else attention('pas de refreshToken reçu au login mobile');

  const jeton = `ExponentPushToken[${TAG}]`;
  attendu(
    'enregistrer le téléphone pour les notifications',
    await api('chef', 'POST', '/mobile/appareils', { jeton, plateforme: 'android' }),
    [200, 201],
  );
  attendu('compteur de notifications', await api('chef', 'GET', '/notifications/compteur'), 200);
  attendu('liste des notifications', await api('chef', 'GET', '/notifications'), 200);
  attendu(
    'ne plus recevoir les notifications',
    await api('chef', 'DELETE', `/mobile/appareils/${encodeURIComponent(jeton)}`),
    [200, 204],
  );
  const qr = await api(
    'technico',
    'GET',
    `/devis/verifier-qr?contenu=${encodeURIComponent('BATIFLOW:DEV:999999999:1:ABCDEF')}`,
  );
  ok(
    'QR code inconnu refusé proprement',
    qr.status === 200 && qr.body?.valide === false,
    `→ ${qr.body?.motif}`,
  );
}

const ctx = {};

async function preparer() {
  titre('PRÉPARATION — client, chantier du chef, catalogue');
  const chef = await api('chef', 'GET', '/auth/me');
  ctx.chefId = chef.body?.id;
  ctx.tel = telAuHasard();
  const c = await api('technico', 'POST', '/clients', {
    nom: `${TAG} Durand`,
    prenom: 'Léa',
    telephone: ctx.tel,
    email: `${TAG}@client.test`,
    adresseClient: '12 rue des Lilas, 69003 Lyon',
  });
  attendu('client de test créé', c, 201);
  ctx.clientId = c.body?.id;
  const ch = await api('admin', 'POST', '/chantiers', {
    clientId: ctx.clientId,
    adresse: '12 rue des Lilas, Lyon',
    chefChantierId: ctx.chefId,
    dateDebut: new Date().toISOString().slice(0, 10),
    dateFin: new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10),
  });
  attendu('chantier du chef créé (date sans heure acceptée)', ch, 201);
  ctx.chantierId = ch.body?.id;

  const p = await api('technico', 'GET', `/catalogue/prestations?actif=true&limit=50`);
  const presta = p.body?.data?.find((x) => /chape/i.test(x.nom)) ?? p.body?.data?.[0];
  ctx.prestationId = presta?.id;
  ok('une prestation du catalogue', !!ctx.prestationId, `→ ${presta?.nom ?? 'aucune'}`);
  const m = await api('admin', 'GET', '/catalogue/materiaux?actif=true&limit=50');
  const mat = m.body?.data?.find((x) => x.fournisseur) ?? null;
  ctx.materiauId = mat?.id;
  ctx.fournisseurId = mat?.fournisseur?.id;
  ok('un matériau avec fournisseur', !!ctx.materiauId, `→ ${mat?.nom ?? 'aucun'}`);
}

async function nouveauDevisAvecLigne() {
  const d = await api('technico', 'POST', '/devis', { clientId: ctx.clientId });
  if (d.status !== 201) return null;
  const opts =
    (await api('technico', 'GET', `/catalogue/prestations/${ctx.prestationId}`)).body?.options ??
    [];
  const choixIds = opts
    .filter((o) => o.obligatoire)
    .map((o) => o.choix?.find((c) => c.actif)?.id)
    .filter(Boolean);
  const l = await api('technico', 'POST', `/devis/${d.body.id}/lignes`, {
    prestationId: ctx.prestationId,
    choixIds,
    quantite: 10,
  });
  return l.status === 201 ? d.body.id : null;
}

async function partie2() {
  titre('PARTIE 2 — commercial : clients, demandes, devis, signature, visites');
  const s = await api('technico', 'GET', '/clients?search=lyon&limit=100');
  ok(
    'recherche de clients par ville',
    s.body?.data?.some((c) => c.id === ctx.clientId),
    `(${s.status})`,
  );
  const d = await api(
    'technico',
    'GET',
    `/clients/doublons?telephone=${encodeURIComponent(`+33 ${ctx.tel.slice(1)}`)}`,
  );
  ok(
    'doublon trouvé avec un autre format de téléphone',
    d.status === 200 && JSON.stringify(d.body).includes(String(ctx.clientId)),
    `(${d.status})`,
  );
  const c2 = await api('technico', 'POST', '/clients?verifierDoublons=true', {
    nom: `${TAG} Copie`,
    telephone: ctx.tel,
  });
  ok(
    'création avec vérification → 409 CLIENT_EXISTANT',
    c2.status === 409 && c2.body?.code === 'CLIENT_EXISTANT',
    `(${c2.status})`,
  );

  attendu(
    'demandes « prospects terrain »',
    await api('technico', 'GET', '/demandes-devis?source=TERRAIN'),
    200,
  );
  attendu('accueil du commercial', await api('technico', 'GET', '/dashboard/commercial'), 200);

  const devisA = await nouveauDevisAvecLigne();
  ok('devis + ligne du catalogue', !!devisA);
  if (devisA) {
    const ia = await api('technico', 'POST', `/devis/${devisA}/ia/proposer`, {
      description: 'Chape fibrée de 20 m2 dans le salon',
    });
    if (ia.status === 200 || ia.status === 201)
      ok('Devis IA : proposition (texte)', true, `(${ia.ms} ms)`);
    else if (/IA_/.test(ia.body?.code ?? ''))
      attention(
        'Devis IA non configuré sur ce serveur (clé vide) — normal en local',
        ia.body?.code,
      );
    else ok('Devis IA : proposition (texte)', false, `${ia.status} ${ia.body?.message}`);
    attendu('PDF du devis', await api('technico', 'GET', `/devis/${devisA}/pdf`), 200);
    attendu(
      'remis au client (sans email)',
      await api('technico', 'POST', `/devis/${devisA}/remettre`),
      200,
    );
    const wa = await api('technico', 'POST', `/devis/${devisA}/lien-whatsapp`);
    ok(
      'lien WhatsApp',
      [200, 201].includes(wa.status) && /wa\.me/.test(wa.body?.lienWhatsapp ?? ''),
      `(${wa.status})`,
    );
    attendu(
      'refus sans motif → 400',
      await api('technico', 'POST', `/devis/${devisA}/refuser`, {}),
      400,
    );
    attendu(
      'le client a refusé (motif)',
      await api('technico', 'POST', `/devis/${devisA}/refuser`, { motif: 'Budget' }),
      200,
    );
  }

  const devisB = await nouveauDevisAvecLigne();
  if (devisB) {
    await api('technico', 'POST', `/devis/${devisB}/remettre`);
    const avant = await api('technico', 'GET', '/auth/me/signature');
    ctx.signatureAvant = avant.body?.signatureBase64 ?? null;
    await api('technico', 'PUT', '/auth/me/signature', { signatureBase64: PNG });
    const sg = await api('technico', 'POST', `/devis/${devisB}/signer-sur-place`, {
      signatureClientBase64: PNG,
      nomSignataire: 'Léa Durand',
      latitude: 45.75,
      longitude: 4.85,
    });
    ok(
      'signature sur place → chantier + acompte créés',
      sg.status === 200 && sg.body?.statut === 'SIGNE' && !!sg.body?.chantier,
      `(${sg.status} ${sg.body?.code ?? ''})`,
    );
    if (ctx.signatureAvant)
      await api('technico', 'PUT', '/auth/me/signature', { signatureBase64: ctx.signatureAvant });
    else await api('technico', 'DELETE', '/auth/me/signature');
  }

  const demain = new Date(Date.now() + 864e5);
  const v = await api('technico', 'POST', '/visites', {
    clientId: ctx.clientId,
    dateHeure: demain.toISOString(),
    objet: 'Métré',
  });
  attendu('visite programmée', v, 201);
  ok('adresse du client reprise sur la visite', !!v.body?.adresse, `→ ${v.body?.adresse}`);
  if (v.body?.id)
    attendu(
      'visite faite (compte rendu)',
      await api('technico', 'POST', `/visites/${v.body.id}/faite`, { compteRendu: 'OK' }),
      200,
    );

  attendu(
    'catalogue : catégories',
    await api('technico', 'GET', '/catalogue/categories?actif=true'),
    200,
  );
  const cat = await api('chef', 'GET', `/catalogue/prestations?limit=5`);
  ok(
    'catalogue du chef sans aucun prix',
    cat.status === 200 && sansPrix(cat.body),
    `(${cat.status})`,
  );
}

async function partie3() {
  titre('PARTIE 3 — chef de chantier : chantiers, tâches, photos, prospects, livraisons, dépenses');
  attendu('accueil du chef', await api('chef', 'GET', '/dashboard/chef'), 200);
  const jour = new Date().toISOString().slice(0, 10);
  const l = await api('chef', 'GET', `/chantiers?du=${jour}&au=${jour}`);
  ok(
    'chantiers filtrés par période',
    l.status === 200 && l.body?.data?.some((c) => c.id === ctx.chantierId),
    `(${l.status})`,
  );
  ok('liste des chantiers sans prix', sansPrix(l.body));

  const cle = `${TAG}-tache`;
  const t1 = await api(
    'chef',
    'POST',
    `/chantiers/${ctx.chantierId}/taches`,
    { libelle: 'Carrelage (hors ligne)' },
    { headers: { 'Idempotency-Key': cle } },
  );
  const t2 = await api(
    'chef',
    'POST',
    `/chantiers/${ctx.chantierId}/taches`,
    { libelle: 'Carrelage (hors ligne)' },
    { headers: { 'Idempotency-Key': cle } },
  );
  ok(
    'hors ligne : même action envoyée 2 fois → faite une fois',
    t1.status === 201 &&
      t2.body?.id === t1.body?.id &&
      t2.headers?.get('idempotent-replayed') === 'true',
    `(id ${t1.body?.id})`,
  );
  ctx.tacheId = t1.body?.id;
  attendu(
    'commentaire sur une tâche',
    await api('chef', 'POST', `/chantiers/${ctx.chantierId}/taches/${ctx.tacheId}/commentaires`, {
      texte: 'Livraison prévue demain',
    }),
    201,
  );

  const ph = await api(
    'chef',
    'POST',
    `/chantiers/${ctx.chantierId}/photos`,
    formulaire({ tacheId: ctx.tacheId, moment: 'AVANT' }, { photos: [JPEG] }),
  );
  attendu('photo avant / après du chef', ph, 201);
  const photoId = Array.isArray(ph.body) ? ph.body[0]?.id : ph.body?.id;
  if (photoId)
    attendu(
      'supprimer sa photo juste après',
      await api('chef', 'DELETE', `/chantiers/${ctx.chantierId}/photos/${photoId}`),
      204,
    );
  const rp = await api(
    'chef',
    'POST',
    `/chantiers/${ctx.chantierId}/rapports`,
    formulaire({ contenu: 'Pose de la chape terminée', tacheId: ctx.tacheId }, { photos: [JPEG] }),
  );
  attendu('compte rendu du chef', rp, 201);

  const p1 = await api('chef', 'POST', '/prospects-terrain', {
    client: { nom: `${TAG} Voisin`, telephone: ctx.tel },
    description: 'Veut refaire sa terrasse',
  });
  ok(
    'prospect terrain : client existant → 409',
    p1.status === 409,
    `(${p1.status} ${p1.body?.code ?? ''})`,
  );
  const p2 = await api('chef', 'POST', '/prospects-terrain', {
    client: { nom: `${TAG} Voisin`, telephone: telAuHasard() },
    description: 'Veut refaire sa terrasse',
  });
  attendu('prospect terrain envoyé aux commerciaux', p2, 201);
  attendu('mes prospects envoyés', await api('chef', 'GET', '/prospects-terrain'), 200);

  const bc = await api('chef', 'POST', '/devis/brouillon-chef', { clientId: ctx.clientId });
  attendu('brouillon de devis du chef', bc, 201);
  ok('brouillon du chef sans prix', sansPrix(bc.body));

  if (ctx.materiauId) {
    const cmd = await api('admin', 'POST', '/commandes-fournisseur', {
      fournisseurId: ctx.fournisseurId,
      chantierId: ctx.chantierId,
      lignes: [{ materiauId: ctx.materiauId, quantite: 5 }],
      notes: TAG,
    });
    attendu('commande fournisseur du chantier', cmd, 201);
    ctx.commande = cmd.body;
    const env = await api('admin', 'POST', `/commandes-fournisseur/${cmd.body?.id}/envoyer`);
    if (![200, 201].includes(env.status))
      attention(
        'commande pas envoyée par email (normal sans serveur mail)',
        `${env.status} ${env.body?.code ?? ''}`,
      );
    else {
      const lig = cmd.body.lignes[0].id;
      const rc = await api('chef', 'POST', `/commandes-fournisseur/${cmd.body.id}/receptions`, {
        lignes: [{ ligneId: lig, quantite: 4 }],
        ecarts: [
          { type: 'MANQUANT', ligneId: lig, libelle: 'Il manque 1 unité', quantite: 1 },
          { type: 'INCONNU', libelle: 'Carton sans étiquette' },
        ],
      });
      ok(
        'livraison avec écarts notée',
        rc.status === 201 && !!rc.body?.receptionId,
        `(${rc.status} ${rc.body?.code ?? ''})`,
      );
      ok('livraison sans prix pour le chef', sansPrix(rc.body));
      ctx.receptionId = rc.body?.receptionId;
      if (ctx.receptionId)
        attendu(
          'photo du bon de livraison',
          await api(
            'chef',
            'POST',
            `/receptions/${ctx.receptionId}/fichiers`,
            formulaire({ latitude: 45.75, longitude: 4.85 }, { fichier: [JPEG] }),
          ),
          201,
        );
    }
  }

  const dep = await api(
    'chef',
    'POST',
    '/depenses',
    formulaire(
      {
        fournisseurNom: `${TAG} Point P`,
        numeroFacture: 'FA 12/B',
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 120,
        chantierId: ctx.chantierId,
        champsDouteux: 'montantTVA',
      },
      { fichier: [JPEG] },
    ),
  );
  attendu('facture fournisseur envoyée (dépense)', dep, 201);
  ok('le chef ne relit pas les montants', sansPrix(dep.body));
  ctx.depenseId = dep.body?.id;
  const dbl = await api(
    'chef',
    'POST',
    '/depenses',
    formulaire(
      {
        fournisseurNom: `${TAG} Point P`,
        numeroFacture: 'fa-12-b',
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 120,
      },
      { fichier: [JPEG] },
    ),
  );
  ok(
    'même facture écrite autrement → 409',
    dbl.status === 409 && dbl.body?.code === 'DEPENSE_EXISTANTE',
    `(${dbl.status})`,
  );
  const inc = await api(
    'chef',
    'POST',
    '/depenses',
    formulaire(
      {
        fournisseurNom: `${TAG} Point P`,
        numeroFacture: 'FA-99',
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 130,
      },
      { fichier: [JPEG] },
    ),
  );
  ok(
    'HT + TVA ≠ TTC → 422',
    inc.status === 422 && inc.body?.code === 'MONTANTS_INCOHERENTS',
    `(${inc.status})`,
  );

  const sav = await api('admin', 'POST', '/sav', {
    clientId: ctx.clientId,
    chantierId: ctx.chantierId,
    titre: `${TAG} Fissure`,
    description: 'Fissure au sol',
    categorie: 'DEFAUT_TRAVAUX',
  });
  attendu('ticket SAV (admin, chantier en cours)', sav, 201);
}

async function partie4() {
  titre('PARTIE 4 — administrateur : tableau de bord, validations, comptes');
  attendu('tableau de bord admin', await api('admin', 'GET', '/dashboard'), 200);
  const cpt = await api('admin', 'GET', '/validations/compteurs');
  ok('compteurs des validations', cpt.status === 200, `→ ${JSON.stringify(cpt.body)}`);
  const asst = await api('assistante', 'GET', '/validations/compteurs');
  ok(
    'l’assistante ne voit pas les signatures papier',
    asst.status === 200 && asst.body?.signaturesPapier === null,
  );
  attendu(
    'le chef n’a pas accès aux validations → 403',
    await api('chef', 'GET', '/validations/compteurs'),
    403,
  );
  attendu(
    'signatures papier à vérifier',
    await api('admin', 'GET', '/devis?statuts=SIGNE_PAPIER'),
    200,
  );
  if (ctx.receptionId) {
    attendu(
      'le commercial ne valide pas une livraison → 403',
      await api('technico', 'POST', `/receptions/${ctx.receptionId}/valider`),
      403,
    );
    attendu(
      'livraison avec écarts acceptée',
      await api('admin', 'POST', `/receptions/${ctx.receptionId}/valider`),
      200,
    );
  }
  if (ctx.depenseId) {
    const d = await api('assistante', 'GET', `/depenses/${ctx.depenseId}`);
    ok('le bureau voit les montants', d.body?.montantTTC === 120, `→ ${d.body?.montantTTC}`);
    attendu(
      'dépense refusée avec un motif',
      await api('admin', 'POST', `/depenses/${ctx.depenseId}/refuser`, { motif: 'Déjà payée' }),
      200,
    );
  }
  attendu('liste des comptes', await api('admin', 'GET', '/users'), 200);
  attendu('SAV : liste', await api('admin', 'GET', '/sav'), 200);
}

async function installateur() {
  titre('PARTIE 4 — installateur délégué (bureau + missions)');
  if (!T.installateur)
    return attention('compte sous-traitant non connecté : parcours installateur sauté');
  const me = await api('installateur', 'GET', '/auth/me');
  const sts = await api('admin', 'GET', '/sous-traitants?limit=100');
  const st = sts.body?.data?.find(
    (s) => s.userId === me.body?.id || s.utilisateur?.id === me.body?.id,
  );
  if (!ok('fiche sous-traitant du compte de test', !!st)) return;
  const etaitInstallateur = !!st.installateur;
  await api('admin', 'PATCH', `/sous-traitants/${st.id}`, { installateur: true });

  try {
    const ch = await api('admin', 'POST', '/chantiers', {
      clientId: ctx.clientId,
      adresse: '8 avenue des Pins, Lyon',
    });
    await api('admin', 'PATCH', `/chantiers/${ch.body?.id}`, { modeInstallation: 'LES_DEUX' });
    const inst = await api('admin', 'POST', '/installations', { chantierId: ch.body?.id });
    attendu('« Déléguer la pose » (mode Les deux)', inst, 201);
    const id = inst.body?.id;
    if (!id) return;
    attendu(
      'le commercial n’a pas accès aux installations → 403',
      await api('technico', 'GET', '/installations'),
      403,
    );
    const liste = await api('admin', 'GET', '/installations/installateurs');
    ok(
      'installateurs à proposer (note, missions en cours)',
      liste.status === 200 && liste.body?.some((s) => s.id === st.id),
    );
    const dateSouhaitee = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    attendu(
      'mission proposée à l’installateur',
      await api('admin', 'POST', `/installations/${id}/attribuer`, {
        sousTraitantId: st.id,
        note: 'Code portail 1234',
        dateSouhaitee,
      }),
      200,
    );

    const m = await api('installateur', 'GET', '/installateur/missions?filtre=PROPOSEES');
    ok(
      'l’installateur voit la mission, sans prix',
      m.status === 200 && m.body?.data?.some((x) => x.id === id) && sansPrix(m.body),
    );
    attendu(
      'mission acceptée',
      await api('installateur', 'POST', `/installateur/missions/${id}/accepter`),
      200,
    );
    const pr = await api('installateur', 'POST', `/installateur/missions/${id}/dates/proposer`, {
      date: new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10),
    });
    attendu('autre date proposée', pr, 200);
    const acc = await api('admin', 'POST', `/installations/${id}/dates/accepter`);
    ok(
      'date acceptée par le bureau → étape Livraison',
      acc.status === 200 && acc.body?.etape === 'LIVRAISON',
      `→ ${acc.body?.etape}`,
    );

    const sansPhoto = await api('installateur', 'POST', `/installateur/missions/${id}/avancer`, {
      etape: 'POSE',
    });
    ok(
      'passer à la pose sans photo → 422',
      sansPhoto.status === 422 && sansPhoto.body?.code === 'PHOTO_ETAPE_MANQUANTE',
    );
    for (const [etape, suivante] of [
      ['LIVRAISON', 'POSE'],
      ['POSE', 'FINITIONS'],
    ]) {
      attendu(
        `photos de l’étape ${etape}`,
        await api(
          'installateur',
          'POST',
          `/installateur/missions/${id}/etapes/${etape}/photos`,
          formulaire({}, { photos: [JPEG] }),
        ),
        201,
      );
      const av = await api('installateur', 'POST', `/installateur/missions/${id}/avancer`, {
        etape: suivante,
      });
      ok(
        `étape suivante : ${suivante}`,
        av.status === 200 && av.body?.etape === suivante,
        `(${av.status})`,
      );
    }
    const sig = await api(
      'installateur',
      'POST',
      `/installateur/missions/${id}/signalements`,
      formulaire(
        { type: 'RESERVE', description: 'Deux carreaux fissurés', savDemande: 'true' },
        { photos: [JPEG] },
      ),
    );
    attendu('réserve signalée avec photo', sig, 201);
    if (sig.body?.id) {
      const sv = await api(
        'assistante',
        'POST',
        `/installations/${id}/signalements/${sig.body.id}/sav`,
      );
      ok(
        'réserve transformée en ticket SAV',
        sv.status === 201 && /^SAV-/.test(sv.body?.reference ?? ''),
        `→ ${sv.body?.reference}`,
      );
    }
    const pdf = await api('installateur', 'GET', `/installateur/missions/${id}/pv`);
    ok(
      'PV à imprimer (PDF avec QR)',
      pdf.status === 200 &&
        Buffer.isBuffer(pdf.body) &&
        pdf.body.subarray(0, 4).toString() === '%PDF',
      `(${pdf.body?.length ?? 0} octets)`,
    );
    const sansQr = await api(
      'installateur',
      'POST',
      `/installateur/missions/${id}/pv`,
      formulaire({ qrContenu: `BATIFLOW:PV:${id}:ZZZZZZ` }, { fichier: [JPEG] }),
    );
    ok('PV avec un faux QR → 422', sansQr.status === 422 && sansQr.body?.code === 'PV_QR_INVALIDE');
    const manuel = await api(
      'installateur',
      'POST',
      `/installateur/missions/${id}/pv`,
      formulaire({}, { fichier: [JPEG] }),
    );
    ok(
      'PV sans QR lisible → à vérifier par le bureau',
      manuel.status === 201 && manuel.body?.pvAVerifier === true,
    );
    const val = await api('admin', 'POST', `/installations/${id}/pv/valider`);
    ok(
      'PV validé → Terminé',
      val.status === 200 && val.body?.etape === 'TERMINEE',
      `→ ${val.body?.etape}`,
    );
    const clo = await api('admin', 'POST', `/installations/${id}/cloturer`);
    ok('installation clôturée', clo.status === 200 && clo.body?.etape === 'CLOTUREE');
    const det = await api('admin', 'GET', `/installations/${id}`);
    ok(
      'historique complet',
      det.body?.evenements?.length >= 8,
      `→ ${det.body?.evenements?.length} lignes`,
    );
    attendu('compteurs par étape', await api('admin', 'GET', '/installations/compteurs'), 200);
  } finally {
    if (!etaitInstallateur)
      await api('admin', 'PATCH', `/sous-traitants/${st.id}`, { installateur: false });
  }
}

async function notifications() {
  titre('NOTIFICATIONS — chacun a été prévenu');
  await pause(500);
  const types = async (qui) =>
    ((await api(qui, 'GET', '/notifications?limit=100')).body?.data ?? []).map((n) => n.type);
  const technico = await types('technico');
  ok('commercial : prospect terrain', technico.includes('PROSPECT_TERRAIN'));
  const assistante = await types('assistante');
  ok('assistante : livraison avec écarts', assistante.includes('LIVRAISON_ECARTS'));
  ok('assistante : facture fournisseur à valider', assistante.includes('DEPENSE_A_VALIDER'));
  const chef = await types('chef');
  ok('chef : décision sur sa livraison', chef.includes('LIVRAISON_CONTROLEE'));
  ok('chef : décision sur sa dépense', chef.includes('DEPENSE_DECIDEE'));
  if (T.installateur) {
    const inst = await types('installateur');
    ok('installateur : mission proposée', inst.includes('INSTALLATION_PROPOSEE'));
  }
}

// ── lancement ───────────────────────────────────────────────────────────────

console.log(
  `${C.gras}BÂTIFLOW — vérification du backend mobile${C.fin}  ${C.gris}${API}  (${TAG})${C.fin}`,
);
const debut = Date.now();
try {
  await partie1();
  await preparer();
  for (const etape of [partie2, partie3, partie4, installateur, notifications]) {
    try {
      await etape();
    } catch (e) {
      ok(`étape ${etape.name} interrompue`, false, e.message);
    }
  }
} catch (e) {
  ok('démarrage', false, e.message);
}
const total = stats.ok + stats.ko;
console.log(
  `\n${C.gras}RÉSULTAT :${C.fin} ${C.vert}${stats.ok} réussis${C.fin} · ${stats.ko ? C.rouge : C.gris}${stats.ko} en échec${C.fin} · ${C.jaune}${stats.attention} à noter${C.fin}  ${C.gris}(${total} contrôles, ${((Date.now() - debut) / 1000).toFixed(1)} s)${C.fin}`,
);
process.exit(stats.ko ? 1 : 0);
