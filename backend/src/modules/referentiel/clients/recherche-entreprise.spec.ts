import { lireAnnuaire, lireNumero, tvaDepuisSiren } from './recherche-entreprise';

const SIREN = '732829320';
const S1 = '73282932000074'; // head office
const S2 = '73282932000082';
const S3 = '73282932000090';

const reponse = (etat = 'A') => ({
  results: [
    {
      siren: SIREN,
      nom_complet: 'BATI PRO',
      nom_raison_sociale: 'BATI PRO SARL',
      etat_administratif: etat,
      siege: { siret: S1, adresse: '1 rue du Port 7000 Bizerte', etat_administratif: 'A' },
      matching_etablissements: [
        { siret: S2, adresse: '2 rue Neuve', etat_administratif: 'F' },
        { siret: S3, adresse: '3 rue Haute', etat_administratif: 'A' },
        { siret: S1, adresse: '1 rue du Port 7000 Bizerte', etat_administratif: 'A' },
      ],
    },
  ],
});

describe('lireNumero', () => {
  it('computes the French VAT number from the SIREN', () => {
    expect(tvaDepuisSiren(SIREN)).toBe('FR44732829320');
  });

  it('reads a SIREN, a SIRET or a VAT number, whatever the separators', () => {
    expect(lireNumero('732 829 320')).toEqual({ siren: SIREN, siret: null, tva: 'FR44732829320' });
    expect(lireNumero('732.829.320-00074')).toEqual({
      siren: SIREN,
      siret: S1,
      tva: 'FR44732829320',
    });
    expect(lireNumero('fr 44 732 829 320')).toEqual({
      siren: SIREN,
      siret: null,
      tva: 'FR44732829320',
    });
  });

  it('refuses what is not a French company number', () => {
    expect(lireNumero('FR00732829320')).toBeNull(); // wrong key
    expect(lireNumero('DE123456789')).toBeNull();
    expect(lireNumero('12345')).toBeNull();
    expect(lireNumero('')).toBeNull();
  });
});

describe('lireAnnuaire', () => {
  it('typed SIRET first, then the head office, open before closed, no duplicate', () => {
    const r = lireAnnuaire(reponse(), lireNumero(S2)!);
    expect(r.map((e) => e.siret)).toEqual([S2, S1, S3]);
    expect(r[0]).toMatchObject({
      actif: false,
      siege: false,
      raisonSociale: 'BATI PRO',
      tvaIntracom: 'FR44732829320',
    });
    expect(r[1]).toMatchObject({ siege: true, actif: true, adresse: '1 rue du Port 7000 Bizerte' });
  });

  it('SIREN only: head office first, then open, then closed', () => {
    expect(lireAnnuaire(reponse(), lireNumero(SIREN)!).map((e) => e.siret)).toEqual([S1, S3, S2]);
  });

  it('a closed company makes every establishment closed', () => {
    expect(lireAnnuaire(reponse('C'), lireNumero(SIREN)!).every((e) => !e.actif)).toBe(true);
  });

  it('falls back on the legal name, and gives nothing for another company or a bad answer', () => {
    const sansNom = { results: [{ ...reponse().results[0], nom_complet: undefined }] };
    expect(lireAnnuaire(sansNom, lireNumero(SIREN)!)[0].raisonSociale).toBe('BATI PRO SARL');
    expect(lireAnnuaire({ results: [] }, lireNumero(SIREN)!)).toEqual([]);
    expect(
      lireAnnuaire(
        { results: [{ ...reponse().results[0], siren: '111111111' }] },
        lireNumero(SIREN)!,
      ),
    ).toEqual([]);
    expect(lireAnnuaire('oups', lireNumero(SIREN)!)).toEqual([]);
    expect(lireAnnuaire(null, lireNumero(SIREN)!)).toEqual([]);
  });
});
