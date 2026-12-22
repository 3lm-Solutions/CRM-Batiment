import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { STATUS_CODES } from 'node:http';
import type { ApiErrorResponse } from '../../shared';
import { Prisma } from '../../generated/prisma/client';
import type { AppRequest } from '../auth/auth-user.interface';

interface HttpError {
  status: number;
  message: string | string[];
  code?: string;
  details?: unknown;
}

/**
 * Turns ANY thrown error into the standard ApiErrorResponse shape.
 *
 * Main gain vs the old project: Prisma errors no longer become opaque 500s.
 *   P2002 unique constraint   -> 409 DUPLICATE
 *   P2003 foreign key (Restrict) -> 409 RESOURCE_IN_USE  (e.g. deleting a material used in a quote)
 *   P2025 record not found    -> 404 NOT_FOUND
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<AppRequest>();
    const response = http.getResponse<Response>();

    const { status, message, code, details } = toHttpError(exception);

    const body: ApiErrorResponse = {
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message,
      ...(code ? { code } : {}),
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
      requestId: request.requestId,
      ...(details !== undefined ? { details } : {}),
    };

    if (exception instanceof Prisma.PrismaClientValidationError) {
      // Not the user's fault: a DTO let through a value the database refuses → to fix in the code
      this.logger.warn(
        `${request.method} ${request.originalUrl} [${request.requestId ?? '-'}] valeur refusée par Prisma : ${exception.message.split('\n').pop() ?? ''}`,
      );
    }
    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} [${request.requestId ?? '-'}]`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json(body);
  }
}

/** Pure mapping function — exported so it can be unit-tested without HTTP. */
export function toHttpError(exception: unknown): HttpError {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const res = exception.getResponse();
    if (typeof res === 'string') return { status, message: frenchFrameworkMessage(status, res) };

    const { message, code, details } = res as {
      message?: string | string[];
      code?: string;
      details?: unknown;
    };
    return {
      status,
      message: frenchFrameworkMessage(status, message ?? exception.message),
      code,
      ...(details !== undefined ? { details } : {}),
    };
  }

  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    return fromPrismaError(exception);
  }

  // A value that passed the DTO but that Prisma refuses (e.g. a date without time sent straight
  // to a DateTime column): the request is wrong, not the server. Logged as a bug to fix.
  if (exception instanceof Prisma.PrismaClientValidationError) {
    return {
      status: HttpStatus.BAD_REQUEST,
      message: 'Une valeur envoyée n’a pas le bon format (date, nombre…). Vérifiez le formulaire.',
      code: 'DONNEES_INVALIDES',
    };
  }

  // Express body parser (body too large, bad JSON, wrong charset): a 4xx meant for the client
  const parseur = exception as { type?: unknown; status?: unknown; expose?: unknown } | null;
  if (
    parseur &&
    typeof parseur.type === 'string' &&
    parseur.type.startsWith('entity.') &&
    typeof parseur.status === 'number' &&
    parseur.status >= 400 &&
    parseur.status < 500
  ) {
    const status = parseur.status;
    return {
      status,
      message: frenchFrameworkMessage(status, (exception as Error).message ?? ''),
      code: status === 413 ? 'CORPS_TROP_GROS' : 'REQUETE_INVALIDE',
    };
  }

  // Unknown error: never leak internals to the client (they are logged with the request id)
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message:
      'Une erreur inattendue s’est produite. Réessayez ; si cela continue, contactez le support.',
    code: 'INTERNAL_ERROR',
  };
}

/**
 * Messages written by NestJS / Express / the throttler themselves are in English
 * ("ThrottlerException: Too Many Requests", "Cannot GET /x", "Validation failed (numeric string
 * is expected)"…): the user gets a French sentence instead. Our own messages are untouched.
 */
export function frenchFrameworkMessage(
  status: number,
  message: string | string[],
): string | string[] {
  if (Array.isArray(message)) return message;
  if (status === 429)
    return 'Trop de demandes en peu de temps. Patientez une minute puis réessayez.';
  if (status === 413) return 'Fichier ou données trop volumineux.';
  if (/^Cannot (GET|POST|PUT|PATCH|DELETE) /.test(message)) return 'Adresse introuvable.';
  if (/^Validation failed \((numeric|boolean|uuid|enum)/.test(message))
    return 'Identifiant ou paramètre invalide dans l’adresse.';
  if (/^Unexpected token|JSON/.test(message) && status === 400)
    return 'Données envoyées illisibles (format JSON invalide).';
  if (message === 'Unauthorized') return 'Authentification requise.';
  if (message === 'Forbidden' || message === 'Forbidden resource')
    return 'Vous n’avez pas les droits pour cette action.';
  if (message === 'Not Found') return 'Ressource introuvable.';
  if (message === 'Bad Request') return 'Requête invalide.';
  return message;
}

/** Unique columns users can hit, in plain French (P2002). */
const CHAMPS_UNIQUES: Record<string, string> = {
  email: 'Cet email est déjà utilisé.',
  siret: 'Ce SIRET est déjà utilisé.',
  tvaIntracom: 'Ce numéro de TVA est déjà utilisé.',
  reference: 'Cette référence est déjà utilisée.',
  numero: 'Ce numéro est déjà utilisé.',
  code: 'Ce code est déjà utilisé.',
  telephone: 'Ce numéro de téléphone est déjà utilisé.',
  nom: 'Ce nom est déjà utilisé.',
  libelle: 'Ce libellé est déjà utilisé.',
};

function fromPrismaError(error: Prisma.PrismaClientKnownRequestError): HttpError {
  switch (error.code) {
    case 'P2002': {
      const target = error.meta?.target;
      const fields = Array.isArray(target)
        ? target.map(String)
        : typeof target === 'string'
          ? target.split(/[_,\s]+/)
          : [];
      // The user sees the field in plain French, never a column or index name
      const champ = fields.map((f) => CHAMPS_UNIQUES[f]).find(Boolean);
      return {
        status: HttpStatus.CONFLICT,
        message: champ ?? 'Un enregistrement avec cette valeur existe déjà.',
        code: 'DUPLICATE',
      };
    }
    case 'P2003':
      return {
        status: HttpStatus.CONFLICT,
        message:
          'Opération impossible : cet élément est utilisé ailleurs. Désactivez-le plutôt que de le supprimer.',
        code: 'RESOURCE_IN_USE',
      };
    case 'P2025':
      return { status: HttpStatus.NOT_FOUND, message: 'Ressource introuvable.', code: 'NOT_FOUND' };
    // 28/10: the code expects a table / column the database does not have yet (migration not run)
    case 'P2021':
    case 'P2022':
      // In production the users can do nothing about it: no command in the message (logged)
      return process.env.NODE_ENV === 'production'
        ? {
            status: HttpStatus.SERVICE_UNAVAILABLE,
            message:
              'Service momentanément indisponible (mise à jour en cours). Réessayez dans quelques minutes.',
            code: 'BASE_PAS_A_JOUR',
          }
        : {
            status: HttpStatus.INTERNAL_SERVER_ERROR,
            message:
              'Base de données pas à jour : lancez « pnpm db:deploy » dans le dossier backend, puis redémarrez.',
            code: 'BASE_PAS_A_JOUR',
          };
    case 'P2000':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Une valeur est trop longue.',
        code: 'VALUE_TOO_LONG',
      };
    default:
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Erreur de base de données',
        code: `DB_${error.code}`,
      };
  }
}
