import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClinicStatus } from '@prisma/client';
import { AuthorizationException } from '../exceptions/domain.exception';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

// BLOCKED_STATUSES set
const BLOCKED_STATUSES = new Set<ClinicStatus>([
  ClinicStatus.SUSPENDED,
  ClinicStatus.CANCELLED,
]);

@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Warning: some routes might bypass subscription locks intentionally (e.g. billing page).
    // This can be mapped by a @BypassSubscription() decorator if needed.
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const { clinicContext } = request;

    // If no context, subscription guard doesn't apply (e.g. user profile fetch)
    if (!clinicContext) return true;

    // READ-ONLY BYPASS: Owners strongly require visibility into history/billing during suspension.
    // Mutating actions (POST, PUT, PATCH, DELETE) are explicitly guarded against.
    if (request.method === 'GET') return true;

    if (BLOCKED_STATUSES.has(clinicContext.clinicStatus as ClinicStatus)) {
      throw new AuthorizationException(
        `Your clinic subscription status is currently ${clinicContext.clinicStatus}. Mutating and operational actions are restricted. Read-only access remains active.`
      );
    }

    return true;
  }
}
