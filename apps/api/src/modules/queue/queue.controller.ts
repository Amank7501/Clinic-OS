import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { QueueService } from './queue.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole } from '@prisma/client';

@Controller('queue')
export class QueueController {
  constructor(private readonly queueService: QueueService) {}

  /**
   * GET /queue?clinicId=...&doctorId=...&today=true
   * Primary endpoint consumed by the frontend useDoctorData and useReceptionistData hooks.
   * Replaces the old /queue/today path — supports optional doctorId filter.
   */
  @Get()
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  async getQueue(
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
    @Query('doctorId') queryDoctorId?: string,
  ) {
    const doctorId = user.role === ClinicRole.DOCTOR ? user.userId : queryDoctorId;
    return this.queueService.getFilteredQueue(clinicId, doctorId);
  }

  /**
   * GET /queue/today — kept for backward compat
   */
  @Get('today')
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  async getTodayQueue(@ClinicCtx() clinicId: string) {
    return this.queueService.getFilteredQueue(clinicId, undefined);
  }

  /**
   * POST /queue/:queueId/vitals
   * Resolves queueId -> patientId and records vitals.
   * Frontend saveVitalsMutation calls this path.
   */
  @Post(':queueId/vitals')
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST)
  async recordVitals(
    @Param('queueId') queueId: string,
    @Body() body: any,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.queueService.recordVitalsFromQueue(queueId, clinicId, user.userId, body);
  }
}
