import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private reflector: Reflector, private auditRepo: AuditRepository) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const auditMeta = this.reflector.get<{action: string, entityType: string}>('audit', context.getHandler());
    if (!auditMeta) return next.handle();

    const req = context.switchToHttp().getRequest();
    const user = req.user;
    const clinicId = req.headers['x-clinic-id'];

    return next.handle().pipe(
      tap((data) => {
        if (user && clinicId) {
          this.auditRepo.log({
            clinicId: clinicId,
            actorId: user.userId,
            actorType: user.roles?.includes('SUPER_ADMIN') ? 'SYSTEM' : 'USER',
            actorRole: user.roles?.[0] || 'UNKNOWN',
            action: auditMeta.action as any,
            entityType: auditMeta.entityType as any,
            entityId: data?.data?.id || req.params?.id || 'N/A'
          }).catch(err => console.error('Audit core fault boundary', err));
        }
      })
    );
  }
}
