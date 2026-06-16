import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { MemberStatus, ClinicRole, AuditAction, AuditActorType, AuditEntityType } from '@prisma/client';
import { ValidationException, NotFoundException } from '../../core/exceptions/domain.exception';
import { AuditRepository } from '../audit/audit.repository';
import * as crypto from 'crypto';
import { RedisService } from '../../core/redis/redis.service';
import { ClinicContextGuard } from '../../core/guards/clinic-context.guard';

@Injectable()
export class GovernanceService {
  constructor(
    private prisma: PrismaService,
    private auditRepository: AuditRepository,
    private redisService: RedisService,
  ) {}

  // ─── 1. Staff Invite ───────────────────────────────────────────────────────
  async inviteMember(clinicId: string, payload: { email: string; role: ClinicRole }, inviterId: string) {
    const existingMember = await this.prisma.clinicMember.findFirst({
      where: { clinicId, user: { email: payload.email } },
    });
    if (existingMember?.status === 'ACTIVE') {
      throw new ValidationException('Target is already active within this clinic.');
    }

    return this.prisma.$transaction(async (tx) => {
      let targetUser = await tx.user.findUnique({ where: { email: payload.email } });
      if (!targetUser) {
        targetUser = await tx.user.create({
          data: {
            email: payload.email,
            phone: `INV_${Date.now()}`,
            firstName: 'Pending',
            lastName: 'Member',
            passwordHash: 'PND_' + Date.now(),
          },
        });
      }
      return tx.clinicMember.create({
        data: { clinicId, userId: targetUser.id, role: payload.role, status: MemberStatus.INVITED },
      });
    });
  }

  // ─── 2. Accept Invite (INVITED → ACCEPTED) ────────────────────────────────
  async acceptInvite(memberId: string, clinicId: string) {
    const member = await this.prisma.clinicMember.findUnique({ where: { id: memberId, clinicId } });
    if (!member || member.status !== MemberStatus.INVITED) {
      throw new ValidationException('Member must be in INVITED state to accept.');
    }
    return this.prisma.clinicMember.update({
      where: { id: member.id },
      data: { status: MemberStatus.ACCEPTED },
    });
  }

  // ─── 3. Activate Member (ACCEPTED → ACTIVE) ───────────────────────────────
  async activateMember(memberId: string, clinicId: string, activeUserId: string) {
    const member = await this.prisma.clinicMember.findUnique({ where: { id: memberId, clinicId } });
    if (!member || member.status !== MemberStatus.ACCEPTED) {
      throw new ValidationException('Member must be ACCEPTED before activation.');
    }
    return this.prisma.clinicMember.update({
      where: { id: member.id },
      data: { status: MemberStatus.ACTIVE, joinedAt: new Date() },
    });
  }

  // ─── 4. Revoke Member (ACTIVE → REVOKED) ──────────────────────────────────
  async revokeMember(memberId: string, clinicId: string, revokedByUserId: string) {
    const member = await this.prisma.clinicMember.findUnique({ where: { id: memberId, clinicId } });
    if (!member) throw new NotFoundException('Staff member not found.');
    if (member.status !== MemberStatus.ACTIVE) {
      throw new ValidationException('Only ACTIVE members can be revoked.');
    }
    const updatedMember = await this.prisma.clinicMember.update({
      where: { id: member.id },
      data: { status: MemberStatus.REVOKED },
    });

    await this.redisService.deleteCache(
      ClinicContextGuard.cacheKey(member.userId, clinicId)
    );

    return updatedMember;
  }

  // ─── 5. Full staff matrix (GET /governance/staff) ─────────────────────────
  async getStaffMatrix(clinicId: string) {
    const members = await this.prisma.clinicMember.findMany({
      where: { clinicId },
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return members.map((m) => ({
      id: m.id,
      name: `${m.user.firstName} ${m.user.lastName}`.trim(),
      email: m.user.email,
      role: m.role,
      status: m.status,
      invitedAt: m.createdAt.toISOString(),
      acceptedAt: m.joinedAt?.toISOString() ?? null,
      activatedAt: m.joinedAt?.toISOString() ?? null,
    }));
  }

  // ─── 6. Start impersonation session (30-min TTL) ──────────────────────────
  // ALLOWED_CATEGORIES mirrors the frontend dropdown — server owns the truth
  private static readonly ALLOWED_CATEGORIES = [
    'Critical Bug Investigation',
    'Data Integrity Audit',
    'Customer Support Escalation',
    'Billing Dispute Resolution',
    'Security Incident Response',
    'Onboarding Assistance',
    'Other (specify below)',
  ] as const;

  async startImpersonation(adminId: string, clinicId: string, reason: string) {
    // ── Defense-in-depth: validate even if ValidationPipe somehow skipped ──
    const trimmed = (reason ?? '').trim();

    if (!trimmed) {
      throw new ValidationException('Impersonation reason is required and cannot be blank.');
    }
    if (trimmed.length < 10) {
      throw new ValidationException('Impersonation reason must be at least 10 characters.');
    }

    // Reason must start with an allowed category prefix (format: "[Category] detail")
    const hasValidCategory = GovernanceService.ALLOWED_CATEGORIES.some(
      (cat) => trimmed.startsWith(`[${cat}]`) || trimmed === cat
    );
    if (!hasValidCategory) {
      throw new ValidationException(
        `Impersonation reason must start with an approved category. Allowed: ${GovernanceService.ALLOWED_CATEGORIES.join(', ')}`
      );
    }

    // Verify the target clinic exists and is active before creating any session
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { id: true, name: true, status: true },
    });
    if (!clinic) {
      throw new NotFoundException(`Target clinic not found: ${clinicId}`);
    }
    if (clinic.status !== 'ACTIVE') {
      throw new ValidationException(`Cannot impersonate a clinic that is not ACTIVE. Current status: ${clinic.status}`);
    }

    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30-min TTL

    const session = await this.prisma.adminSession.create({
      data: {
        adminUserId: adminId,
        tokenHash: crypto.randomBytes(32).toString('hex'),
        expiresAt,
        ipAddress: 'logged-by-gateway',
        userAgent: 'governance-impersonation',
      },
    });

    // ── Explicit AuditLog write (double coverage: interceptor also writes) ──
    // The interceptor captures the HTTP context; this write captures clinical context
    // (clinicId, reason, TTL) which the interceptor cannot resolve for ADMIN routes.
    await this.auditRepository.create({
      clinicId,
      actorId: adminId,
      actorType: AuditActorType.ADMIN_USER,
      actorRole: 'SUPER_ADMIN',
      action: AuditAction.ADMIN_IMPERSONATION_STARTED,
      entityType: AuditEntityType.CLINIC,
      entityId: clinicId,
      before: null,
      after: { clinicName: clinic.name, clinicStatus: clinic.status },
      metadata: {
        reason: trimmed,
        sessionId: session.id,
        expiresAt: expiresAt.toISOString(),
        adminId,
        clinicId,
        clinicName: clinic.name,
      },
    });

    return {
      sessionId: session.id,
      expiresAt: session.expiresAt.toISOString(),
      clinicId,
      clinicName: clinic.name,
      message: 'Impersonation session created. TTL: 30 minutes.',
    };
  }

