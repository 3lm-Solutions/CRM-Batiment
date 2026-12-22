import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { BusinessException } from '../exceptions/business.exception';
import { frenchFrameworkMessage, toHttpError } from './all-exceptions.filter';

const prismaError = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('db error', { code, clientVersion: 'test', meta });

describe('toHttpError', () => {
  it('keeps Nest HTTP exceptions', () => {
    expect(toHttpError(new ForbiddenException('Non'))).toMatchObject({
      status: 403,
      message: 'Non',
    });
    expect(toHttpError(new NotFoundException()).status).toBe(404);
  });

  it('keeps the business code', () => {
    expect(toHttpError(new BusinessException('DEVIS_SANS_LIGNES', 'Pas de lignes'))).toEqual({
      status: 422,
      message: 'Pas de lignes',
      code: 'DEVIS_SANS_LIGNES',
    });
  });

  it('maps a unique violation to 409 DUPLICATE, with the field in plain French', () => {
    const err = toHttpError(prismaError('P2002', { target: ['companyId', 'reference'] }));
    expect(err).toMatchObject({ status: 409, code: 'DUPLICATE' });
    expect(err.message).toBe('Cette référence est déjà utilisée.');
    expect(toHttpError(prismaError('P2002', { target: ['email'] })).message).toBe(
      'Cet email est déjà utilisé.',
    );
    // unknown column: no technical name shown to the user
    const inconnu = toHttpError(prismaError('P2002', { target: ['companyId', 'xyz_col'] }));
    expect(inconnu.message).toBe('Un enregistrement avec cette valeur existe déjà.');
    expect(inconnu.message).not.toContain('xyz_col');
  });

  it('turns a value Prisma refuses (bad date, wrong type) into a 400, not a 500', () => {
    const err = toHttpError(
      new Prisma.PrismaClientValidationError('Invalid value for argument `date`', {
        clientVersion: 'test',
      }),
    );
    expect(err).toMatchObject({ status: 400, code: 'DONNEES_INVALIDES' });
    expect(err.message).not.toMatch(/argument|Prisma/);
  });

  it('does not tell production users to run a command', () => {
    const avant = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const err = toHttpError(prismaError('P2022'));
      expect(err).toMatchObject({ status: 503, code: 'BASE_PAS_A_JOUR' });
      expect(err.message).not.toMatch(/pnpm/);
    } finally {
      process.env.NODE_ENV = avant;
    }
  });

  it('maps a foreign-key violation (Restrict) to 409 RESOURCE_IN_USE', () => {
    expect(toHttpError(prismaError('P2003'))).toMatchObject({
      status: 409,
      code: 'RESOURCE_IN_USE',
    });
  });

  it('maps record-not-found to 404', () => {
    expect(toHttpError(prismaError('P2025'))).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(toHttpError(prismaError('P2022'))).toMatchObject({
      status: 500,
      code: 'BASE_PAS_A_JOUR',
    });
  });

  it('keeps the 413 of a body that is too large (Express body parser), in French', () => {
    const trop = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
      expose: true,
    });
    expect(toHttpError(trop)).toMatchObject({ status: 413, code: 'CORPS_TROP_GROS' });
    expect(toHttpError(trop).message).toMatch(/volumineux/);
  });

  it('hides unknown errors behind a generic 500', () => {
    const err = toHttpError(new Error('secret stack detail'));
    expect(err).toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
    expect(err.message).toBe(
      'Une erreur inattendue s’est produite. Réessayez ; si cela continue, contactez le support.',
    );
    expect(JSON.stringify(err)).not.toContain('secret');
  });

  it('translates English messages written by the framework', () => {
    expect(frenchFrameworkMessage(429, 'ThrottlerException: Too Many Requests')).toMatch(
      /Trop de demandes/,
    );
    expect(frenchFrameworkMessage(404, 'Cannot GET /api/v1/nope')).toBe('Adresse introuvable.');
    expect(frenchFrameworkMessage(400, 'Validation failed (numeric string is expected)')).toMatch(
      /Identifiant/,
    );
    expect(frenchFrameworkMessage(422, 'Pas de lignes')).toBe('Pas de lignes');
  });
});
