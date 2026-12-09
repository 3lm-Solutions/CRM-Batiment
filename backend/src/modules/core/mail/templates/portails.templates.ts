import { formatDate } from './format';
import { escapeHtml, layout, type RenderedMail } from './layout';

const button = (url: string, label: string) =>
  `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="background:#1f3a5f;color:#fff;padding:12px 20px;text-decoration:none;display:inline-block;">${escapeHtml(label)}</a></p>`;

/** Link to the client's online space (quotes, invoices, job-site progress, after-sales). */
export function espaceClientMail(p: {
  clientNom: string;
  entreprise: string;
  url: string;
  expiresAt: Date;
}): RenderedMail {
  const subject = `Votre espace client — ${p.entreprise}`;
  const html = layout(
    'Votre espace client',
    `<p>Bonjour ${escapeHtml(p.clientNom)},</p>
     <p>${escapeHtml(p.entreprise)} met à votre disposition un espace en ligne pour suivre vos devis,
        vos factures et l'avancement de vos chantiers, et nous signaler un problème après travaux.</p>
     ${button(p.url, 'Ouvrir mon espace')}
     <p style="font-size:13px;color:#6b7280;">Ce lien est personnel : ne le transférez pas. Valable jusqu'au ${escapeHtml(formatDate(p.expiresAt))}.</p>`,
  );
  const text = [
    `Bonjour ${p.clientNom},`,
    '',
    `${p.entreprise} met à votre disposition un espace en ligne pour suivre vos devis, factures et chantiers.`,
    `Ouvrir mon espace : ${p.url}`,
    `Lien personnel, valable jusqu'au ${formatDate(p.expiresAt)}.`,
  ].join('\n');
  return { subject, html, text };
}

const SAV_STATUT_CLIENT: Record<string, string> = {
  OUVERT: 'enregistrée',
  A_QUALIFIER: 'enregistrée, en cours d’examen',
  PLANIFIE: 'planifiée : une intervention est prévue',
  REJETE: 'non retenue',
  EN_COURS: 'en cours de traitement',
  EN_ATTENTE_CLIENT: 'en attente de votre réponse',
  RESOLU: 'résolue',
  CLOTURE: 'clôturée',
};

/**
 * After-sales follow-up for the client (20/10): status change and/or a reply of the team.
 * No link in the email (only the hash of the client-space token is stored): the client
 * uses the personal link he already received.
 */
export function savSuiviClientMail(p: {
  clientNom: string;
  entreprise: string;
  reference: string;
  titre: string;
  statut?: string;
  message?: string | null;
  /** false: the client never received (or no longer has) a client-space link */
  avecEspaceClient?: boolean;
  /** Subcontractor that handles the ticket (the producer of the product) */
  traitePar?: string | null;
}): RenderedMail {
  const suite =
    p.avecEspaceClient === false
      ? `Pour toute question sur cette demande, contactez ${p.entreprise}.`
      : `Vous pouvez suivre son avancement et nous répondre depuis votre espace client (lien personnel reçu de ${p.entreprise}).`;
  const etat = p.statut ? (SAV_STATUT_CLIENT[p.statut] ?? p.statut) : null;
  const subject = etat
    ? `Votre demande ${p.reference} est ${etat}`
    : `Réponse à votre demande ${p.reference}`;
  const html = layout(
    'Suivi de votre demande',
    `<p>Bonjour ${escapeHtml(p.clientNom)},</p>
     <p>Votre demande <strong>${escapeHtml(p.reference)}</strong> — « ${escapeHtml(p.titre)} »
        ${etat ? `est désormais <strong>${escapeHtml(etat)}</strong>.` : 'a reçu une réponse.'}</p>
     ${p.traitePar ? `<p>Traité par : <strong>${escapeHtml(p.traitePar)}</strong></p>` : ''}
     ${p.message ? `<blockquote style="margin:16px 0;padding:12px 16px;background:#f3f4f6;border-left:3px solid #1f3a5f;white-space:pre-line;">${escapeHtml(p.message)}</blockquote>` : ''}
     <p>${escapeHtml(suite)}</p>`,
  );
  const text = [
    `Bonjour ${p.clientNom},`,
    '',
    `Votre demande ${p.reference} — « ${p.titre} » ${etat ? `est désormais ${etat}.` : 'a reçu une réponse.'}`,
    ...(p.traitePar ? [`Traité par : ${p.traitePar}`] : []),
    ...(p.message ? ['', p.message] : []),
    '',
    suite,
  ].join('\n');
  return { subject, html, text };
}

