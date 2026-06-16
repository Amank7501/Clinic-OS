import { SetMetadata } from '@nestjs/common';
import { AuditAction, AuditEntityType } from '@prisma/client';

export interface AuditConfig {
  action: AuditAction;
  entityType: AuditEntityType;
  entityIdExtractor?: (result: any) => string;
}

export const AUDIT_KEY = 'audit';

/**
 * @Audit can be called in two forms:
 *   1. Object form: @Audit({ action, entityType, entityIdExtractor? })
 *      → Use for critical paths (impersonation) where entityId extraction is needed.
 *   2. Shorthand: @Audit(AuditAction.X, AuditEntityType.Y)
 *      → Backward-compat form used across all standard CRUD controllers.
 */
export const Audit = (
  configOrAction: AuditConfig | AuditAction,
  entityType?: AuditEntityType,
): MethodDecorator => {
  const config: AuditConfig =
    typeof configOrAction === 'object' && 'action' in configOrAction
      ? configOrAction
      : { action: configOrAction as AuditAction, entityType: entityType! };

  return SetMetadata(AUDIT_KEY, config);
};
