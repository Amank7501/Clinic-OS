import { Controller, Post, Get, Body, Param, Patch, Query, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ConsultationService } from './consultation.service';
import { UpdateConsultationDraftDto, CreatePrescriptionDto, FollowUpIntentDto } from './dto/consultation-flow.dto';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';
import { Audit } from '../../core/decorators/audit.decorator';

// ─── Appointment-scoped consultation (legacy internal path) ─────────────────
@Controller('appointments/:appointmentId')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.DOCTOR)
export class ConsultationController {
  constructor(private readonly consultationService: ConsultationService) {}

  @Post('consultation/draft')
  @Audit(AuditAction.CONSULTATION_AMENDED, AuditEntityType.CONSULTATION)
  async updateDraft(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: UpdateConsultationDraftDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.upsertDraft(appointmentId, clinicId, user.userId, dto);
  }

  @Post('prescriptions')
  @Audit(AuditAction.PRESCRIPTION_ISSUED, AuditEntityType.PRESCRIPTION)
  async createPrescription(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: CreatePrescriptionDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.addPrescriptionItems(appointmentId, clinicId, user.userId, dto.items);
  }

  @Post('follow-up')
  async recordFollowUpIntent(
    @Param('appointmentId') appointmentId: string,
    @Body() dto: FollowUpIntentDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.setFollowUpIntent(appointmentId, clinicId, user.userId, dto);
  }

  @Post('complete')
  @Audit(AuditAction.CONSULTATION_COMPLETED, AuditEntityType.CONSULTATION)
  async completeConsultation(
    @Param('appointmentId') appointmentId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.completeConsultation(appointmentId, clinicId, user.userId);
  }
}

// ─── Queue-scoped consultation routes (what the frontend actually calls) ─────
/**
 * These routes use the queueEntryId (a.k.a. the queueId the doctor sees on their dashboard).
 * The frontend doctor hook uses /consultation/:queueId/* for all clinical operations.
 * We resolve queueId → appointmentId in the service layer.
 */
@Controller('consultation/queue')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.DOCTOR)
export class ConsultationQueueController {
  constructor(private readonly consultationService: ConsultationService) {}

  /**
   * GET /consultation/:queueId
   * Returns the full consultation context (draft, vitals, history) for the doctor's active session.
   */
  @Get(':queueId')
  async getConsultationContext(
    @Param('queueId') queueId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.getConsultationContext(queueId, clinicId, user.userId);
  }

  /**
   * POST /consultation/:queueId/init
   * Lazy-creates the consultation draft on first doctor interaction.
   */
  @Post(':queueId/init')
  async initConsultation(
    @Param('queueId') queueId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.initFromQueue(queueId, clinicId, user.userId);
  }

  /**
   * PATCH /consultation/:queueId/notes
   * Auto-save clinical notes (debounced from the frontend).
   */
  @Patch(':queueId/notes')
  async updateNotes(
    @Param('queueId') queueId: string,
    @Body() body: { notes: string },
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.updateNotesFromQueue(queueId, clinicId, user.userId, body.notes);
  }

  /**
   * PATCH /consultation/:queueId/follow-up
   * Sets follow-up intent (REQUIRED / NOT_REQUIRED + date + priority).
   */
  @Patch(':queueId/follow-up')
  async setFollowUpIntent(
    @Param('queueId') queueId: string,
    @Body() dto: any,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.setFollowUpIntentFromQueue(queueId, clinicId, user.userId, dto);
  }

  /**
   * POST /consultation/:queueId/prescription
   * Generates and signs the prescription.
   */
  @Post(':queueId/prescription')
  @Audit(AuditAction.PRESCRIPTION_ISSUED, AuditEntityType.PRESCRIPTION)
  async generatePrescription(
    @Param('queueId') queueId: string,
    @Body() body: { items: any[] },
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.generatePrescriptionFromQueue(queueId, clinicId, user.userId, body.items);
  }

  /**
   * POST /consultation/:queueId/complete
   * Completes the consultation and moves queue entry to COMPLETED.
   */
  @Post(':queueId/complete')
  @Audit(AuditAction.CONSULTATION_COMPLETED, AuditEntityType.CONSULTATION)
  async completeConsultation(
    @Param('queueId') queueId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.completeFromQueue(queueId, clinicId, user.userId);
  }
}

// ─── Standalone history query ─────────────────────────────────────────────────
// IMPORTANT: Uses a DISTINCT /consultation/history controller prefix to avoid
// route shadowing by the /:queueId param route in ConsultationQueueController.
@Controller('consultation/history')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.DOCTOR)
export class ConsultationQueryController {
  constructor(private readonly consultationService: ConsultationService) {}

  /**
   * GET /consultation/history
   * Returns paginated consultation history scoped to the authenticated doctor + clinic.
   * Optionally filter by ?search= (patient name / phone) and ?limit=
   */
  @Get()
  async getDoctorHistory(
    @Query('doctorId') doctorId: string,
    @Query('patientId') patientId: string,
    @Query('search') search: string,
    @Query('dateRange') dateRange: string,
    @Query('followUp') followUp: string,
    @Query('rx') rx: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.getDoctorHistory(doctorId || user.userId, clinicId, search, dateRange, followUp, rx, limit, patientId);
  }

  /**
   * GET /consultation/history/:consultationId
   * Returns full clinical detail for a single past consultation (read-only).
   */
  @Get(':consultationId')
  async getConsultationDetail(
    @Param('consultationId') consultationId: string,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.consultationService.getConsultationDetail(consultationId, clinicId, user.userId);
  }
}
