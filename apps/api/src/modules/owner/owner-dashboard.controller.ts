import { Controller, Get, Query } from '@nestjs/common';
import { OwnerDashboardService } from './owner-dashboard.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole } from '@prisma/client';

@Controller('owner/dashboard')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER)
export class OwnerDashboardController {
  constructor(private readonly dashboardService: OwnerDashboardService) {}

  @Get('leakage-indicators')
  async getLeakageIndicators(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getLeakageIndicators(clinicId);
  }

  @Get('lost-revenue-alert')
  async getLostRevenueAlert(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getLostRevenueAlert(clinicId);
  }

  @Get('waivers/drill-down')
  async getWaiverDrillDown(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getWaiverDrillDown(clinicId);
  }

  @Get('recovery-visibility')
  async getRecoveryVisibility(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getRecoveryVisibility(clinicId);
  }

  @Get('escalations')
  async getEscalations(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getMustCallEscalations(clinicId);
  }
}

// ─── Unified metrics endpoint consumed by /owner/dashboard frontend ───────────
@Controller('owner')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER)
export class OwnerMetricsController {
  constructor(private readonly dashboardService: OwnerDashboardService) {}

  /**
   * GET /owner/metrics?clinicId=...
   * Powers the /owner/dashboard frontend page.
   * Aggregates all sub-dashboard queries into the OwnerDashboardMetrics shape.
   */
  @Get('metrics')
  async getOwnerMetrics(@ClinicCtx() clinicId: string) {
    return this.dashboardService.getOwnerMetrics(clinicId);
  }
}
