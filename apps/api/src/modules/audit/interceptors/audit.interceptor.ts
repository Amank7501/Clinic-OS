import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditRepository } from '../audit.repository';
import { AUDIT_KEY, AuditConfig } from '../decorators/audit.decorator';
import { sanitizeSnapshot } from '../utils/sanitize-snapshot';
import { AuditActorType } from '@prisma/client';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private auditRepository: AuditRepository,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const auditConfig = this.reflector.get<AuditConfig>(AUDIT_KEY, context.getHandler());
    
    if (!auditConfig) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    
    // Tap execution ensures DB records emit strictly upon API Success.
    return next.handle().pipe(
      tap({
        next: async (result) => {
          const clinicContext = request.clinicContext;
          const user = request.user;
          const payloadSnapshot = request.body;
          
          const rawResponseData = result?.data || result; // Fallback supporting TransformInterceptor wrapping

          let entityId = 'UNKNOWN';
          if (auditConfig.entityIdExtractor && rawResponseData) {
            try {
              entityId = auditConfig.entityIdExtractor(rawResponseData);
            } catch (e) {
              console.warn('AuditExtractor failure:', e);
            }
          }

          let actorType: AuditActorType = 'SYSTEM';
          let actorRole = 'SYSTEM';
          let actorId = 'SYSTEM';
          let clinicId = null;

          if (user) {
            actorId = user.userId;
            actorType = clinicContext ? 'USER' : 'ADMIN_USER';
            actorRole = clinicContext ? clinicContext.role : 'SUPER_ADMIN';
            clinicId = clinicContext ? request.headers['x-clinic-id'] : null;
          }

          try {
            await this.auditRepository.create({
              clinicId,
              actorId,
              actorType,
              actorRole,
              action: auditConfig.action,
              entityType: auditConfig.entityType,
              entityId,
              before: null, 
              after: sanitizeSnapshot(payloadSnapshot), 
              ipAddress: request.ip,
              userAgent: request.headers['user-agent'],
              metadata: { 
                method: request.method, 
                url: request.url,
                responseSnapshot: sanitizeSnapshot(rawResponseData) 
              }
            });
          } catch(e) {
            console.error('CRITICAL: Audit log emission failed:', e);
          }
        }
      })
    );
  }
}
