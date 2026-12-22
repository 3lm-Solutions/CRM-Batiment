import { describe, expect, it } from 'vitest';
import { isPhone, isSiret, isTvaIntracom } from './validation';

describe('contrôles des formulaires', () => {
  it('téléphone : français ou étranger, 8 à 15 chiffres', () => {
    expect(isPhone('06 12 34 56 78')).toBe(true);
    expect(isPhone('+33 6 12 34 56 78')).toBe(true);
    expect(isPhone('+216 22 123 456')).toBe(true);
    expect(isPhone('1234')).toBe(false);
    expect(isPhone('06 12 AB 56 78')).toBe(false);
    expect(isPhone('<script>')).toBe(false);
  });

  it('SIRET : 14 chiffres, espaces et points acceptés', () => {
    expect(isSiret('731 620 316 00422')).toBe(true);
    expect(isSiret('73162031600422')).toBe(true);
    expect(isSiret('7316203160042')).toBe(false);
    expect(isSiret("1' OR '1'='1")).toBe(false);
  });

  it('TVA : la clé française est vérifiée', () => {
    expect(isTvaIntracom('FR56731620316')).toBe(true);
    expect(isTvaIntracom('FR57731620316')).toBe(false); // wrong key
    expect(isTvaIntracom('BE0123456789')).toBe(true);
    expect(isTvaIntracom('XX')).toBe(false);
  });
});