/** Étape 6 (26/10): the company answered a comment / alert sent from the client space. */
export function retourReponseClientMail(p: {
  clientNom: string;
  entreprise: string;
  chantier: string;
  objet: string;
  message: string;
  reponse: string;
  traite: boolean;
  avecEspaceClient: boolean;
}): RenderedMail {
  const subject = `${p.entreprise} — réponse à votre message (chantier ${p.chantier})`;
  const suite = p.avecEspaceClient
    ? 'Retrouvez l’avancement de vos travaux, les photos et nos échanges dans votre espace client (lien personnel reçu par email).'
    : `Pour toute question, contactez ${p.entreprise}.`;
  const html = layout(
    'Réponse à votre message',
    `<p>Bonjour ${escapeHtml(p.clientNom)},</p>
     <p>Vous nous avez écrit au sujet de <strong>${escapeHtml(p.objet)}</strong> (chantier ${escapeHtml(p.chantier)}) :</p>
     <blockquote style="margin:12px 0;padding:10px 14px;background:#f9fafb;border-left:3px solid #d1d5db;color:#4b5563;white-space:pre-line;">${escapeHtml(p.message)}</blockquote>
     <p>Notre réponse :</p>
     <blockquote style="margin:12px 0;padding:12px 16px;background:#f3f4f6;border-left:3px solid #1f3a5f;white-space:pre-line;">${escapeHtml(p.reponse)}</blockquote>
     ${p.traite ? '<p>Nous considérons ce point comme traité. N’hésitez pas à nous réécrire si besoin.</p>' : ''}
     <p>${escapeHtml(suite)}</p>`,
  );
  const text = [
    `Bonjour ${p.clientNom},`,
    '',
    `Vous nous avez écrit au sujet de ${p.objet} (chantier ${p.chantier}) :`,
    p.message,
    '',
    'Notre réponse :',
    p.reponse,
    ...(p.traite
      ? ['', 'Nous considérons ce point comme traité. N’hésitez pas à nous réécrire si besoin.']
      : []),
    '',
    suite,
  ].join('\n');
  return { subject, html, text };
}

/** Étape 5 (26/10): alert sent by a client from his space — emailed to the chef of the job site. */
export function alerteClientChefMail(p: {
  chefNom: string;
  clientNom: string;
  chantier: string;
  objet: string;
  message: string;
  url: string;
}): RenderedMail {
  const subject = `⚠ Alerte client — chantier ${p.chantier}`;
  const html = layout(
    'Alerte envoyée par un client',
    `<p>Bonjour ${escapeHtml(p.chefNom)},</p>
     <p><strong>${escapeHtml(p.clientNom)}</strong> signale un problème sur <strong>${escapeHtml(p.objet)}</strong> (chantier ${escapeHtml(p.chantier)}) :</p>
     <blockquote style="margin:16px 0;padding:12px 16px;background:#fef2f2;border-left:3px solid #b91c1c;white-space:pre-line;">${escapeHtml(p.message)}</blockquote>
     ${button(p.url, 'Voir et répondre')}`,
  );
  const text = [
    `Bonjour ${p.chefNom},`,
    '',
    `${p.clientNom} signale un problème sur ${p.objet} (chantier ${p.chantier}) :`,
    p.message,
    '',
    `Voir et répondre : ${p.url}`,
  ].join('\n');
  return { subject, html, text };
}

