import { MaintenanceEvents, type MaintenanceEvent } from '../maintenance/maintenance.service';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Role } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AssistantEvents, type ProspectEvent } from '../../ia/assistant/assistant.events';
import { type DevisEvent, DevisEvents } from '../../commercial/devis/devis.events';
import {
  type AssuranceStatutEvent,
  SousTraitantEvents,
} from '../../execution/sous-traitants/sous-traitants.events';
import { DemoEvents, type DemoRequestEvent } from '../demo-requests/demo.events';
import {
  type CommandePortailEvent,
  PortailEvents,
  type RapportEvent,
  type TacheAvanceeEvent,
} from '../../portails/portails.events';
import {
  type MissionEvent,
  type SavEvent,
  SavEvents,
  type SavRetardEvent,
  type SavSousTraitantEvent,
} from '../sav/sav.events';
import {
  type GarantieExpireEvent,
  GarantieEvents,
  type ReserveRetardEvent,
} from '../garanties/garanties.events';
import {
  type ProspectTerrainCreeEvent,
  ProspectTerrainEvents,
} from '../../mobile/prospects-terrain/prospects-terrain.events';
import {
  type TacheAffecteeEvent,
  type TacheCommenteeEvent,
  TacheEvents,
} from '../../execution/chantiers/taches.events';
import {
  type ReceptionEvent,
  ReceptionEvents,
} from '../../finance/commandes-fournisseur/receptions.events';
import { type DepenseEvent, DepenseEvents } from '../../finance/depenses/depenses.events';
import {
  INSTALLATION_EVENEMENT,
  type InstallationEvent,
} from '../../execution/installations/installations.events';
import { NotificationsService } from './notifications.service';

const jour = (d: Date) => d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
const TYPES_GARANTIE: Record<string, string> = {
  PARFAIT_ACHEVEMENT: 'parfait achèvement',
  BIENNALE: 'biennale',
  DECENNALE: 'décennale',
  CONSTRUCTEUR: 'constructeur',
  CONTRAT: 'contractuelle',
  AUTRE: 'autre',
};

