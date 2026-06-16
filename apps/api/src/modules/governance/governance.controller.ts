import { Controller, Post, Get, Body, Param, Delete } from '@nestjs/common';
import { GovernanceService } from './governance.service';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';
import { Audit } from '../../core/decorators/audit.decorator';
import { IsString, IsEnum, IsUUID, MinLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';


export class InviteMemberDto {
  @IsString() email: string;
  @IsEnum(ClinicRole) role: ClinicRole;
}

export class ImpersonateDto {
  /** The target clinic to impersonate into — must be a valid UUID */
  @IsUUID('4', { message: 'clinicId must be a valid UUID.' })
  clinicId: string;

  /** Mandatory reason — cannot be whitespace-only, minimum 10 real characters */
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(10, { message: 'Impersonation reason must be at least 10 characters.' })
  @Matches(/\S/, { message: 'Impersonation reason cannot be blank or whitespace-only.' })
  reason: string;
}

// ─── Clinic-scoped governance (OWNER role) ──────────────────────────────────
@Controller('governance')
@Roles(ClinicRole.CLINIC_OWNER, ClinicRole.ADMIN)
export class GovernanceController {
  constructor(private readonly governanceService: GovernanceService) {}

  // ─── Staff matrix: what the frontend calls GET /governance/staff ────────
  @Get('staff')
  async getStaffMatrix(@ClinicCtx() clinicId: string) {
    return this.governanceService.getStaffMatrix(clinicId);
  }

  // ─── Security audits: what the frontend calls GET /governance/audits ────
  @Get('audits')
  async getAuditLog(@ClinicCtx() clinicId: string) {
    return this.governanceService.getRiskExplorer(clinicId);
  }

  // ─── Invite: what the frontend calls POST /governance/invite ────────────
  @Post('invite')
  @Audit(AuditAction.MEMBER_INVITED, AuditEntityType.CLINIC_MEMBER)
  async inviteMember(
    @Body() dto: InviteMemberDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.governanceService.inviteMember(clinicId, dto, user.userId);
  }

  // ─── Activate: what the frontend calls POST /governance/staff/:id/activate
  @Post('staff/:id/activate')
  @Audit(AuditAction.PATIENT_UPDATED, AuditEntityType.CLINIC)
  async activateMember(
    @Param('id') memberId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.governanceService.activateMember(memberId, clinicId, user.userId);
  }

  // ─── Revoke: what the frontend calls POST /governance/staff/:id/revoke ──
  @Post('staff/:id/revoke')
  @Audit(AuditAction.PATIENT_UPDATED, AuditEntityType.CLINIC)
  async revokeMember(
    @Param('id') memberId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.governanceService.revokeMember(memberId, clinicId, user.userId);
  }

  // ─── Legacy routes (kept for backward compat) ───────────────────────────
  @Post('members/invite')
  @Audit(AuditAction.MEMBER_INVITED, AuditEntityType.CLINIC_MEMBER)
  async inviteMemberLegacy(
    @Body() dto: InviteMemberDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.governanceService.inviteMember(clinicId, dto, user.userId);
  }

  @Post('members/invite/:id/accept')
  async acceptInvite(
    @Param('id') memberId: string,
    @Body() dto: { clinicId: string },
  ) {
    return this.governanceService.acceptInvite(memberId, dto.clinicId);
  }

  @Post('members/:id/activate')
  @Audit(AuditAction.PATIENT_UPDATED, AuditEntityType.CLINIC)
  async activateMemberLegacy(
    @Param('id') memberId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.governanceService.activateMember(memberId, clinicId, user.userId);
  }

  @Get('audit/risk-explorer')
  async getRiskExplorer(@ClinicCtx() clinicId: string) {
    return this.governanceService.getRiskExplorer(clinicId);
  }

  @Get('summary')
  async getGovernanceSummary(@ClinicCtx() clinicId: string) {
    return this.governanceService.getGovernanceSummary(clinicId);
  }
}

// ─── Super-admin impersonation (ADMIN role only) ─────────────────────────────
@Controller('super-admin')
@Roles(ClinicRole.ADMIN)
export class SuperAdminController {
  constructor(private readonly governanceService: GovernanceService) {}

  /**
   * POST /super-admin/impersonate
   * Called by the frontend when the Super Admin clicks the impersonation button
   * on the Platform Console (/super-admin page).
   */
  @Post('impersonate')
  @Audit({
    action: AuditAction.ADMIN_IMPERSONATION_STARTED,
    entityType: AuditEntityType.CLINIC,
    entityIdExtractor: (result) => result?.clinicId ?? 'UNKNOWN',
  })
  async impersonate(
    @Body() dto: ImpersonateDto,
    @CurrentUser() user: any,
  ) {
    // dto.reason and dto.clinicId are validated by ValidationPipe before this runs.
    // startImpersonation performs an additional service-layer check as a defense-in-depth measure.
    return this.governanceService.startImpersonation(
      user.userId,
      dto.clinicId,
      dto.reason, // NEVER a default — must be explicit
    );
  }

  /**
   * GET /super-admin/clinics
   * Called by the frontend useGovernanceData.useExpansionMatrix hook.
   * Returns the ClinicExpansionData[] shape the Platform Console expects.
   */
  @Get('clinics')
  async getClinicExpansionMatrix() {
    return this.governanceService.getExpansionMatrix();
  }

  /**
   * GET /super-admin/audit
   * Platform-wide audit log — no clinicId filter; accessible only to ADMIN role.
   * Used by the Super Admin Audit Explorer page (/super-admin/audit).
   */
  @Get('audit')
  async getPlatformAudit() {
    return this.governanceService.getPlatformAudit();
  }
}
