import { Controller, Post, Body, Param, Get } from '@nestjs/common';
import { AppointmentService } from './appointment.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { Audit } from '../../core/decorators/audit.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';

@Controller('appointments')
@Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  /** GET /appointments - Today's appointment list for receptionist */
  @Get()
  async getTodayAppointments(@ClinicCtx() clinicId: string) {
    return this.appointmentService.getTodayAppointments(clinicId);
  }

  /** GET /appointments/doctors - Active doctors for booking selector */
  @Get('doctors')
  async getClinicDoctors(@ClinicCtx() clinicId: string) {
    return this.appointmentService.getClinicDoctors(clinicId);
  }

  @Post()
  @Audit(AuditAction.APPOINTMENT_BOOKED, AuditEntityType.APPOINTMENT)
  async createAppointment(
    @Body() dto: CreateAppointmentDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.appointmentService.create(dto, clinicId, user.userId);
  }

  @Post('walk-in')
  @Audit(AuditAction.APPOINTMENT_BOOKED, AuditEntityType.APPOINTMENT)
  async createWalkIn(
    @Body() dto: CreateAppointmentDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any,
  ) {
    return this.appointmentService.createWalkIn(dto, clinicId, user.userId);
  }

  @Post(':id/check-in')
  @Audit(AuditAction.APPOINTMENT_CHECKED_IN, AuditEntityType.APPOINTMENT)
  async checkIn(
    @Param('id') id: string,
    @ClinicCtx() clinicId: string,
  ) {
    return this.appointmentService.checkIn(id, clinicId);
  }

  @Get(':id/front-desk-status')
  async getFrontDeskStatus(
    @Param('id') id: string,
    @ClinicCtx() clinicId: string,
  ) {
    return this.appointmentService.getFrontDeskStatus(id, clinicId);
  }
}
