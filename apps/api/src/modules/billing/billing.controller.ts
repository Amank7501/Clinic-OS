import { Controller, Post, Body, Param, Get } from '@nestjs/common';
import { BillingService } from './billing.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { SplitPaymentSessionDto } from './dto/split-payment.dto';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';
import { Audit } from '../../core/decorators/audit.decorator';

@Controller('billing')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  /**
   * GET /billing/signals
   * Powers the receptionist billing signal panel — unpaid priors, missing invoices.
   */
  @Get('signals')
  async getBillingSignals(@ClinicCtx() clinicId: string) {
    return this.billingService.getBillingSignals(clinicId);
  }

  // ─── Invoice creation ───────────────────────────────────────────────────────

  @Post('invoices')
  @Audit(AuditAction.INVOICE_CREATED, AuditEntityType.INVOICE)
  async createInvoice(
    @Body() dto: CreateInvoiceDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.billingService.generateInvoice(clinicId, user.userId, dto);
  }

  // ─── Invoice detail — called by frontend as GET /billing/invoice/:id ───────

  /**
   * GET /billing/by-appointment/:appointmentId
   * Called by the receptionist billing workspace when routing from dashboard checkout.
   * Resolves invoice by appointmentId (since the dashboard only knows the appointmentId).
   */
  @Get('by-appointment/:appointmentId')
  async getInvoiceByAppointment(
    @Param('appointmentId') appointmentId: string,
    @ClinicCtx() clinicId: string,
  ) {
    return this.billingService.getInvoiceByAppointment(appointmentId, clinicId);
  }

  /**
   * GET /billing/invoice/:id  (singular — matches the frontend hook path exactly)
   */
  @Get('invoice/:id')
  async getInvoiceDetail(
    @Param('id') invoiceId: string,
    @ClinicCtx() clinicId: string,
  ) {
    return this.billingService.getInvoiceDetails(invoiceId, clinicId);
  }

  /**
   * GET /billing/invoices/:id  (plural — alternate path, same implementation)
   */
  @Get('invoices/:id')
  async getInvoiceDetailAlt(
    @Param('id') invoiceId: string,
    @ClinicCtx() clinicId: string,
  ) {
    return this.billingService.getInvoiceDetails(invoiceId, clinicId);
  }

  // ─── Issue / lock invoice ────────────────────────────────────────────────────

  /**
   * POST /billing/invoice/:id/issue
   * Transitions invoice from DRAFT → ISSUED state (explicit lock).
   */
  @Post('invoice/:id/issue')
  @Audit(AuditAction.INVOICE_CREATED, AuditEntityType.INVOICE)
  async issueInvoice(
    @Param('id') invoiceId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.billingService.issueInvoice(invoiceId, clinicId, user.userId);
  }

  // ─── Adjustments (waivers, corrections) ─────────────────────────────────────

  /**
   * POST /billing/invoice/:id/adjustment
   * Applies a structured ledger adjustment (STAFF_COURTESY, CORRECTION, FOLLOW_UP_WAIVER).
   */
  @Post('invoice/:id/adjustment')
  @Audit(AuditAction.INVOICE_CREATED, AuditEntityType.INVOICE)
  async applyAdjustment(
    @Param('id') invoiceId: string,
    @Body() body: { type: string; amount: number; reason: string },
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.billingService.appendCorrectionAdjustment(
      invoiceId,
      clinicId,
      user.userId,
      body.amount,
      body.reason,
      body.type
    );
  }

  // ─── Payment recording ───────────────────────────────────────────────────────

  /**
   * POST /billing/invoice/:id/payment
   * Records a split payment session against an issued invoice.
   * Frontend hook calls this path — mapped to processSplitPaymentSession.
   */
  @Post('invoice/:id/payment')
  @Audit(AuditAction.PAYMENT_RECORDED, AuditEntityType.INVOICE)
  async recordPayment(
    @Param('id') invoiceId: string,
    @Body() dto: SplitPaymentSessionDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.billingService.processSplitPaymentSession(invoiceId, clinicId, user.userId, dto.payments);
  }

  /**
   * POST /billing/invoices/:id/payments/session — legacy path kept for backward compat
   */
  @Post('invoices/:id/payments/session')
  @Audit(AuditAction.PAYMENT_RECORDED, AuditEntityType.INVOICE)
  async processSplitPayments(
    @Param('id') invoiceId: string,
    @Body() dto: SplitPaymentSessionDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.billingService.processSplitPaymentSession(invoiceId, clinicId, user.userId, dto.payments);
  }
}
