import { CallHandler, ExecutionContext } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { lastValueFrom, of, throwError } from 'rxjs';
import { SuiviEvenementsService } from './suivi-evenements.service';
import { attendreTachesDeFond, avecSuivi, nouveauSuivi, suivre } from './taches-de-fond';
import { TachesDeFondInterceptor } from './taches-de-fond.interceptor';

/** On Vercel nothing runs after the answer: the side jobs of a request must end before it. */
describe('Tâches de fond (Vercel)', () => {
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const contexteHttp = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ method: 'POST', originalUrl: '/api/v1/test' }) }),
  } as unknown as ExecutionContext;

  function emetteurSuivi() {
    const events = new EventEmitter2();
    new SuiviEvenementsService(events).onModuleInit();
    return events;
  }

  it('attend aussi les tâches lancées par une autre tâche', async () => {
    const ordre: string[] = [];
    const suivi = nouveauSuivi();
    avecSuivi(suivi, () => {
      suivre(
        pause(10).then(() => {
          ordre.push('notification');
          suivre(
            pause(10).then(() => ordre.push('push')),
            () => undefined,
          );
        }),
        () => undefined,
      );
    });
    await expect(attendreTachesDeFond(suivi)).resolves.toBe(true);
    expect(ordre).toEqual(['notification', 'push']);
  });

  it('rend la main après la durée maximale si une tâche reste bloquée', async () => {
    const suivi = nouveauSuivi();
    avecSuivi(suivi, () => suivre(new Promise(() => undefined), () => undefined));
    await expect(attendreTachesDeFond(suivi, 30)).resolves.toBe(false);
  });

  it('une tâche en erreur ne fait pas échouer la requête et est signalée', async () => {
    const erreurs: unknown[] = [];
    const suivi = nouveauSuivi();
    avecSuivi(suivi, () => suivre(Promise.reject(new Error('push KO')), (e) => erreurs.push(e)));
    await expect(attendreTachesDeFond(suivi)).resolves.toBe(true);
    expect(erreurs).toHaveLength(1);
  });

  it("emit() garde son retour et fait attendre l'écouteur par la réponse", async () => {
    const events = emetteurSuivi();
    const ordre: string[] = [];
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- écouteur async voulu : emitAsync l’attend
    events.on('devis.signe', async () => {
      await pause(20);
      ordre.push('notification créée');
    });
    const intercepteur = new TachesDeFondInterceptor();
    const controleur: CallHandler = {
      handle: () => {
        expect(events.emit('devis.signe', { id: 1 })).toBe(true);
        expect(events.emit('sans.ecouteur')).toBe(false);
        return of({ ok: true });
      },
    };
    const reponse = await lastValueFrom(intercepteur.intercept(contexteHttp, controleur));
    ordre.push('réponse envoyée');
    expect(reponse).toEqual({ ok: true });
    expect(ordre).toEqual(['notification créée', 'réponse envoyée']);
  });

  it('attend aussi les tâches quand la requête se termine par une erreur', async () => {
    const events = emetteurSuivi();
    let fini = false;
    // eslint-disable-next-line @typescript-eslint/no-misused-promises -- écouteur async voulu : emitAsync l’attend
    events.on('sav.cree', async () => {
      await pause(10);
      fini = true;
    });
    const intercepteur = new TachesDeFondInterceptor();
    const controleur: CallHandler = {
      handle: () => {
        events.emit('sav.cree', {});
        return throwError(() => new Error('refusé'));
      },
    };
    await expect(lastValueFrom(intercepteur.intercept(contexteHttp, controleur))).rejects.toThrow(
      'refusé',
    );
    expect(fini).toBe(true);
  });

  it('hors requête (tâche planifiée), emit() lance l’écouteur sans rien attendre', () => {
    const events = emetteurSuivi();
    const ecouteur = jest.fn().mockResolvedValue(undefined);
    events.on('assurance.statut', ecouteur);
    expect(events.emit('assurance.statut', { id: 3 })).toBe(true);
    expect(ecouteur).toHaveBeenCalledWith({ id: 3 });
  });
});
