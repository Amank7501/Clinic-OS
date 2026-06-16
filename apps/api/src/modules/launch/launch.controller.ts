import { Controller, Post, Get, Param, Body } from '@nestjs/common';
import { LaunchService } from './launch.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole, IncidentSeverity } from '@prisma/client';

export class UpdateReadinessDto {
  emergencyBinderReady?: boolean;
  fallbackSyncTested?: boolean;
  inviteLifecycleDone?: boolean;
  staffTrained?: boolean;
  paymentFlowTested?: boolean;
}

export class DeclareIncidentDto {
  severity: IncidentSeverity;
  title: string;
  description: string;
  blastRadius: string;
}

@Controller('launch')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER)
export class LaunchController {
  constructor(private readonly launchService: LaunchService) {}

  @Post('champion/:memberId')
  async assignClinicChampion(
    @Param('memberId') memberId: string,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.assignClinicChampion(clinicId, memberId);
  }

  @Post('readiness')
  async updateReadiness(
    @Body() dto: UpdateReadinessDto,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.updateReadiness(clinicId, dto);
  }

  @Post('go-live')
  async activateGoLive(@ClinicCtx() clinicId: string) {
    return this.launchService.activateGoLive(clinicId);
  }

  @Post('sync-back')
  async startSyncBack(
    @Body('paperRecordsCount') paperRecordsCount: number,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any
  ) {
    return this.launchService.startSyncBack(clinicId, user.userId, paperRecordsCount);
  }

  @Post('sync-back/:id/verify')
  async completeSyncBack(
    @Param('id') syncId: string,
    @Body('notes') notes: string,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.completeSyncBack(syncId, clinicId, notes);
  }

  @Post('incidents')
  async declareIncident(
    @Body() dto: DeclareIncidentDto,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.declareIncident(clinicId, dto);
  }

  @Post('incidents/:id/close')
  async closeIncident(
    @Param('id') incidentId: string,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.closeIncident(incidentId, clinicId);
  }

  @Post('incidents/:id/postmortem')
  async submitPostmortem(
    @Param('id') incidentId: string,
    @Body() payload: any,
    @ClinicCtx() clinicId: string
  ) {
    return this.launchService.submitPostmortem(incidentId, clinicId, payload);
  }

  @Get('panel')
  async getLaunchPanel(@ClinicCtx() clinicId: string) {
    return this.launchService.getLaunchPanel(clinicId);
  }
}
