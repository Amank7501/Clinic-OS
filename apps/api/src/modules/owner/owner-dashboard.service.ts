import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { InvoiceStatus, AdjustmentType, FollowUpStatus } from '@prisma/client';

@Injectable()
export class OwnerDashboardService {
  constructor(private prisma: PrismaService) {}

  // 1. Leakage Detection Matrix natively analyzing missing closures 
  async getLeakageIndicators(clinicId: string) {
    const abandonedBillingReadyCount = await this.prisma.consultation.count({
      where: {
        clinicId,
        status: 'COMPLETED',
        appointment: {
          invoices: { none: {} }
        }
      }
    });

    const now = new Date();
    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: {
        clinicId,
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] },
        outstandingAmount: { gt: 0 }
      },
      select: { createdAt: true, outstandingAmount: true }
    });

    const unpaidAging = {
      '0_7_days': { count: 0, amount: 0 },
      '8_30_days': { count: 0, amount: 0 },
      '30_plus_days': { count: 0, amount: 0 }
    };

    unpaidInvoices.forEach(inv => {
      const daysOld = Math.floor((now.getTime() - inv.createdAt.getTime()) / (1000 * 3600 * 24));
      const amt = Number(inv.outstandingAmount);
      if (daysOld <= 7) {
        unpaidAging['0_7_days'].count++;
        unpaidAging['0_7_days'].amount += amt;
      } else if (daysOld <= 30) {
        unpaidAging['8_30_days'].count++;
        unpaidAging['8_30_days'].amount += amt;
      } else {
        unpaidAging['30_plus_days'].count++;
        unpaidAging['30_plus_days'].amount += amt;
      }
    });

    const waivers = await this.prisma.invoiceAdjustment.aggregate({
      where: {
        clinicId,
        type: { in: [AdjustmentType.STAFF_COURTESY, AdjustmentType.CORRECTION] }
      },
      _count: { id: true },
      _sum: { amount: true }
    });

    return {
      abandonedBillingReady: abandonedBillingReadyCount,
      unpaidAging,
      highWaiverPatterns: {
        count: waivers._count.id || 0,
        leakedValue: waivers._sum.amount ? Number(waivers._sum.amount) : 0
      }
    };
  }

  // 2. Lost Revenue Alert Aggregator 
  async getLostRevenueAlert(clinicId: string) {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const waiversThisWeek = await this.prisma.invoiceAdjustment.aggregate({
      where: { clinicId, type: AdjustmentType.STAFF_COURTESY, createdAt: { gte: oneWeekAgo } },
      _sum: { amount: true }
    });
    
    // Explicit baseline fallback for abandoned consultations
    const abandonedThisWeek = await this.prisma.consultation.count({
      where: { clinicId, status: 'COMPLETED', createdAt: { gte: oneWeekAgo }, appointment: { invoices: { none: {} } } }
    });

    const waiverAmount = Number(waiversThisWeek._sum.amount) || 0;
    // Approximating 500 flat generic value strictly representing lost standard fees
    const lostAmount = waiverAmount + (abandonedThisWeek * 500); 

    return { 
      lostThisWeek: lostAmount, 
      waiversValue: waiverAmount, 
      abandonedCount: abandonedThisWeek,
      alertMessage: `₹${lostAmount} functionally leaked this week.` 
    };
  }

  // 3. Drill-Down Visibility leveraging Audit Context explicitly 
  async getWaiverDrillDown(clinicId: string) {
     return this.prisma.invoiceAdjustment.findMany({
       where: { clinicId, type: AdjustmentType.STAFF_COURTESY },
       include: {
         invoice: { include: { appointment: { include: { patient: { select: { id: true, fullName: true, phone: true } } } } } }
       },
       orderBy: { createdAt: 'desc' }
     }).then(waivers => waivers.map(w => ({
       amount: Number(w.amount),
       approvedBy: w.approvedBy,
       reason: w.reason,
       timestamp: w.createdAt,
       patient: w.invoice.appointment.patient.fullName,
       flow: w.invoice.appointment.type
     })));
  }

  // 4. Revenue Recovery Visibility
  async getRecoveryVisibility(clinicId: string) {
    const payments = await this.prisma.payment.findMany({
       where: { clinicId, status: 'COMPLETED' },
       include: { invoice: { select: { createdAt: true } } }
    });
    
    let overdueRecovered = 0;
    payments.forEach(p => {
       if (p.paidAt) {
         const invoiceAgeAtPayment = Math.floor((p.paidAt.getTime() - p.invoice.createdAt.getTime()) / (1000 * 3600 * 24));
         // Definition of overdue recovery securely mapped to 7 days
         if (invoiceAgeAtPayment > 7) {
           overdueRecovered += Number(p.amount);
         }
       }
    });

    // We can also extract follow-up generated invoicing strictly safely checking appointment origins
    return { overdueInvoicesRecovered: overdueRecovered };
  }

  // 5. MUST_CALL Escalation
  async getMustCallEscalations(clinicId: string) {
    const now = new Date();
    const twentyFourHrsAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

    const escalations = await this.prisma.followUp.findMany({
      where: {
        clinicId,
        status: FollowUpStatus.SCHEDULED,
        scheduledFor: { lte: now } // structurally overdue
      },
      include: { patient: { select: { id: true, fullName: true, phone: true } } }
    });

    return escalations.map(esc => ({
      id: esc.id,
      patient: esc.patient,
      scheduledFor: esc.scheduledFor,
      overdueHrs: Math.floor((now.getTime() - esc.scheduledFor.getTime()) / (1000 * 3600)),
      redEscalation: esc.scheduledFor < twentyFourHrsAgo, 
      notes: esc.notes,
      
      // Corrected Core Owner Accountability Tracking
      unclaimed: !esc.assignedTo, // Visually surfaces bystander effect 
      assignedReceptionist: esc.assignedTo, // Ownership lies with Recovery Team 
      callbackOutcomeHistory: esc.outcomeHistory ? esc.outcomeHistory : [] // Functional snapshot of attempts/outcomes mapped implicitly
    }));
  }

  // ─── UNIFIED METRICS AGGREGATOR (powers GET /owner/metrics) ─────────────────
  async getOwnerMetrics(clinicId: string) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // 1. Revenue recovered this month (payments collected this calendar month)
    const recoveredPayments = await this.prisma.payment.aggregate({
      where: { clinicId, status: 'COMPLETED', paidAt: { gte: startOfMonth } },
      _sum: { amount: true },
    });
    const recoveredThisMonth = Number(recoveredPayments._sum.amount || 0);

    // 2. Follow-ups converted this month
    const followUpsConverted = await this.prisma.followUp.count({
      where: { clinicId, status: 'COMPLETED', updatedAt: { gte: startOfMonth } },
    });

    // 3. Prior-outstanding dues that received a payment this month
    const duesIntercepted = await this.prisma.invoice.count({
      where: {
        clinicId,
        status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] },
        createdAt: { lt: startOfMonth },
        payments: { some: { paidAt: { gte: startOfMonth } } },
      },
    });

    // 4. Leakage signals
    const abandonedReady = await this.prisma.consultation.count({
      where: { clinicId, status: 'COMPLETED', appointment: { invoices: { none: {} } } },
    });

    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: { clinicId, status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID] }, outstandingAmount: { gt: 0 } },
      select: { outstandingAmount: true, createdAt: true },
    });
    const unpaidAging = unpaidInvoices
      .filter(i => Math.floor((now.getTime() - i.createdAt.getTime()) / 86400000) > 30)
      .reduce((sum, i) => sum + Number(i.outstandingAmount), 0);

    const courtesyWaivers = await this.prisma.invoiceAdjustment.aggregate({
      where: { clinicId, type: { in: [AdjustmentType.STAFF_COURTESY, AdjustmentType.CORRECTION] } },
      _sum: { amount: true },
    });
    const courtesyOveruseAmount = Number(courtesyWaivers._sum.amount || 0);

    // 5a. Explicit MUST_CALL follow-ups still in SCHEDULED state (highest priority escalations).
    //     These were explicitly tagged by the doctor at completion time.
    const mustCallUnresolved = await this.prisma.followUp.count({
      where: {
        clinicId,
        status: FollowUpStatus.SCHEDULED,
        notes: { startsWith: 'MUST_CALL' },
      },
    });

    // 5b. All overdue SCHEDULED follow-ups (broader leakage signal)
    const overdueFollowUps = await this.prisma.followUp.count({
      where: { clinicId, status: FollowUpStatus.SCHEDULED, scheduledFor: { lte: now } },
    });

    // 6. Receptionist recovery leaderboard (DB-backed, no hardcoded names)
    const leaderboardRaw = await this.prisma.payment.groupBy({
      by: ['collectedById'],
      where: { clinicId, status: 'COMPLETED', paidAt: { gte: startOfMonth }, collectedById: { not: null } },
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 5,
    });

    const collectorIds = leaderboardRaw.map(r => r.collectedById).filter(Boolean) as string[];
    const collectors = await this.prisma.user.findMany({
      where: { id: { in: collectorIds } },
      select: { id: true, firstName: true, lastName: true },
    });
    const collectorMap = new Map(collectors.map(c => [c.id, `${c.firstName} ${c.lastName}`]));

    const receptionistLeaderboard = leaderboardRaw.map(r => ({
      id: r.collectedById ?? 'unknown',
      name: collectorMap.get(r.collectedById ?? '') ?? 'Unknown',
      recoveredAmount: Number(r._sum.amount || 0),
      mustCallsCleared: r._count.id,
    }));

    // 7. Audit events — waivers, corrections, impersonations from audit log
    const auditLogs = await this.prisma.auditLog.findMany({
      where: { clinicId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const SEVERITY_MAP: Record<string, string> = {
      ADMIN_IMPERSONATION_STARTED: 'HIGH',
      MEMBER_INVITED: 'MEDIUM',
      INVOICE_CREATED: 'LOW',
      PAYMENT_RECORDED: 'LOW',
      APPOINTMENT_CANCELLED: 'MEDIUM',
    };

    const TYPE_MAP: Record<string, string> = {
      ADMIN_IMPERSONATION_STARTED: 'IMPERSONATION',
      MEMBER_INVITED: 'CORRECTION',
      APPOINTMENT_CANCELLED: 'MUST_CALL_IGNORE',
    };

    const auditEvents = auditLogs.map(log => ({
      id: log.id,
      type: TYPE_MAP[log.action] ?? 'WAIVER',
      who: (log.metadata as any)?.actorName ?? 'System',
      why: (log.metadata as any)?.reason ?? log.action.replace(/_/g, ' '),
      when: log.createdAt.toISOString(),
      severity: SEVERITY_MAP[log.action] ?? 'LOW',
    }));

    return {
      founderROI: { recoveredThisMonth, followUpsConverted, duesIntercepted },
      leakage: { abandonedReady, consultsWithoutInvoice: abandonedReady, unpaidAging, courtesyOveruseAmount },
      accountability: { mustCallUnresolved, receptionistLeaderboard },
      auditEvents,
    };
  }
}

