import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { ClinicRole } from '@prisma/client';
import { AuthorizationException } from '../exceptions/domain.exception';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const requiredRoles = this.reflector.getAllAndOverride<ClinicRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true; // No explicit role required
    }

    const { clinicContext } = context.switchToHttp().getRequest();

    if (!clinicContext) {
      throw new AuthorizationException('This action requires a specific clinic role, but no Clinic Context was provided.');
    }

    // Explicit Role Check based on Phase 2 mapping
    if (!requiredRoles.includes(clinicContext.role)) {
      throw new AuthorizationException(`Operation forbidden. Requires one of the following roles: ${requiredRoles.join(', ')}`);
    }

    return true;
  }
}
