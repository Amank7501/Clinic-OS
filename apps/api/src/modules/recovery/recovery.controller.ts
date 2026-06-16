import { Controller, Post, Param, Body, Get } from '@nestjs/common';
import { RecoveryService } from './recovery.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';
import { Audit } from '../../core/decorators/audit.decorator';
import { RecordOutcomeDto } from './dto/recovery.dto';

// Central Recovery Architecture explicitly handling operational executions 
@Controller('recovery/follow-ups')
@Roles(ClinicRole.ADMIN, ClinicRole.RECEPTIONIST, ClinicRole.CLINIC_OWNER, ClinicRole.DOCTOR)
export class RecoveryController {
  constructor(private readonly recoveryService: RecoveryService) {}

  @Get('doctor')
  async getDoctorFollowUps(@ClinicCtx() clinicId: string, @CurrentUser() user: any) {
    return this.recoveryService.getDoctorFollowUps(user.userId, clinicId);
  }

  @Get('tasks')
  async getRecoveryTasks(@ClinicCtx() clinicId: string) {
    return this.recoveryService.getRecoveryTasks(clinicId);
  }

  @Post(':id/claim')
  @Audit(AuditAction.FOLLOW_UP_SCHEDULED, AuditEntityType.FOLLOW_UP)
  async claimFollowUp(
    @Param('id') followUpId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any
  ) {
    return this.recoveryService.claimFollowUp(followUpId, clinicId, user.userId);
  }

  @Post(':id/outcome')
  @Audit(AuditAction.FOLLOW_UP_COMPLETED, AuditEntityType.FOLLOW_UP)
  async recordOutcome(
    @Param('id') followUpId: string,
    @Body() dto: RecordOutcomeDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any
  ) {
    return this.recoveryService.recordOutcome(followUpId, clinicId, user.userId, dto);
  }
}