/** Who is told what. Every rule of "who gets notified" lives in this one file. */
@Injectable()
export class NotificationsListener {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  @OnEvent(DevisEvents.ACCEPTE)
  async devisAccepte(e: DevisEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN],
      {
        type: 'DEVIS_ACCEPTE',
        niveau: 'SUCCES',
        titre: `Devis ${e.reference} accepté`,
        message: 'Le client a accepté le devis. Les commandes fournisseur ont été préparées.',
        lien: `/devis/${e.devisId}`,
      },
      [await this.createur(e.devisId)],
    );
  }

  @OnEvent(DevisEvents.REFUSE)
  async devisRefuse(e: DevisEvent) {
    await this.notifications.notifyUsers(e.companyId, [await this.createur(e.devisId)], {
      type: 'DEVIS_REFUSE',
      niveau: 'ALERTE',
      titre: `Devis ${e.reference} refusé`,
      message: 'Le client a refusé le devis. Vous pouvez le réviser.',
      lien: `/devis/${e.devisId}`,
    });
  }

  @OnEvent(DevisEvents.SIGNE)
  async devisSigne(e: DevisEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.ASSISTANTE],
      {
        type: 'DEVIS_SIGNE',
        niveau: 'SUCCES',
        titre: `Devis ${e.reference} signé`,
        message: 'Chantier créé et facture d’acompte prête à émettre.',
        lien: `/devis/${e.devisId}`,
      },
      [await this.createur(e.devisId)],
    );
  }

  /** 05/11 (re-applied 16/11): a scan of the paper signature must be checked by an ADMIN. */
  @OnEvent(DevisEvents.SIGNE_PAPIER)
  async devisSignePapier(e: DevisEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN], {
      type: 'DEVIS_SIGNE_PAPIER',
      niveau: 'INFO',
      titre: `Devis ${e.reference} signé sur papier`,
      message: 'Vérifiez le scan de la signature puis validez-le ou rejetez-le.',
      lien: `/devis/${e.devisId}`,
    });
  }

  @OnEvent(DevisEvents.SIGNATURE_PAPIER_REJETEE)
  async signaturePapierRejetee(e: DevisEvent) {
    const devis = await this.prisma.devis.findUnique({
      where: { id: e.devisId },
      select: { createurId: true, signaturePapierParId: true, signaturePapierRejet: true },
    });
    await this.notifications.notifyUsers(
      e.companyId,
      [devis?.signaturePapierParId, devis?.createurId],
      {
        type: 'DEVIS_SIGNATURE_PAPIER_REJETEE',
        niveau: 'ALERTE',
        titre: `Signature papier du devis ${e.reference} refusée`,
        message: devis?.signaturePapierRejet ?? 'Déposez un nouveau scan du devis signé.',
        lien: `/devis/${e.devisId}`,
      },
    );
  }

  /** Spec: alert when a quote leaves with a margin below the company threshold. */
  @OnEvent(DevisEvents.ENVOYE)
  async devisEnvoye(e: DevisEvent) {
    const devis = await this.prisma.devis.findUnique({
      where: { id: e.devisId },
      select: {
        margePourcent: true,
        totalHT: true,
        company: { select: { seuilAlerteMargePourcent: true } },
      },
    });
    if (
      !devis ||
      devis.totalHT.lte(0) ||
      devis.margePourcent.gte(devis.company.seuilAlerteMargePourcent)
    )
      return;
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN], {
      type: 'MARGE_FAIBLE',
      niveau: 'ALERTE',
      titre: `Marge faible sur ${e.reference}`,
      message: `Devis envoyé avec ${devis.margePourcent.toString()} % de marge (seuil ${devis.company.seuilAlerteMargePourcent.toString()} %).`,
      lien: `/devis/${e.devisId}`,
    });
  }

  @OnEvent(SousTraitantEvents.ASSURANCE_STATUT)
  async assurance(e: AssuranceStatutEvent) {
    const expired = e.statut === 'EXPIREE';
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN], {
      type: 'ASSURANCE_' + e.statut,
      niveau: 'ALERTE',
      titre: `${expired ? 'Assurance expirée' : 'Assurance à renouveler'} — ${e.sousTraitantNom}`,
      message: `${e.typeAssurance} ${expired ? 'expirée le' : 'expire le'} ${e.dateExpiration.toLocaleDateString('fr-FR')}.`,
      lien: `/sous-traitants/${e.sousTraitantId}`,
    });
  }

  @OnEvent(SavEvents.CREE)
  async savCree(e: SavEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.RESPONSABLE_SAV],
      {
        type: 'SAV_CREE',
        niveau: e.priorite === 'URGENTE' ? 'ALERTE' : 'INFO',
        titre: `Ticket SAV ${e.reference}`,
        message: e.titre,
        lien: `/sav/${e.ticketId}`,
      },
      [e.assignedToId],
    );
  }

  /** Ticket about a subcontractor's product: to him, copy to admin + responsable SAV (alert without portal). */
  @OnEvent(SavEvents.SOUS_TRAITANT)
  async savSousTraitant(e: SavSousTraitantEvent) {
    if (e.sousTraitantUserId)
      await this.notifications.notifyUsers(e.companyId, [e.sousTraitantUserId], {
        type: 'SAV_ASSIGNE',
        titre: `Nouveau ticket SAV ${e.reference}`,
        message: e.titre,
        lien: `/portail/sav/${e.ticketId}`,
      });
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.RESPONSABLE_SAV], {
      type: 'SAV_CREE',
      niveau: e.sousTraitantUserId ? 'INFO' : 'ALERTE',
      titre: e.sousTraitantUserId
        ? `Ticket SAV ${e.reference} confié à ${e.sousTraitantNom}`
        : `Ticket SAV ${e.reference} : ${e.sousTraitantNom} n’a pas de compte portail`,
      message: e.sousTraitantUserId
        ? e.titre
        : `${e.titre} — à traiter avec le sous-traitant ou à reprendre en interne.`,
      lien: `/sav/${e.ticketId}`,
    });
  }

  /** CDC SAV 14: each step of a subcontracted mission goes to the side that must act next. */
  @OnEvent(SavEvents.MISSION)
  async savMission(e: MissionEvent) {
    const d = e.detail ? ` — ${e.detail}` : '';
    const versSousTraitant: Partial<Record<MissionEvent['type'], [string, string]>> = {
      TRANSMISE: [
        `Nouvelle mission SAV ${e.reference}`,
        `${e.titre}. Acceptez-la ou refusez-la depuis votre portail.`,
      ],
      PLANIFIEE: [`Créneau validé — ${e.reference}`, `Intervention confirmée${d}.`],
      RDV_REFUSE: [`Créneau refusé — ${e.reference}`, `Proposez un autre créneau${d}.`],
      VALIDEE: [`Intervention validée — ${e.reference}`, 'Votre compte rendu a été validé. Merci.'],
      REPRISE_DEMANDEE: [
        `Reprise demandée — ${e.reference}`,
        `Le responsable SAV demande une correction${d}.`,
      ],
      ANNULEE: [`Mission annulée — ${e.reference}`, `La mission vous est retirée${d}.`],
    };
    const versResponsable: Partial<
      Record<MissionEvent['type'], [string, string, 'INFO' | 'ALERTE']>
    > = {
      A_TRANSMETTRE: [
        `Ticket ${e.reference} à transmettre à ${e.sousTraitantNom}`,
        `${e.titre} — produit réalisé par ce sous-traitant : confirmez la transmission.`,
        'INFO',
      ],
      TRANSMISE: [
        `Ticket ${e.reference} transmis à ${e.sousTraitantNom}`,
        e.sousTraitantUserId
          ? e.titre
          : `${e.titre} — ${e.sousTraitantNom} n’a pas de compte portail : suivez la mission avec lui.`,
        e.sousTraitantUserId ? 'INFO' : 'ALERTE',
      ],
      ACCEPTEE: [`${e.sousTraitantNom} accepte la mission ${e.reference}`, e.titre, 'INFO'],
      REFUSEE: [
        `${e.sousTraitantNom} refuse la mission ${e.reference}`,
        `Motif : ${e.detail ?? '—'}. Réaffectez le ticket ou reprenez-le en interne.`,
        'ALERTE',
      ],
      SANS_REPONSE: [
        `Pas de réponse de ${e.sousTraitantNom} — ${e.reference}`,
        'Le délai d’acceptation est dépassé : relancez-le, réaffectez ou escaladez.',
        'ALERTE',
      ],
      INFOS: [`Question de ${e.sousTraitantNom} — ${e.reference}`, e.detail ?? '', 'INFO'],
      RDV_PROPOSE: [
        `Créneau proposé par ${e.sousTraitantNom} — ${e.reference}`,
        `À valider${d}.`,
        'INFO',
      ],
      CR_SOUMIS: [
        `Compte rendu à contrôler — ${e.reference}`,
        `${e.sousTraitantNom} a terminé son intervention : validez ou demandez une reprise.`,
        'INFO',
      ],
    };
    const st = versSousTraitant[e.type];
    if (st && e.sousTraitantUserId)
      await this.notifications.notifyUsers(e.companyId, [e.sousTraitantUserId], {
        type: 'SAV_MISSION',
        titre: st[0],
        message: st[1],
        lien: `/portail/sav/${e.ticketId}`,
      });
    const r = versResponsable[e.type];
    if (r)
      await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.RESPONSABLE_SAV], {
        type: 'SAV_MISSION',
        niveau: r[2],
        titre: r[0],
        message: r[1],
        lien: `/sav/${e.ticketId}`,
      });
  }

  @OnEvent(SavEvents.RETARD)
  async savRetard(e: SavRetardEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.RESPONSABLE_SAV],
      {
        type: 'SAV_RETARD',
        niveau: 'ALERTE',
        titre: `Ticket SAV ${e.reference} en retard`,
        message: `${e.titre} — échéance dépassée (${e.dateEcheance.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })}).`,
        lien: `/sav/${e.ticketId}`,
      },
      [e.assignedToId],
    );
  }

  // ── garanties et réserves (CDC SAV 4.4) ────────────────────────────────

  @OnEvent(GarantieEvents.EXPIRE_BIENTOT)
  async garantieExpire(e: GarantieExpireEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.RESPONSABLE_SAV], {
      type: 'GARANTIE_ECHEANCE',
      niveau: 'ALERTE',
      titre: `Garantie ${TYPES_GARANTIE[e.type] ?? e.type} bientôt expirée — chantier ${e.chantierReference}`,
      message: `${e.libelle ? `${e.libelle} — ` : ''}fin le ${jour(e.dateFin)}.`,
      lien: `/chantiers/${e.chantierId}?onglet=garanties`,
    });
  }

  @OnEvent(GarantieEvents.RESERVE_RETARD)
  async reserveRetard(e: ReserveRetardEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.RESPONSABLE_SAV],
      {
        type: 'RESERVE_RETARD',
        niveau: 'ALERTE',
        titre: `Réserve non levée — chantier ${e.chantierReference}`,
        message: `${e.description.slice(0, 120)} — échéance dépassée (${jour(e.dateEcheance)}).`,
        lien: `/chantiers/${e.chantierId}?onglet=garanties`,
      },
      [e.responsableId],
    );
  }

  @OnEvent(SavEvents.ASSIGNE)
  async savAssigne(e: SavEvent) {
    await this.notifications.notifyUsers(e.companyId, [e.assignedToId], {
      type: 'SAV_ASSIGNE',
      titre: `Ticket SAV ${e.reference} vous est assigné`,
      message: e.titre,
      lien: `/sav/${e.ticketId}`,
    });
  }

  @OnEvent(DemoEvents.NOUVELLE)
  async demo(e: DemoRequestEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.TECHNICO], {
      type: 'DEMANDE_DEMO',
      titre: 'Nouvelle demande de démo',
      message: `${e.nom}${e.entreprise ? ` (${e.entreprise})` : ''} souhaite une démonstration.`,
      lien: `/demandes-demo/${e.demoRequestId}`,
    });
  }

  // ── assistant IA (Step 14) ──────────────────────────────────────────────

  @OnEvent(AssistantEvents.PROSPECT_A_QUALIFIER)
  async prospect(e: ProspectEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.TECHNICO, Role.ASSISTANTE],
      {
        type: e.source === 'EMAIL' ? 'PROSPECT_EMAIL' : 'PROSPECT_CHATBOT',
        titre: `Nouveau prospect ${e.source === 'EMAIL' ? 'par email' : 'chatbot'}${e.nom ? ` : ${e.nom}` : ''}`,
        message: `${e.typeProjet ?? 'Projet à préciser'}${e.doublon ? ' — a déjà écrit récemment (doublon possible)' : ''}. À qualifier.`,
        lien: `/assistant/prospects/${e.sessionId}`,
      },
    );
  }

  @OnEvent(AssistantEvents.CONTACT_HUMAIN)
  async contactHumain(e: ProspectEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.ASSISTANTE], {
      type: 'CHATBOT_CONTACT_HUMAIN',
      niveau: 'ALERTE',
      titre: 'Un visiteur demande un conseiller',
      message: `${e.nom ?? 'Visiteur'} souhaite parler à quelqu’un (chatbot).`,
      lien: `/assistant/prospects/${e.sessionId}`,
    });
  }

  // ── portails (Step 11) ──────────────────────────────────────────────────

  @OnEvent(PortailEvents.RAPPORT_SOUMIS)
  async rapportSoumis(e: RapportEvent) {
    await this.notifications.notifyRoles(
      e.companyId,
      [Role.ADMIN, Role.ASSISTANTE],
      {
        type: 'RAPPORT_SOUMIS',
        titre: `Rapport de ${e.auteurNom}`,
        message: `Nouveau rapport sur le chantier ${e.chantierReference}, à valider.`,
        lien: `/chantiers/${e.chantierId}`,
      },
      [e.chefChantierId],
    );
  }

  @OnEvent(PortailEvents.RAPPORT_REVU)
  async rapportRevu(e: RapportEvent) {
    const ok = e.statut === 'VALIDE';
    await this.notifications.notifyUsers(e.companyId, [e.auteurId], {
      type: ok ? 'RAPPORT_VALIDE' : 'RAPPORT_REJETE',
      niveau: ok ? 'SUCCES' : 'ALERTE',
      titre: ok ? 'Rapport validé' : 'Rapport à reprendre',
      message: `Chantier ${e.chantierReference}${ok ? '' : ' : voir le commentaire du bureau.'}`,
      lien: '/portail/rapports',
    });
  }

  @OnEvent(PortailEvents.TACHE_AVANCEE)
  async tacheAvancee(e: TacheAvanceeEvent) {
    await this.notifications.notifyUsers(e.companyId, [e.chefChantierId], {
      type: 'TACHE_AVANCEE',
      niveau: e.avancement === 100 ? 'SUCCES' : 'INFO',
      titre: `${e.chantierReference} — ${e.tacheLibelle}`,
      message: `${e.auteurNom} indique ${e.avancement} % d’avancement.`,
      lien: `/chantiers/${e.chantierId}`,
    });
  }

  // ── tâches (16/11, mobile lot B1) ───────────────────────────────────────

  @OnEvent(TacheEvents.AFFECTEE)
  async tacheAffectee(e: TacheAffecteeEvent) {
    await this.notifierParRole(e.companyId, e.userIds, e.chantierId, {
      type: 'TACHE_AFFECTEE',
      titre: `Nouvelle tâche — ${e.chantierReference}`,
      message: `Vous êtes affecté à « ${e.tacheLibelle} ».`,
    });
  }

  @OnEvent(TacheEvents.COMMENTEE)
  async tacheCommentee(e: TacheCommenteeEvent) {
    await this.notifierParRole(e.companyId, e.destinataires, e.chantierId, {
      type: 'TACHE_COMMENTEE',
      titre: `${e.chantierReference} — ${e.tacheLibelle}`,
      message: `${e.auteurNom || 'Un intervenant'} : ${e.extrait}`,
    });
  }

  // ── prospect terrain (16/11, mobile lot 1) ──────────────────────────────

  @OnEvent(ProspectTerrainEvents.CREE)
  async prospectTerrain(e: ProspectTerrainCreeEvent) {
    const destinataires = await this.prisma.user.findMany({
      where: {
        companyId: e.companyId,
        actif: true,
        role: { in: [Role.TECHNICO, Role.ADMIN] },
        id: { not: e.auteurId },
      },
      select: { id: true },
    });
    await this.notifications.notifyUsers(
      e.companyId,
      destinataires.map((u) => u.id),
      {
        type: 'PROSPECT_TERRAIN',
        niveau: 'INFO',
        titre: `Prospect terrain : ${e.clientNom}`,
        message: `${e.auteurNom} a rencontré un prospect (${e.reference}). À rappeler.`,
        lien: '/demandes',
      },
    );
  }

  /** The link differs: a sous-traitant opens his portal, the others the job site. */
  private async notifierParRole(
    companyId: number,
    userIds: number[],
    chantierId: number,
    input: { type: string; titre: string; message: string },
  ) {
    if (!userIds.length) return;
    const sousTraitants = new Set<number>(
      (
        await this.prisma.user.findMany({
          where: { id: { in: userIds }, role: Role.SOUS_TRAITANT },
          select: { id: true },
        })
      ).map((u) => u.id),
    );
    const autres = userIds.filter((id) => !sousTraitants.has(id));
    if (sousTraitants.size) {
      await this.notifications.notifyUsers(companyId, [...sousTraitants], {
        ...input,
        lien: `/portail/chantiers/${chantierId}`,
      });
    }
    if (autres.length) {
      await this.notifications.notifyUsers(companyId, autres, {
        ...input,
        lien: `/chantiers/${chantierId}`,
      });
    }
  }

  @OnEvent(PortailEvents.COMMANDE_ACCUSEE)
  async commandeAccusee(e: CommandePortailEvent) {
    await this.commandeFournisseur(
      e,
      'COMMANDE_ACCUSEE',
      `${e.fournisseurNom} a pris en compte la commande`,
    );
  }

  @OnEvent(PortailEvents.COMMANDE_EXPEDIEE)
  async commandeExpediee(e: CommandePortailEvent) {
    await this.commandeFournisseur(
      e,
      'COMMANDE_EXPEDIEE',
      `${e.fournisseurNom} a expédié la commande`,
    );
  }

  private async commandeFournisseur(e: CommandePortailEvent, type: string, message: string) {
    const date = e.dateLivraisonPrevue
      ? ` — livraison prévue le ${e.dateLivraisonPrevue.toLocaleDateString('fr-FR')}`
      : '';
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.ASSISTANTE], {
      type,
      titre: `Commande ${e.reference}`,
      message: message + date,
      lien: `/commandes/${e.commandeId}`,
    });
  }

  private async createur(devisId: number): Promise<number | null> {
    return (
      (await this.prisma.devis.findUnique({ where: { id: devisId }, select: { createurId: true } }))
        ?.createurId ?? null
    );
  }

  // ── livraisons vérifiées avec le bon de livraison (lot A, 18/11) ────────

  @OnEvent(ReceptionEvents.ECARTS)
  async receptionEcarts(e: ReceptionEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.ASSISTANTE], {
      type: 'LIVRAISON_ECARTS',
      niveau: 'ALERTE',
      titre: `Livraison avec écarts : ${e.reference}`,
      message: `${e.nbEcarts ?? 1} écart(s) noté(s) avec le bon de livraison. À vérifier.`,
      // the web page of the order shows its deliveries
      lien: `/commandes/${e.commandeId}`,
    });
  }

  @OnEvent(ReceptionEvents.CONTROLEE)
  async receptionControlee(e: ReceptionEvent) {
    if (!e.auteurId || e.auteurId === e.userId) return;
    await this.notifications.notifyUsers(e.companyId, [e.auteurId], {
      type: 'LIVRAISON_CONTROLEE',
      niveau: e.decision === 'REFUSEE' ? 'ALERTE' : 'INFO',
      titre: `Livraison ${e.reference} ${e.decision === 'REFUSEE' ? 'refusée' : 'acceptée'} par le bureau`,
      message: e.decision === 'REFUSEE' ? `Motif : ${e.motif}` : 'Les écarts sont pris en compte.',
      lien: `/commandes/${e.commandeId}`,
    });
  }

  // ── factures fournisseur envoyées du terrain (lot A, 18/11) ─────────────

  @OnEvent(DepenseEvents.CREEE)
  async depenseCreee(e: DepenseEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.ASSISTANTE], {
      type: 'DEPENSE_A_VALIDER',
      titre: `Facture fournisseur à valider : ${e.fournisseurNom}`,
      message: `Facture n° ${e.numeroFacture} (${e.reference}) envoyée depuis le terrain.`,
      // no web page for the dépenses yet: no link
    });
  }

  @OnEvent(DepenseEvents.DECIDEE)
  async depenseDecidee(e: DepenseEvent) {
    if (!e.createurId || e.createurId === e.userId) return;
    await this.notifications.notifyUsers(e.companyId, [e.createurId], {
      type: 'DEPENSE_DECIDEE',
      niveau: e.decision === 'REFUSEE' ? 'ALERTE' : 'INFO',
      titre: `Facture ${e.fournisseurNom} n° ${e.numeroFacture} ${e.decision === 'REFUSEE' ? 'refusée' : 'validée'}`,
      message: e.decision === 'REFUSEE' ? `Motif : ${e.motif}` : 'Le bureau a validé la dépense.',
    });
  }

  // ── installations déléguées (lot B, 18/11) ──────────────────────────────

  /** One rule for every action: the office (ADMIN, ASSISTANTE) and / or the installer. */
  @OnEvent(INSTALLATION_EVENEMENT)
  async installation(e: InstallationEvent) {
    const notif = {
      type: `INSTALLATION_${e.type}`,
      niveau: e.alerte ? ('ALERTE' as const) : ('INFO' as const),
      titre: `Installation ${e.reference}`,
      message: e.message,
      // no web page for the installations: the mobile opens them from the type
    };
    if (e.pour === 'BUREAU' || e.pour === 'LES_DEUX') {
      const bureau = await this.prisma.user.findMany({
        where: {
          companyId: e.companyId,
          actif: true,
          role: { in: [Role.ADMIN, Role.ASSISTANTE] },
          ...(e.userId && { id: { not: e.userId } }),
        },
        select: { id: true },
      });
      await this.notifications.notifyUsers(
        e.companyId,
        bureau.map((u) => u.id),
        notif,
      );
    }
    if (
      (e.pour === 'INSTALLATEUR' || e.pour === 'LES_DEUX') &&
      e.installateurUserId &&
      e.installateurUserId !== e.userId
    ) {
      await this.notifications.notifyUsers(e.companyId, [e.installateurUserId], notif);
    }
  }
  // ── maintenance préventive (CDC 15) ──────────────────────────────────────

  @OnEvent(MaintenanceEvents.ORDRE_A_VALIDER)
  async maintenanceAValider(e: MaintenanceEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.RESPONSABLE_SAV], {
      type: 'MAINTENANCE_A_VALIDER',
      titre: `Maintenance ${e.reference} à valider — ${e.equipement}`,
      message: `Chantier ${e.chantierReference}, échéance le ${jour(e.echeance)}.`,
      lien: `/maintenance?ordre=${e.ordreId}`,
    });
  }

  @OnEvent(MaintenanceEvents.RAPPEL)
  async maintenanceRappel(e: MaintenanceEvent) {
    await this.notifications.notifyUsers(e.companyId, [e.technicienId, e.sousTraitantUserId], {
      type: 'MAINTENANCE_RAPPEL',
      titre: `Rappel : maintenance ${e.reference} — ${e.equipement}`,
      message: `Chantier ${e.chantierReference}${e.debut ? `, le ${jour(e.debut)}` : ''}.`,
      lien: `/maintenance?ordre=${e.ordreId}`,
    });
  }

  @OnEvent(MaintenanceEvents.RETARD)
  async maintenanceRetard(e: MaintenanceEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.ADMIN, Role.RESPONSABLE_SAV], {
      type: 'MAINTENANCE_RETARD',
      niveau: 'ALERTE',
      titre: `Maintenance en retard : ${e.reference} — ${e.equipement}`,
      message: `Chantier ${e.chantierReference}, échéance du ${jour(e.echeance)} dépassée.`,
      lien: `/maintenance?ordre=${e.ordreId}`,
    });
  }

  @OnEvent(MaintenanceEvents.REALISE)
  async maintenanceRealisee(e: MaintenanceEvent) {
    await this.notifications.notifyRoles(e.companyId, [Role.RESPONSABLE_SAV], {
      type: 'MAINTENANCE_REALISEE',
      titre: `Maintenance réalisée : ${e.reference} — ${e.equipement}`,
      message: `Chantier ${e.chantierReference}.`,
      lien: `/maintenance?ordre=${e.ordreId}`,
    });
  }
}
