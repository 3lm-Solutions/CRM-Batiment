import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { type Env } from '../config/env.validation';
import { SessionValidator } from './auth/session-validator.service';
import { AllExceptionsFilter } from './filters/all-exceptions.filter';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { DecimalSerializerInterceptor } from './interceptors/decimal-serializer.interceptor';
import { IdempotencyInterceptor } from './interceptors/idempotency.interceptor';
import { SuiviEvenementsService } from './events/suivi-evenements.service';
import { TachesDeFondInterceptor } from './events/taches-de-fond.interceptor';
import { ReferenceService } from './references/reference.service';

/**
 * Cross-cutting infrastructure, registered once for the whole app.
 *
 * Request pipeline:
 *   request-context middleware (configureApp) → ThrottlerGuard → JwtAuthGuard → RolesGuard
 *   → IdempotencyInterceptor (only with an Idempotency-Key header) → ValidationPipe → controller
 *   → DecimalSerializerInterceptor
 *   → TachesDeFondInterceptor (waits for the notifications, audit, push started by the request)
 *   → AllExceptionsFilter (on any error)
 */
@Global()
@Module({
  imports: [
    // Global rate limit per IP; auth endpoints set stricter limits with @Throttle().
    // Disabled in tests, which fire many requests in a few milliseconds.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }],
      skipIf: () => process.env.NODE_ENV === 'test',
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- ms-style string (« 7d ») typed as StringValue by @nestjs/jwt
          expiresIn: config.get('JWT_EXPIRES_IN', { infer: true }) as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  providers: [
    ReferenceService,
    SessionValidator,
    // Order matters: rate limit, then authentication, then authorization
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // 16/11: outermost, so it keeps the answer exactly as sent (Decimals already converted)
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    { provide: APP_INTERCEPTOR, useClass: DecimalSerializerInterceptor },
    // 07/12: innermost; the side jobs of the request (events) finish before the answer leaves
    { provide: APP_INTERCEPTOR, useClass: TachesDeFondInterceptor },
    SuiviEvenementsService,
  ],
  exports: [ReferenceService, SessionValidator],
})
export class CommonModule {}
