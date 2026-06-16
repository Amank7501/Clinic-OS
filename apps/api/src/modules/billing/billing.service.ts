import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ValidationException, NotFoundException } from '../../core/exceptions/domain.exception';
import { InvoiceStatus, PaymentStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  async generateInvoice(clinicId: string, createdById: string, dto: any) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: dto.consultationId },
      include: { appointment: true }
    });

    if (!consultation || consultation.clinicId !== clinicId) {
      throw new NotFoundException('Consultation mapping completely invalid.');
    }

    let subtotal = 0;
    dto.items.forEach((item: any) => { subtotal += (item.quantity * item.unitPrice) });
    
    let totalAdjustment = 0;
    if (dto.adjustments) {
      dto.adjustments.forEach((adj: any) => { totalAdjustment += adj.amount });
    }

    const discountAmount = totalAdjustment;
    const taxAmount = 0; 
    const totalAmount = subtotal + taxAmount - discountAmount;
    
    if (totalAmount < 0) {
      throw new ValidationException('Total Invoice calculation bounds broken. Computes strictly below Zero.');
    }

    // ── RISK #2 FIX: Advisory lock before COUNT+1 serialises invoice number generation.
    // Two concurrent calls would otherwise read the same count and produce duplicate invoice numbers.
    // pg_advisory_xact_lock acquires a transaction-scoped exclusive lock keyed by a hash of the clinicId.
    // The lock is automatically released when the transaction commits or rolls back.
    const result = await this.prisma.$transaction(async (tx) => {
       await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${clinicId}))`;
       const invoiceCount = await tx.invoice.count({ where: { clinicId } }) + 1;
       const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invoiceCount).padStart(5, '0')}`;

       const invoice = await tx.invoice.create({
         data: {
           clinicId,
           patientId: consultation.patientId,
           appointmentId: consultation.appointmentId,
           invoiceNumber,
           status: InvoiceStatus.ISSUED, 
           subtotal,
           taxAmount,
           discountAmount,
           totalAmount,
           outstandingAmount: totalAmount,
           paidAmount: 0,
           createdById,
           lockedAt: new Date(), // Immediate explicitly enforced lock triggering instantly eliminating pre-payment draft vulnerability bounds naturally 
         }
       });

       await Promise.all(dto.items.map((item: any, index: number) => 
         tx.invoiceItem.create({
           data: {
             invoiceId: invoice.id,
             description: item.description,
             serviceType: item.serviceType,
             quantity: item.quantity,
             unitPrice: item.unitPrice,
             totalPrice: item.quantity * item.unitPrice,
             sortOrder: index
           }
         })
       ));

       if (dto.adjustments && dto.adjustments.length > 0) {
         await Promise.all(dto.adjustments.map((adj: any) => 
           tx.invoiceAdjustment.create({
             data: {
               clinicId,
               invoiceId: invoice.id,
               type: adj.type,
               amount: adj.amount,
               reason: adj.reason,
               approvedBy: adj.approvedBy
             }
           })
         ));
       }

       return invoice;
    });

    return result;
  }

  /**
   * Transitions a DRAFT invoice → ISSUED (locked). Idempotent on already-ISSUED invoices.
   */
  async issueInvoice(invoiceId: string, clinicId: string, issuedById: string) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId, clinicId } });
    if (!invoice) throw new NotFoundException('Invoice not found.');
    if (invoice.status !== 'DRAFT') {
      return invoice; // Already issued or paid — idempotent return
    }
    return this.prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'ISSUED', lockedAt: new Date() },
    });
  }

  async processSplitPaymentSession(invoiceId: string, clinicId: string, collectedById: string, payments: any[]) {
    return this.prisma.$transaction(async (tx) => {

      // ── RISK #1 FIX: Row-level lock prevents concurrent payment race.
      // Two parallel requests both reading outstandingAmount without this lock would
      // independently pass the overpayment check and both write, corrupting the balance.
      // SELECT FOR UPDATE serialises access to this invoice row within the transaction.
      const locked = await tx.$queryRaw<{
        id: string;
        outstandingAmount: string;
        totalAmount: string;
        paidAmount: string;
        status: string;
        clinicId: string;
      }[]>`
        SELECT id, "outstandingAmount", "totalAmount", "paidAmount", status, "clinicId"
        FROM invoices
        WHERE id = ${invoiceId}
        FOR UPDATE
      `;

      const invoice = locked[0];
      if (!invoice || invoice.clinicId !== clinicId) {
        throw new NotFoundException('Target invoice logically void.');
      }

      const newSessionSum = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
      if (newSessionSum <= 0) {
        throw new ValidationException('Payment payload bounds strictly logically void.');
      }

      // Balance validation against the freshly-locked outstanding amount
      const currentOutstanding = Number(invoice.outstandingAmount);
      if (newSessionSum > currentOutstanding) {
        throw new ValidationException(
          `Payment rejected: session total (${newSessionSum}) exceeds outstanding balance (${currentOutstanding}). Overpayment not permitted.`
        );
      }

      for (const payment of payments) {
        if (payment.idempotencyKey) {
          const existingPayment = await tx.payment.findFirst({
            where: { clinicId, invoiceId: invoice.id, idempotencyKey: payment.idempotencyKey }
          });
          if (existingPayment) {
            throw new ValidationException(`Duplicate payment request detected for key: ${payment.idempotencyKey}`);
          }
        }

        await tx.payment.create({
          data: {
            clinicId,
            invoiceId: invoice.id,
            amount: payment.amount,
            method: payment.method,
            status: PaymentStatus.COMPLETED,
            referenceNo: payment.referenceId,
            idempotencyKey: payment.idempotencyKey,
            collectedById,
            paidAt: new Date(),
            notes: payment.notes,
          },
        });
      }

      const newPaidAmount = Number(invoice.paidAmount) + newSessionSum;
      const newOutstandingAmount = Number(invoice.totalAmount) - newPaidAmount;

      let newStatus = invoice.status as string;
      if (newOutstandingAmount <= 0) {
        newStatus = InvoiceStatus.PAID;
      } else if (newPaidAmount > 0) {
        newStatus = InvoiceStatus.PARTIALLY_PAID;
      } else {
        newStatus = InvoiceStatus.ISSUED;
      }

      return tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          outstandingAmount: newOutstandingAmount,
          status: newStatus as any,
        },
      });
    });
  }

  // Explicit Amendment-Safe Path natively replacing any forbidden silent modification vulnerabilities cleanly mapping structurally 
  async appendCorrectionAdjustment(invoiceId: string, clinicId: string, doctorId: string, amount: number, reason: string, type?: string) {
     return this.prisma.$transaction(async (tx) => {
        const invoice = await tx.invoice.findUnique({ where: { id: invoiceId, clinicId }});
        if (!invoice) throw new NotFoundException('Cannot formally map targeted invoice implicitly bounds securely.');

        // 1. Physically construct native immutable adjustment boundary event
        const adjustment = await tx.invoiceAdjustment.create({
          data: {
            clinicId,
            invoiceId,
            type: (type as any) || 'CORRECTION',
            amount, // represents credit notes, debit notes, or structured reversal flows without touching base 
            reason,
            approvedBy: doctorId
          }
        });

        // 2. FINANCIAL INTEGRITY ENFORCEMENT: 
        // Original Invoice Totals, Discounts, and Items remain historically completely untouched.
        // The net recoverable calculations dynamically incorporate these adjustments externally securely.

        return adjustment;
     });
  }

  /**
   * Looks up an invoice by appointmentId — used by the billing workspace
   * which receives an appointmentId from the dashboard checkout routing.
   * Returns the same rich shape as getInvoiceDetails.
   */
  async getInvoiceByAppointment(appointmentId: string, clinicId: string) {
    let invoice = await this.prisma.invoice.findFirst({
      where: { appointmentId, clinicId },
      include: {
        items: true,
        adjustments: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { createdAt: 'asc' } },
        patient: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!invoice) {
      // Lazy-create DRAFT invoice to support smooth Receptionist Checkout flow
      const consultation = await this.prisma.consultation.findUnique({
        where: { appointmentId }
      });

      if (!consultation) {
        throw new NotFoundException('Cannot generate invoice without a completed consultation.');
      }

      invoice = await this.prisma.$transaction(async (tx) => {
        // Lock both the clinic (for invoice numbering) and the appointment (to prevent duplicate invoices)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${clinicId}))`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${appointmentId}))`;

        // Double check inside transaction to ensure no concurrent request created it
        let existingInvoice = await tx.invoice.findFirst({
          where: { appointmentId, clinicId },
          include: {
            items: true,
            adjustments: { orderBy: { createdAt: 'asc' } },
            payments: { orderBy: { createdAt: 'asc' } },
            patient: { select: { fullName: true } },
          },
          orderBy: { createdAt: 'desc' },
        });

        if (existingInvoice) {
          return existingInvoice;
        }

        const invoiceCount = await tx.invoice.count({ where: { clinicId } }) + 1;
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(invoiceCount).padStart(5, '0')}`;

        const clinicSettings = await tx.clinicSettings.findUnique({
          where: { clinicId },
          select: { defaultConsultationFee: true },
        });
        const feeAmount = clinicSettings?.defaultConsultationFee
          ? Number(clinicSettings.defaultConsultationFee)
          : 500;

        const newInvoice = await tx.invoice.create({
          data: {
            clinicId,
            patientId: consultation.patientId,
            appointmentId,
            invoiceNumber,
            status: InvoiceStatus.DRAFT, 
            subtotal: feeAmount,
            taxAmount: 0,
            discountAmount: 0,
            totalAmount: feeAmount,
            outstandingAmount: feeAmount,
            paidAmount: 0,
            createdById: consultation.doctorId,
          }
        });

        await tx.invoiceItem.create({
          data: {
            invoiceId: newInvoice.id,
            description: 'General Consultation Fee',
            serviceType: 'CONSULTATION',
            quantity: 1,
            unitPrice: feeAmount,
            totalPrice: feeAmount
          }
        });

        const fullyFetchedInvoice = await tx.invoice.findUnique({
          where: { id: newInvoice.id },
          include: {
            items: true,
            adjustments: { orderBy: { createdAt: 'asc' } },
            payments: { orderBy: { createdAt: 'asc' } },
            patient: { select: { fullName: true } },
          }
        });

        if (!fullyFetchedInvoice) {
          throw new NotFoundException('Invoice generation failed fatally.');
        }

        return fullyFetchedInvoice;
      });
    }

    return this.buildInvoiceDetailShape(invoice);
  }

  // 3. EXPLICIT NET RECOVERABLE COMPUTATION & OWNER VISIBILITY HOOK
  // Exposes absolute forensic history mapping the precise frozen totals vs additive amendments
  async getInvoiceDetails(invoiceId: string, clinicId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId, clinicId },
      include: {
        items: true,
        adjustments: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { createdAt: 'asc' } }
      }
    });

    if (!invoice) throw new NotFoundException('Invoice strictly inaccessible.');

    // Original Frozen Truth (Historical snapshot natively unmodified forever)
    const baseTotal = Number(invoice.totalAmount); 
    
    // Additive External Corrections (computed mathematically without database mutation arrays)
    // Credit notes natively reduce the recoverable, debit notes raise it dynamically
    const postFinalizationCorrections = invoice.adjustments
       .filter(adj => adj.type === 'CORRECTION')
       .reduce((sum, adj) => sum + Number(adj.amount), 0);

    // Dynamic Net Recoverable Computation
    const netRecoverable = baseTotal + postFinalizationCorrections;

    // Actual Settlement Status Computation
    const totalCollected = invoice.payments
       .filter(p => p.status === 'COMPLETED')
       .reduce((sum, p) => sum + Number(p.amount), 0);
       
    const netOutstanding = netRecoverable - totalCollected;

    return {
      // 1. Original Immutable Snapshot
      originalInvoice: {
         issuedDate: invoice.lockedAt ?? invoice.createdAt,
         baseTotalAmount: baseTotal,
         originalIssuedItems: invoice.items,
         structuralBaseAdjustments: invoice.adjustments.filter((a: any) => a.type !== 'CORRECTION') 
      },
      
      // 2. Additive Correction Flow
      amendmentLedger: invoice.adjustments.filter((a: any) => a.type === 'CORRECTION').map((note: any) => ({
         amount: Number(note.amount),
         reason: note.reason,
         approvedBy: note.approvedBy,
         timestamp: note.createdAt
      })),
      
      // 3. Computed Financial Truths
      financialCalculations: {
         netRecoverable, 
         totalCollected,
         netOutstanding
      }
    };
  }

  /** Builds the frontend-expected invoice shape for the billing workspace */
  private buildInvoiceDetailShape(invoice: any) {
    const baseTotal = Number(invoice.totalAmount);

    const totalCollected = (invoice.payments ?? [])
      .filter((p: any) => p.status === 'COMPLETED')
      .reduce((sum: number, p: any) => sum + Number(p.amount), 0);

    // ── RISK #3 FIX: Include post-issuance CORRECTION adjustments in balance.
    // appendCorrectionAdjustment adds entries to the adjustment ledger but does not
    // mutate the frozen invoice totals (immutability preserved). This method must
    // dynamically add those corrections to compute the true receivable balance.
    // Positive correction amount = debit note (increases what patient owes).
    // Negative correction amount = credit note (reduces what patient owes).
    const correctionSum = (invoice.adjustments ?? [])
      .filter((a: any) => a.type === 'CORRECTION')
      .reduce((sum: number, a: any) => sum + Number(a.amount), 0);

    const netTotal = baseTotal + correctionSum; // true receivable after corrections
    const balanceDue = Math.max(0, netTotal - totalCollected);

    return {
      id: invoice.id,
      patientName: invoice.patient?.fullName ?? 'Unknown',
      status: invoice.status,
      total: baseTotal,
      subTotal: Number(invoice.subtotal),
      balanceDue,
      lineItems: (invoice.items ?? []).map((i: any) => ({
        id: i.id,
        description: i.description,
        amount: Number(i.totalPrice),
      })),
      adjustments: (invoice.adjustments ?? []).map((a: any) => ({
        id: a.id,
        type: a.type,
        amount: Number(a.amount),
        reason: a.reason,
        approvedBy: a.approvedBy,
        createdAt: a.createdAt,
      })),
      payments: (invoice.payments ?? []).map((p: any) => ({
        id: p.id,
        method: p.method,
        amount: Number(p.amount),
        timestamp: p.paidAt,
      })),
      issuedAt: invoice.lockedAt ?? null,
      auditTrail: [],
    };
  }

  // 4. BILLING SIGNALS FOR RECEPTIONIST DASHBOARD
  async getBillingSignals(clinicId: string) {
    const alerts: any[] = [];
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    // ── MISSING INVOICE ──────────────────────────────────────────────────────────
    // Consultation completed where the appointment has NO invoice at all.
    // Once getInvoiceByAppointment runs, a DRAFT invoice is created,
    // moving the patient out of this bucket and into UNPAID_PRIOR below.
    const missingInvoices = await this.prisma.consultation.findMany({
      where: {
        clinicId,
        status: 'COMPLETED',
        updatedAt: { gte: ninetyDaysAgo },
        appointment: {
          invoices: {
            none: {}
          }
        }
      },
      take: 50,
      include: {
        appointment: {
          include: { patient: true }
        }
      }
    });

    missingInvoices.forEach(c => {
      alerts.push({
        id: `missing_inv_${c.id}`,
        appointmentId: c.appointmentId,
        patientName: c.appointment?.patient?.fullName || 'Unknown Patient',
        amount: 0,
        type: 'MISSING_INVOICE',
        description: `Consultation completed — no invoice generated yet.`,
        timestamp: c.lockedAt || c.updatedAt
      });
    });

    // ── INCOMPLETE / UNPAID INVOICES ─────────────────────────────────────────────
    // ROOT CAUSE FIX: previously only queried ISSUED + PARTIALLY_PAID.
    // DRAFT invoices (created by lazy lazy-init in getInvoiceByAppointment) were
    // invisible — they were neither "no invoice" nor "issued/partial".
    // Fix: include DRAFT so any opened-but-abandoned checkout stays visible.
    const unpaidInvoices = await this.prisma.invoice.findMany({
      where: {
        clinicId,
        status: { in: ['DRAFT', 'ISSUED', 'PARTIALLY_PAID'] },
        outstandingAmount: { gt: 0 },
        createdAt: { gte: ninetyDaysAgo }
      },
      take: 50,
      include: { patient: true }
    });

    unpaidInvoices.forEach(inv => {
      const outstanding = Number(inv.outstandingAmount);
      const total = Number(inv.totalAmount);
      const paid = Number(inv.paidAmount);

      let type: string;
      let description: string;

      if (inv.status === 'PARTIALLY_PAID') {
        type = 'PARTIAL_PAYMENT';
        description = `Partial payment of ₹${paid.toFixed(2)} received — ₹${outstanding.toFixed(2)} still outstanding.`;
      } else if (inv.status === 'DRAFT') {
        type = 'UNPAID_PRIOR';
        description = `Checkout opened but payment not collected — ₹${outstanding.toFixed(2)} due.`;
      } else {
        // ISSUED
        type = 'UNPAID_PRIOR';
        description = `Invoice ${inv.invoiceNumber} issued — ₹${outstanding.toFixed(2)} not yet collected.`;
      }

      alerts.push({
        id: `unpaid_inv_${inv.id}`,
        invoiceId: inv.id,
        appointmentId: inv.appointmentId,
        patientName: inv.patient?.fullName || 'Unknown Patient',
        amount: outstanding,
        type,
        description,
        invoiceStatus: inv.status,
        timestamp: inv.updatedAt  // updatedAt: recently-touched incomplete checkouts sort first
      });
    });

    // Sort by timestamp descending (most recently active issues first)
    alerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return alerts;
  }
}
