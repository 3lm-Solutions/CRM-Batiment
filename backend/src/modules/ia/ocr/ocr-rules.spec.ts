import { dateIso, nombre, parseBonLivraison, parseFacture } from './ocr-rules';

describe('OCR — lecture des réponses de l’IA', () => {
  describe('nombre', () => {
    it.each([
      [1234.5, 1234.5],
      ['1 234,50', 1234.5],
      ['1.234,50 €', 1234.5],
      ['1,234.50', 1234.5],
      ['12', 12],
      ['abc', null],
      [null, null],
      [Number.NaN, null],
    ])('%p → %p', (v, attendu) => expect(nombre(v)).toBe(attendu));
  });

  describe('dateIso', () => {
    it.each([
      ['2026-11-17', '2026-11-17'],
      ['17/11/2026', '2026-11-17'],
      ['7.3.2026', '2026-03-07'],
      ['2026-02-30', null],
      ['demain', null],
      [42, null],
    ])('%p → %p', (v, attendu) => expect(dateIso(v)).toBe(attendu));
  });

  describe('parseFacture', () => {
    const sure = {
      fournisseur: 1,
      numeroFacture: 1,
      dateFacture: 1,
      montantHT: 1,
      montantTVA: 1,
      montantTTC: 1,
    };

    it('keeps a clean invoice without doubt', () => {
      const r = parseFacture({
        lisible: true,
        fournisseur: ' Point  P ',
        numeroFacture: 'FA-2026-118',
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 120,
        confiance: sure,
      });
      expect(r.valeurs).toEqual({
        fournisseur: 'Point P',
        numeroFacture: 'FA-2026-118',
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 120,
      });
      expect(r.champsDouteux).toEqual([]);
      expect(r.avertissement).toBeNull();
    });

    it('flags low confidence, missing values and amounts that do not add up', () => {
      const r = parseFacture({
        lisible: true,
        fournisseur: 'Point P',
        numeroFacture: null,
        dateFacture: '2026-11-17',
        montantHT: 100,
        montantTVA: 20,
        montantTTC: 125,
        confiance: { ...sure, fournisseur: 0.4 },
      });
      expect(r.champsDouteux).toEqual([
        'fournisseur',
        'numeroFacture',
        'montantHT',
        'montantTVA',
        'montantTTC',
      ]);
    });

    it('warns when nothing could be read (and never throws on a bad answer)', () => {
      const r = parseFacture('n’importe quoi');
      expect(r.champsDouteux).toHaveLength(6);
      expect(r.avertissement).toMatch(/peu lisible/);
    });
  });

  describe('parseBonLivraison', () => {
    const commande = [
      { id: 7, nom: 'Colle C2 25 kg', unite: 'SAC', quantite: 10 },
      { id: 8, nom: 'Carrelage 60x60', unite: 'M2', quantite: 24 },
    ];

    it('keeps only order lines that exist and flags doubtful quantities', () => {
      const r = parseBonLivraison(
        {
          lisible: true,
          numeroBL: 'BL-55',
          fournisseur: 'Point P',
          lignes: [
            { libelle: 'Colle C2', quantite: 8, unite: 'sac', ligneId: 7, confiance: 0.9 },
            { libelle: 'Croisillons 3 mm', quantite: 2, unite: null, ligneId: 99, confiance: 0.8 },
            { libelle: 'Carrelage', quantite: null, unite: 'm2', ligneId: 8, confiance: 0.9 },
            { libelle: '   ', quantite: 1, unite: null, ligneId: null, confiance: 1 },
          ],
        },
        commande,
      );
      expect(r.numeroBL).toBe('BL-55');
      expect(r.lignes).toEqual([
        {
          libelle: 'Colle C2',
          quantite: 8,
          unite: 'sac',
          ligneId: 7,
          confiance: 0.9,
          douteux: false,
        },
        {
          libelle: 'Croisillons 3 mm',
          quantite: 2,
          unite: null,
          ligneId: null,
          confiance: 0.8,
          douteux: false,
        },
        {
          libelle: 'Carrelage',
          quantite: null,
          unite: 'm2',
          ligneId: 8,
          confiance: 0.9,
          douteux: true,
        },
      ]);
      expect(r.avertissement).toBeNull();
    });

    it('warns when no article was read', () => {
      expect(parseBonLivraison({ lisible: false, lignes: [] }, commande).avertissement).toMatch(
        /peu lisible/,
      );
    });
  });
});
