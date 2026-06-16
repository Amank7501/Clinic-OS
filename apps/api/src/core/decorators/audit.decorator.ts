import { SetMetadata } from '@nestjs/common';

export interface AuditConfig {
  action: string;
  entityType: string;
  entityIdExtractor?: (result: any) => string;
}

/**
 * @Audit can be called in two forms:
 *   1. Object form: @Audit({ action, entityType, entityIdExtractor? })
 *      → Use for critical paths (impersonation) where entityId extraction is needed.
 *   2. Shorthand: @Audit('ACTION_NAME', 'ENTITY_TYPE')
 *      → Backward-compat form used across all standard CRUD controllers.
 */
export const Audit = (
  configOrAction: AuditConfig | string,
  entityType?: string,
): MethodDecorator => {
  const config: AuditConfig =
    typeof configOrAction === 'object' && 'action' in configOrAction
      ? configOrAction
      : { action: configOrAction as string, entityType: entityType! };

  return SetMetadata('audit', config);
};
