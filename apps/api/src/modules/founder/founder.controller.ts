import { Controller, Post, Get, Param, Body } from '@nestjs/common';
import { FounderService } from './founder.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole } from '@prisma/client';

export class QualifyPilotDto {
  ownerWillingROI: boolean;
  hasChampion: boolean;
  opdSizeValid: boolean;
  leakageAdmitted: boolean;
  freeForeverExpected: boolean;
}

export class InjectReferralDto {
  referredName: string;
  referredContact: string;
  notes?: string;
  waiveSetupFee: boolean;
}

@Controller('founder')
@Roles(ClinicRole.ADMIN) // Explicitly bounded natively tightly gracefully explicitly to system operators securely.
export class FounderController {
  constructor(private readonly founderService: FounderService) {}

  @Get('demo-script')
  getDemoScript() {
    return this.founderService.getDemoWorkflow();
  }

  @Post('pilots/:clinicId/qualify')
  async qualifyPilot(
    @Param('clinicId') clinicId: string,
    @Body() dto: QualifyPilotDto
  ) {
    return this.founderService.qualifyPilot(clinicId, dto);
  }

  @Get('pilots/:clinicId/proof')
  async getPilotProof(@Param('clinicId') clinicId: string) {
    return this.founderService.getPilotProof(clinicId);
  }

  @Post('pilots/:clinicId/roi-report')
  async generateRoiReport(@Param('clinicId') clinicId: string) {
    return this.founderService.generateRoiReport(clinicId);
  }

  @Post('referrals')
  async injectReferral(
    @ClinicCtx() sourceClinicId: string,
    @Body() dto: InjectReferralDto
  ) {
    return this.founderService.injectReferral(sourceClinicId, dto);
  }

  @Get('dashboard')
  async getFounderDashboard() {
    return this.founderService.getFounderDashboard();
  }

  @Get('clinics')
  async getClinicsList() {
    return this.founderService.getClinicsList();
  }

  @Get('clinics/:clinicId/inspection')
  async getClinicInspection(@Param('clinicId') clinicId: string) {
    return this.founderService.getClinicInspection(clinicId);
  }
}
