import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Side jobs started by a request (notifications, audit entries, phone push…) that must finish
 * BEFORE its answer is sent.
 *
 * Why: on Vercel the function is stopped as soon as the answer leaves. Work left running in the
 * background was sometimes cut, with no error (the forgotten-password email of 07/12 had the
 * same cause). Every request gets its own list (AsyncLocalStorage, opened by
 * TachesDeFondInterceptor); the event emitter adds each listener's promise to it, and the
 * interceptor waits for the list before answering.
 *
 * Outside a request (scheduled tasks, websockets) there is no list: the job simply runs, as before.
 */
export type Suivi = { taches: Promise<unknown>[] };

const stockage = new AsyncLocalStorage<Suivi>();

/** Longest wait for the side jobs of one request (a stuck job must not block the answer). */
export const ATTENTE_MAX_MS = 8000;

export function nouveauSuivi(): Suivi {
  return { taches: [] };
}

/** Runs `fn` with `suivi` as the current list: every side job started inside joins it. */
export function avecSuivi<T>(suivi: Suivi, fn: () => T): T {
  return stockage.run(suivi, fn);
}

/** Adds a side job to the current request; never rejects (an error goes to `onErreur`). */
export function suivre(tache: Promise<unknown>, onErreur: (e: unknown) => void): void {
  const sure = tache.catch(onErreur);
  stockage.getStore()?.taches.push(sure);
}

/**
 * Waits for every job of `suivi`, including those started by another job (a notification that
 * sends a push), at most `max` ms. Answers false if time ran out.
 */
export async function attendreTachesDeFond(suivi: Suivi, max = ATTENTE_MAX_MS): Promise<boolean> {
  const limite = Date.now() + max;
  let faites = 0;
  while (faites < suivi.taches.length) {
    const lot = suivi.taches.slice(faites);
    faites = suivi.taches.length;
    const reste = limite - Date.now();
    if (reste <= 0) return false;
    let minuteur: NodeJS.Timeout | undefined;
    const fini = await Promise.race([
      Promise.all(lot).then(() => true),
      new Promise<false>((resolve) => {
        minuteur = setTimeout(() => resolve(false), reste);
      }),
    ]);
    clearTimeout(minuteur);
    if (!fini) return false;
  }
  return true;
}
