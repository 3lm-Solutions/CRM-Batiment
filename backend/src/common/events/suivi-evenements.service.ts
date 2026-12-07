import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { suivre } from './taches-de-fond';

/**
 * Makes `events.emit(...)` (used by every module) track its listeners: each listener's promise
 * joins the side jobs of the current request, which the answer waits for (see taches-de-fond.ts).
 *
 * The modules keep calling `emit` as before; only its inside changes here, in one place.
 * Listeners must not use `{ async: true }` any more, or their promise would not be returned.
 */
@Injectable()
export class SuiviEvenementsService implements OnModuleInit {
  private readonly logger = new Logger('Evenements');

  constructor(private readonly events: EventEmitter2) {}

  onModuleInit() {
    const emitAsync = this.events.emitAsync.bind(this.events);
    const listenerCount = this.events.listenerCount.bind(this.events);
    this.events.emit = ((event: string | symbol | (string | symbol)[], ...valeurs: unknown[]) => {
      const nom = Array.isArray(event) ? event.join('.') : String(event);
      suivre(emitAsync(event, ...valeurs), (erreur) =>
        this.logger.error(
          `Événement « ${nom} » : un traitement a échoué`,
          erreur instanceof Error ? erreur.stack : String(erreur),
        ),
      );
      return listenerCount(event as string) > 0;
    }) as EventEmitter2['emit'];
  }
}
