import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { catchError, concatMap, from, Observable } from 'rxjs';
import {
  attendreTachesDeFond,
  ATTENTE_MAX_MS,
  avecSuivi,
  nouveauSuivi,
  type Suivi,
} from './taches-de-fond';

/**
 * Opens the list of side jobs of the request, runs the controller inside it, and before the
 * answer (or the error) leaves, waits for those jobs (notifications, audit, push): on Vercel
 * nothing runs after the answer. See taches-de-fond.ts.
 */
@Injectable()
export class TachesDeFondInterceptor implements NestInterceptor {
  private readonly logger = new Logger(TachesDeFondInterceptor.name);

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const suivi = nouveauSuivi();
    const attendre = () => this.attendre(suivi, ctx);
    return new Observable<unknown>((abonne) =>
      // The controller runs when next.handle() is subscribed: inside the list of this request
      avecSuivi(suivi, () =>
        next
          .handle()
          .pipe(
            concatMap((valeur) => from(attendre().then(() => valeur))),
            catchError((erreur: unknown) =>
              from(
                attendre().then(() => {
                  throw erreur;
                }),
              ),
            ),
          )
          .subscribe(abonne),
      ),
    );
  }

  private async attendre(suivi: Suivi, ctx: ExecutionContext) {
    if (await attendreTachesDeFond(suivi)) return;
    const req = ctx.switchToHttp().getRequest<{ method?: string; originalUrl?: string }>();
    this.logger.warn(
      `Tâches de fond non terminées après ${ATTENTE_MAX_MS} ms : ${req.method} ${req.originalUrl}`,
    );
  }
}
