import { createParamDecorator, ExecutionContext, BadRequestException } from '@nestjs/common';

export const ClinicContext = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const clinicId = request.headers['x-clinic-id'];
    if (!clinicId) {
      throw new BadRequestException('x-clinic-id header is required');
    }
    return clinicId;
  },
);
