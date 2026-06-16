import { Controller, Get } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole } from '@prisma/client';

@Controller('notifications')
@Roles(ClinicRole.ADMIN, ClinicRole.RECEPTIONIST, ClinicRole.CLINIC_OWNER, ClinicRole.DOCTOR)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  /**
   * GET /notifications
   * Returns role-scoped, clinic-scoped operational notifications for the current user.
   * Derived from real DB state — no separate notification table needed.
   */
  @Get()
  async getNotifications(
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.notificationsService.getForUser(user.userId, clinicId);
  }
}
