import { formatEuros } from '@/lib/format';
import { SOURCES_PRIX, type PrixMarche } from './api';

/** « 40 € – 60 € », or one price when the range is a single value. */
export const fourchettePrix = (m: PrixMarche) => (m.basse === m.haute ? formatEuros(m.basse) : `${formatEuros(m.basse)} – ${formatEuros(m.haute)}`);

/** Explanation shown on hover: where the figures come from. */
export function titrePrixMarche(m: PrixMarche, periodeMois?: number): string {
  const origine = m.source === 'BAREME'
    ? `Barème importé${m.bareme?.source ? ` (${m.bareme.source})` : ''}${m.nombre ? ` — seulement ${m.nombre} prix récent(s) dans vos devis` : ''}`
    : `${m.nombre} ${m.source === 'DEVIS' ? 'devis signé(s)' : 'commande(s) fournisseur'}${periodeMois ? ` sur ${periodeMois} mois` : ''}`;
  const tendance = m.tendancePctAn !== null ? ` · tendance ${m.tendancePctAn > 0 ? '+' : ''}${String(m.tendancePctAn).replace('.', ',')} %/an` : '';
  return `${origine}${m.mediane !== null ? ` · médiane ${formatEuros(m.mediane)}` : ''}${tendance}`;
}

export const libelleSource = (s: PrixMarche['source']) => SOURCES_PRIX[s];
