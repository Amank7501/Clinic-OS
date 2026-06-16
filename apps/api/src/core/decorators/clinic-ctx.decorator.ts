import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthorizationException } from '../exceptions/domain.exception';

// Ensures physical extraction of exactly validated clinic headers.
export const ClinicCtx = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const clinicId = request.headers['x-clinic-id'];

    if (!clinicId) {
      throw new AuthorizationException('SYSTEM_ERROR: Active Clinic Context Missing from Request Context');
    }

    return clinicId as string;
  },
);
