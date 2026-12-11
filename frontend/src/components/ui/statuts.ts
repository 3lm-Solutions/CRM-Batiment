import type { Tone } from './Badge';

/** One place for every status label and colour. */
export const STATUS: Record<string, Record<string, [string, Tone]>> = {
  devis: {
    BROUILLON: ['Brouillon', 'slate'],
    ENVOYE: ['Envoyé', 'blue'],
    RENVOYE: ['Renvoyé', 'blue'],
    ACCEPTE: ['Accepté', 'violet'],
    SIGNE: ['Signé', 'green'],
    REFUSE: ['Refusé', 'red'],
    REVISE: ['En révision', 'amber'],
    ANNULE: ['Annulé', 'slate'],
  },
  demande: {
    NOUVEAU: ['Nouvelle', 'blue'],
    EN_COURS: ['En cours', 'amber'],
    QUALIFIE: ['Qualifiée', 'violet'],
    CONVERTI: ['Convertie', 'green'],
    PERDU: ['Perdue', 'slate'],
  },
  chantier: {
    PLANIFIE: ['Planifié', 'blue'],
    EN_COURS: ['En cours', 'amber'],
    SUSPENDU: ['Suspendu', 'red'],
    TERMINE: ['Terminé', 'green'],
    CLOTURE: ['Clôturé', 'slate'],
    ANNULE: ['Annulé', 'slate'],
  },
  actif: { true: ['Actif', 'green'], false: ['Inactif', 'slate'] },
  tache: {
    A_FAIRE: ['À faire', 'slate'],
    EN_COURS: ['En cours', 'amber'],
    BLOQUEE: ['Bloquée', 'red'],
    TERMINEE: ['Terminée', 'green'],
  },
  facture: {
    BROUILLON: ['Brouillon', 'slate'],
    ENVOYEE: ['Émise', 'blue'],
    PAYEE: ['Payée', 'green'],
    ANNULEE: ['Annulée', 'red'],
  },
  factureType: {
    ACOMPTE: ['Acompte', 'violet'],
    SITUATION: ['Situation', 'blue'],
    FINALE: ['Finale', 'green'],
    AVOIR: ['Avoir', 'red'],
  },
  commande: {
    CREEE: ['Créée', 'slate'],
    ENVOYEE: ['Envoyée', 'blue'],
    EXPEDIEE: ['Expédiée', 'violet'],
    PARTIELLE: ['Reçue partiellement', 'amber'],
    RECUE: ['Reçue', 'green'],
    CLOTUREE: ['Clôturée', 'slate'],
    ANNULEE: ['Annulée', 'red'],
  },
  mouvement: {
    ENTREE: ['Entrée', 'green'],
    SORTIE: ['Sortie', 'amber'],
    AJUSTEMENT: ['Ajustement', 'blue'],
  },
  sousTraitant: {
    ACTIF: ['Actif', 'green'],
    INACTIF: ['Inactif', 'slate'],
    SUSPENDU: ['Suspendu', 'red'],
  },
  contrat: {
    BROUILLON: ['Brouillon', 'slate'],
    ACTIF: ['Actif', 'green'],
    TERMINE: ['Terminé', 'blue'],
    RESILIE: ['Résilié', 'red'],
  },
  assurance: {
    VALIDE: ['Valide', 'green'],
    A_RENOUVELER: ['À renouveler', 'amber'],
    EXPIREE: ['Expirée', 'red'],
  },
  paiement: {
    EN_ATTENTE: ['En attente', 'amber'],
    REGLE: ['Réglé', 'green'],
    ANNULE: ['Annulé', 'slate'],
  },
  sav: {
    OUVERT: ['Ouvert', 'blue'],
    A_QUALIFIER: ['À qualifier', 'amber'],
    PLANIFIE: ['Planifié', 'violet'],
    REJETE: ['Rejeté', 'red'],
    EN_COURS: ['En cours', 'amber'],
    EN_ATTENTE_CLIENT: ['Attente client', 'violet'],
    RESOLU: ['Résolu', 'green'],
    CLOTURE: ['Clôturé', 'slate'],
  },
  priorite: {
    BASSE: ['Basse', 'slate'],
    NORMALE: ['Normale', 'blue'],
    HAUTE: ['Haute', 'amber'],
    URGENTE: ['Urgente', 'red'],
  },
  demo: {
    PENDING: ['À contacter', 'blue'],
    CONTACTED: ['Contacté', 'amber'],
    SCHEDULED: ['Démo planifiée', 'violet'],
    DONE: ['Terminée', 'green'],
    CANCELED: ['Annulée', 'slate'],
  },
  prospect: {
    NOUVEAU: ['En conversation', 'slate'],
    A_QUALIFIER: ['À qualifier', 'amber'],
    QUALIFIE: ['Qualifié', 'green'],
    REJETE: ['Rejeté', 'red'],
  },
  rapport: {
    SOUMIS: ['À valider', 'amber'],
    VALIDE: ['Validé', 'green'],
    REJETE: ['À reprendre', 'red'],
  },
};

export type StatusKind = keyof typeof STATUS;

/** Label of a status, for selects and filters. */
export const statusLabel = (kind: StatusKind, value: string) => STATUS[kind][value]?.[0] ?? value;

/** `{ value, label }` options for a select, in the declared order. */
export const statusOptions = (kind: StatusKind) => Object.entries(STATUS[kind]).map(([value, [label]]) => ({ value, label }));