  // ─── 7. Risk Explorer / Audit log (GET /governance/audits) ───────────────
  async getRiskExplorer(clinicId: string) {
    const logs = await this.prisma.auditLog.findMany({
      where: { clinicId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const SEVERITY: Record<string, string> = {
      ADMIN_IMPERSONATION_STARTED: 'CRITICAL',
      MEMBER_INVITED: 'HIGH',
      APPOINTMENT_CANCELLED: 'MEDIUM',
    };

    return logs.map((log) => ({
      id: log.id,
      event: log.action,
      severity: SEVERITY[log.action] ?? 'LOW',
      actor: (log.metadata as any)?.actorName ?? 'System',
      timestamp: log.createdAt.toISOString(),
      metadata: log.metadata,
    }));
  }

  // ─── 8. Governance summary panel ──────────────────────────────────────────
  async getGovernanceSummary(clinicId: string) {
    const [pendingInvites, activeStaff, criticalAnomalies, activeSessions] = await Promise.all([
      this.prisma.clinicMember.findMany({
        where: { clinicId, status: MemberStatus.INVITED },
        include: { user: { select: { email: true } } },
      }),
      this.prisma.clinicMember.count({ where: { clinicId, status: MemberStatus.ACTIVE } }),
      this.prisma.auditLog.findMany({
        where: { clinicId, action: { in: [AuditAction.ADMIN_IMPERSONATION_STARTED] } },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.auditLog.count({
        where: {
          clinicId,
          action: AuditAction.ADMIN_IMPERSONATION_STARTED,
          createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
        },
      }),
    ]);

    return {
      metrics: { activeStaff, pendingInvites: pendingInvites.length },
      pendingInvitesDetails: pendingInvites.map((i) => ({ id: i.id, email: i.user?.email, role: i.role })),
      criticalEventsRanked: criticalAnomalies,
      impersonationActive: activeSessions > 0,
      accessHealth: pendingInvites.length > 5 ? 'WARNING' : 'HEALTHY',
    };
  }

  // ─── 8b. Platform-wide audit (GET /super-admin/audit) ────────────────────
  // No clinicId filter — Super Admin sees all events across all clinics
  async getPlatformAudit() {
    const logs = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const SEVERITY: Record<string, string> = {
      ADMIN_IMPERSONATION_STARTED: 'CRITICAL',
      MEMBER_INVITED: 'HIGH',
      APPOINTMENT_CANCELLED: 'MEDIUM',
    };

    return logs.map((log) => ({
      id: log.id,
      event: log.action,
      severity: SEVERITY[log.action] ?? 'LOW',
      actor: (log.metadata as any)?.actorName ?? 'System',
      timestamp: log.createdAt.toISOString(),
      metadata: log.metadata,
    }));
  }

  // ─── 9. Clinic expansion matrix (GET /super-admin/clinics) ───────────────
  async getExpansionMatrix() {
    const clinics = await this.prisma.clinic.findMany({
      include: {
        pilot: {
          select: { status: true, startDate: true, revenueRecovered: true, appointmentsRecovered: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return clinics.map((c) => {
      const pilot = c.pilot;
      const recoveredRevenue = pilot ? Number(pilot.revenueRecovered || 0) : 0;

      let onboardingState = 'OFFLINE_BINDER';
      if (pilot?.status === 'ACTIVE') onboardingState = 'PILOT_READY';
      if (pilot?.status === 'CONVERTED') onboardingState = 'LIVE';
      if (pilot?.status === 'CHURNED') onboardingState = 'CHURN_RISK';

      let renewalRisk: 'LOW' | 'MEDIUM' | 'HIGH' = 'LOW';
      if (!pilot || Number(pilot.appointmentsRecovered ?? 0) < 2) renewalRisk = 'HIGH';
      else if (Number(pilot.appointmentsRecovered ?? 0) < 5) renewalRisk = 'MEDIUM';

      return {
        id: c.id,
        name: c.name,
        onboardingState,
        billingStatus: c.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED',
        recoveredRevenue,
        renewalRisk,
      };
    });
  }
}
