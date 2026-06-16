import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ClinicRole } from '@prisma/client';

export interface ClinicNotification {
  key: string;        // stable ID for dedup + read tracking (based on source record)
  type: string;       // determines icon + color on frontend
  title: string;
  body: string;
  href: string;       // navigation target on click
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  createdAt: string;
}

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async getForUser(userId: string, clinicId: string): Promise<ClinicNotification[]> {
    const member = await this.prisma.clinicMember.findUnique({
      where: { userId_clinicId: { userId, clinicId } },
      select: { role: true },
    });
    if (!member) return [];

    let notifs: ClinicNotification[] = [];

    if (member.role === ClinicRole.RECEPTIONIST || member.role === ClinicRole.ADMIN) {
      notifs = await this.receptionistNotifs(clinicId, userId);
    } else if (member.role === ClinicRole.DOCTOR) {
      notifs = await this.doctorNotifs(clinicId, userId);
    } else if (member.role === ClinicRole.CLINIC_OWNER) {
      const [rec, own] = await Promise.all([
        this.receptionistNotifs(clinicId, userId),
        this.ownerNotifs(clinicId),
      ]);
      notifs = [...own, ...rec];
    }

    return notifs
      .sort((a, b) => {
        const order = { HIGH: 0, MEDIUM: 1, LOW: 2 };
        if (order[a.urgency] !== order[b.urgency]) return order[a.urgency] - order[b.urgency];
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 25);
  }

  // ─── RECEPTIONIST ────────────────────────────────────────────────────────────
  private async receptionistNotifs(clinicId: string, userId: string): Promise<ClinicNotification[]> {
    const notifs: ClinicNotification[] = [];
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);

    // 1. Unresolved MUST_CALL follow-ups (mine or unclaimed)
    const mustCalls = await this.prisma.followUp.findMany({
      where: {
        clinicId,
        status: 'SCHEDULED',
        notes: { startsWith: 'MUST_CALL' },
        OR: [{ assignedTo: userId }, { assignedTo: null }],
      },
      include: { patient: { select: { fullName: true } } },
      take: 10,
    });
    for (const fu of mustCalls) {
      notifs.push({
        key: `must-call-${fu.id}`,
        type: 'MUST_CALL',
        title: 'MUST_CALL — Urgent',
        body: `${fu.patient.fullName} — ${fu.notes?.replace(/^MUST_CALL:\s*/, '') || 'Urgent callback required'}`,
        href: '/receptionist/recovery',
        urgency: 'HIGH',
        createdAt: fu.createdAt.toISOString(),
      });
    }

    // 2. Completed consultations today with no invoice (billing pending)
    const noBilling = await this.prisma.consultation.findMany({
      where: {
        clinicId,
        status: 'COMPLETED',
        updatedAt: { gte: todayStart },
        appointment: { invoices: { none: {} } },
      },
      include: { appointment: { include: { patient: { select: { fullName: true } } } } },
      take: 10,
    });
    for (const c of noBilling) {
      notifs.push({
        key: `billing-pending-${c.appointmentId}`,
        type: 'BILLING_PENDING',
        title: 'Billing Pending',
        body: `${c.appointment.patient.fullName} — Consultation done, invoice not generated`,
        href: '/receptionist/billing',
        urgency: 'HIGH',
        createdAt: c.updatedAt.toISOString(),
      });
    }

    // 3. Today's patients with unpaid dues (patient returned with outstanding balance)
    const todayQueue = await this.prisma.queueEntry.findMany({
      where: { clinicId, queueDate: { gte: todayStart } },
      include: {
        appointment: {
          select: {
            patientId: true,
            patient: {
              select: {
                fullName: true,
                invoices: {
                  where: { status: { in: ['ISSUED', 'PARTIALLY_PAID'] }, outstandingAmount: { gt: 0 } },
                  select: { outstandingAmount: true },
                },
              },
            },
          },
        },
      },
      take: 30,
    });

    const seenPatients = new Set<string>();
    for (const q of todayQueue) {
      const p = q.appointment.patient;
      const dues = p.invoices.reduce((s, i) => s + Number(i.outstandingAmount), 0);
      if (dues > 0 && !seenPatients.has(q.appointment.patientId)) {
        seenPatients.add(q.appointment.patientId);
        notifs.push({
          key: `unpaid-dues-${q.id}`,
          type: 'UNPAID_DUES',
          title: 'Outstanding Dues — Patient Arrived',
          body: `${p.fullName} has ₹${dues.toFixed(0)} unpaid — collect before checkout`,
          href: '/receptionist/billing',
          urgency: 'MEDIUM',
          createdAt: q.checkedInAt?.toISOString() ?? q.createdAt.toISOString(),
        });
      }
    }

    // 4. Follow-up return detection (checked in today + has open follow-up)
    const todayPatientIds = [...new Set(todayQueue.map(q => q.appointment.patientId))];
    if (todayPatientIds.length > 0) {
      const fuReturns = await this.prisma.followUp.findMany({
        where: { clinicId, patientId: { in: todayPatientIds }, status: 'SCHEDULED' },
        include: { patient: { select: { fullName: true } } },
        take: 10,
      });
      for (const fu of fuReturns) {
        if (!fu.notes?.startsWith('MUST_CALL')) {
          notifs.push({
            key: `followup-return-${fu.id}`,
            type: 'FOLLOWUP_RETURN',
            title: 'Follow-Up Return',
            body: `${fu.patient.fullName} returned for their scheduled follow-up`,
            href: '/receptionist/queue',
            urgency: 'MEDIUM',
            createdAt: fu.createdAt.toISOString(),
          });
        }
      }
    }

    return notifs;
  }

  // ─── DOCTOR ──────────────────────────────────────────────────────────────────
  private async doctorNotifs(clinicId: string, userId: string): Promise<ClinicNotification[]> {
    const notifs: ClinicNotification[] = [];
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    // 1. My queue entries today: WAITING or IN_ROOM
    const readyPatients = await this.prisma.queueEntry.findMany({
      where: {
        clinicId,
        queueDate: { gte: todayStart },
        status: { in: ['WAITING', 'IN_ROOM'] },
        appointment: { doctorId: userId },
      },
      include: { appointment: { include: { patient: { select: { fullName: true } } } } },
      orderBy: { position: 'asc' },
      take: 5,
    });
    for (const q of readyPatients) {
      notifs.push({
        key: `patient-ready-${q.id}`,
        type: 'PATIENT_READY',
        title: q.status === 'IN_ROOM' ? 'Patient In Room' : 'Patient Waiting',
        body: `${q.appointment.patient.fullName} — Token #${q.tokenNumber}`,
        href: `/doctor/consultation/${q.id}`,
        urgency: q.status === 'IN_ROOM' ? 'HIGH' : 'MEDIUM',
        createdAt: q.checkedInAt?.toISOString() ?? q.createdAt.toISOString(),
      });
    }

    // 2. My overdue SCHEDULED follow-ups
    const overdue = await this.prisma.followUp.findMany({
      where: { clinicId, doctorId: userId, status: 'SCHEDULED', scheduledFor: { lt: now } },
      include: { patient: { select: { fullName: true } } },
      orderBy: { scheduledFor: 'asc' },
      take: 5,
    });
    for (const fu of overdue) {
      const isMustCall = fu.notes?.startsWith('MUST_CALL');
      notifs.push({
        key: `overdue-fu-${fu.id}`,
        type: isMustCall ? 'MUST_CALL' : 'FOLLOWUP_OVERDUE',
        title: isMustCall ? 'MUST_CALL — Overdue' : 'Follow-Up Overdue',
        body: `${fu.patient.fullName} — Due ${new Date(fu.scheduledFor).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`,
        href: '/doctor/followups',
        urgency: isMustCall ? 'HIGH' : 'MEDIUM',
        createdAt: fu.createdAt.toISOString(),
      });
    }

    // 3. My MUST_CALL follow-ups with recent outcome logged by receptionist
    const recentOutcomes = await this.prisma.followUp.findMany({
      where: {
        clinicId,
        doctorId: userId,
        notes: { startsWith: 'MUST_CALL' },
        updatedAt: { gte: twoHoursAgo },
        NOT: { outcomeHistory: null },
      },
      include: { patient: { select: { fullName: true } } },
      take: 5,
    });
    for (const fu of recentOutcomes) {
      const history = (fu.outcomeHistory as any[]) ?? [];
      const latest = history[history.length - 1];
      if (latest) {
        notifs.push({
          key: `outcome-update-${fu.id}-${history.length}`,
          type: 'OUTCOME_UPDATE',
          title: 'MUST_CALL Outcome Logged',
          body: `${fu.patient.fullName} — Reception logged: ${latest.outcome}`,
          href: '/doctor/followups',
          urgency: 'LOW',
          createdAt: latest.timestamp ?? fu.updatedAt.toISOString(),
        });
      }
    }

    return notifs;
  }

  // ─── OWNER ───────────────────────────────────────────────────────────────────
  private async ownerNotifs(clinicId: string): Promise<ClinicNotification[]> {
    const notifs: ClinicNotification[] = [];
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // 1. MUST_CALL follow-ups explicitly unresolved
    const mustCallCount = await this.prisma.followUp.count({
      where: { clinicId, status: 'SCHEDULED', notes: { startsWith: 'MUST_CALL' } },
    });
    if (mustCallCount > 0) {
      notifs.push({
        key: `owner-must-call-${clinicId}`,
        type: 'MUST_CALL',
        title: `${mustCallCount} MUST_CALL Unresolved`,
        body: 'Active escalations in recovery pipeline not yet cleared by reception',
        href: '/owner/dashboard',
        urgency: mustCallCount >= 3 ? 'HIGH' : 'MEDIUM',
        createdAt: now.toISOString(),
      });
    }

    // 2. Completed consultations with no invoice (revenue leakage)
    const noInvoiceCount = await this.prisma.consultation.count({
      where: { clinicId, status: 'COMPLETED', appointment: { invoices: { none: {} } } },
    });
    if (noInvoiceCount > 0) {
      notifs.push({
        key: `owner-no-invoice-${clinicId}`,
        type: 'BILLING_PENDING',
        title: `${noInvoiceCount} Consult${noInvoiceCount > 1 ? 's' : ''} Without Invoice`,
        body: 'Completed consultations missing invoice — active revenue leakage',
        href: '/owner/dashboard',
        urgency: 'HIGH',
        createdAt: now.toISOString(),
      });
    }

    // 3. Large unpaid aging (30+ days)
    const agingInvoices = await this.prisma.invoice.findMany({
      where: {
        clinicId,
        status: { in: ['ISSUED', 'PARTIALLY_PAID'] },
        outstandingAmount: { gt: 0 },
        createdAt: { lt: thirtyDaysAgo },
      },
      select: { outstandingAmount: true },
    });
    if (agingInvoices.length > 0) {
      const total = agingInvoices.reduce((s, i) => s + Number(i.outstandingAmount), 0);
      notifs.push({
        key: `owner-aging-${clinicId}`,
        type: 'UNPAID_AGING',
        title: `₹${total.toFixed(0)} Aging (30+ Days)`,
        body: `${agingInvoices.length} invoice${agingInvoices.length > 1 ? 's' : ''} unpaid for over a month`,
        href: '/owner/dashboard',
        urgency: 'MEDIUM',
        createdAt: now.toISOString(),
      });
    }

    // 4. High courtesy waiver usage this week
    const waiverTotal = await this.prisma.invoiceAdjustment.aggregate({
      where: { clinicId, type: 'STAFF_COURTESY', createdAt: { gte: sevenDaysAgo } },
      _sum: { amount: true },
    });
    const waiverAmt = Number(waiverTotal._sum.amount || 0);
    if (waiverAmt > 2000) {
      notifs.push({
        key: `owner-waivers-${clinicId}`,
        type: 'WAIVER_RISK',
        title: 'Waiver Abuse Risk',
        body: `₹${waiverAmt.toFixed(0)} in staff courtesy waivers applied this week`,
        href: '/owner/dashboard',
        urgency: 'MEDIUM',
        createdAt: now.toISOString(),
      });
    }

    // 5. High-severity audit events (impersonation, etc.)
    const criticalAudit = await this.prisma.auditLog.findMany({
      where: { clinicId, action: 'ADMIN_IMPERSONATION_STARTED', createdAt: { gte: sevenDaysAgo } },
      take: 3,
    });
    for (const log of criticalAudit) {
      notifs.push({
        key: `audit-${log.id}`,
        type: 'SECURITY_ALERT',
        title: 'Security Alert — Impersonation',
        body: `Admin impersonation session was started. Review immediately.`,
        href: '/owner/dashboard',
        urgency: 'HIGH',
        createdAt: log.createdAt.toISOString(),
      });
    }

    return notifs;
  }
}