/** Satisfaction survey sent when an after-sales ticket is closed: one click on a star opens the page. */
export function savEnqueteMail(p: {
  clientNom: string;
  entreprise: string;
  reference: string;
  titre: string;
  url: string;
  expiresAt: Date;
}): RenderedMail {
  const subject = `Votre avis sur notre intervention — ${p.reference}`;
  const stars = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<a href="${escapeHtml(`${p.url}?note=${n}`)}" style="font-size:30px;color:#f59e0b;text-decoration:none;padding:0 4px;" title="${n} / 5">★</a>`,
    )
    .join('');
  const html = layout(
    'Votre avis compte',
    `<p>Bonjour ${escapeHtml(p.clientNom)},</p>
     <p>Votre demande <strong>${escapeHtml(p.reference)}</strong> (${escapeHtml(p.titre)}) est maintenant clôturée.
        Êtes-vous satisfait de la prise en charge par ${escapeHtml(p.entreprise)} ?</p>
     <p style="margin:20px 0;">${stars}</p>
     ${button(p.url, 'Donner mon avis')}
     <p style="font-size:13px;color:#6b7280;">Cela prend moins d'une minute. Lien personnel, valable jusqu'au ${escapeHtml(formatDate(p.expiresAt))}.</p>`,
  );
  const text = [
    `Bonjour ${p.clientNom},`,
    '',
    `Votre demande ${p.reference} (${p.titre}) est clôturée.`,
    `Donnez-nous votre avis (note de 1 à 5) : ${p.url}`,
    `Lien valable jusqu'au ${formatDate(p.expiresAt)}.`,
  ].join('\n');
  return { subject, html, text };
}

/** A claim about a product made by a subcontractor: the ticket is sent to him. */
export function savSousTraitantMail(p: {
  sousTraitantNom: string;
  entreprise: string;
  reference: string;
  titre: string;
  produit: string;
  clientNom: string;
  avecPortail: boolean;
}): RenderedMail {
  const suite = p.avecPortail
    ? 'Retrouvez le ticket dans votre portail sous-traitant, rubrique SAV, pour le prendre en charge.'
    : `${p.entreprise} vous contactera pour organiser l’intervention.`;
  const subject = `Nouveau ticket SAV ${p.reference} — ${p.produit}`;
  const html = layout(
    'Nouveau ticket SAV',
    `<p>Bonjour ${escapeHtml(p.sousTraitantNom)},</p>
     <p>Le client <strong>${escapeHtml(p.clientNom)}</strong> signale un problème sur un produit que vous avez réalisé
        (<strong>${escapeHtml(p.produit)}</strong>) : « ${escapeHtml(p.titre)} » — ticket <strong>${escapeHtml(p.reference)}</strong>.</p>
     <p>${escapeHtml(suite)}</p>`,
  );
  const text = [
    `Bonjour ${p.sousTraitantNom},`,
    '',
    `Le client ${p.clientNom} signale un problème sur ${p.produit} : « ${p.titre} » — ticket ${p.reference}.`,
    '',
    suite,
  ].join('\n');
  return { subject, html, text };
}

/** CDC SAV 15: reminder to the client of a planned maintenance visit (also sent on WhatsApp). */
export function maintenanceRappelClientMail(p: {
  clientNom: string;
  entreprise: string;
  equipement: string;
  adresse: string;
  date: string;
}): RenderedMail {
  const subject = `Visite d’entretien prévue le ${p.date}`;
  const html = layout(
    'Visite d’entretien',
    `<p>Bonjour ${escapeHtml(p.clientNom)},</p>
     <p>Nous vous rappelons la visite d’entretien de votre équipement <strong>${escapeHtml(p.equipement)}</strong>
        prévue le <strong>${escapeHtml(p.date)}</strong> (${escapeHtml(p.adresse)}).</p>
     <p>Merci de permettre l’accès au technicien. Pour changer de date, contactez ${escapeHtml(p.entreprise)}.</p>`,
  );
  const text = [
    `Bonjour ${p.clientNom},`,
    '',
    `Nous vous rappelons la visite d’entretien de votre équipement ${p.equipement} prévue le ${p.date} (${p.adresse}).`,
    `Merci de permettre l’accès au technicien. Pour changer de date, contactez ${p.entreprise}.`,
  ].join('\n');
  return { subject, html, text };
}
