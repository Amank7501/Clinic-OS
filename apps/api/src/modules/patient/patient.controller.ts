import { Controller, Post, Get, Patch, Body, Param, Query } from '@nestjs/common';
import { PatientService } from './patient.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { CreateVitalsDto } from './dto/create-vitals.dto';
import { ClinicContext as ClinicCtx } from '../../core/decorators/clinic-context.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { Audit } from '../../core/decorators/audit.decorator';
import { ClinicRole, AuditAction, AuditEntityType } from '@prisma/client';
import { CurrentUser } from '../../core/decorators/current-user.decorator';

@Controller('patients')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Get()
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  async searchPatients(
    @Query('search') search: string,
    @ClinicCtx() clinicId: string
  ) {
    return this.patientService.searchPatients(clinicId, search);
  }

  @Get(':id/history')
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  async getPatientHistory(
    @Param('id') id: string,
    @ClinicCtx() clinicId: string
  ) {
    return this.patientService.getPatientHistory(id, clinicId);
  }

  @Post()
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  @Audit(AuditAction.PATIENT_CREATED, AuditEntityType.PATIENT)
  async createPatient(
    @Body() dto: CreatePatientDto,
    @ClinicCtx() clinicId: string
  ) {
    return this.patientService.create(dto, clinicId);
  }

  @Patch(':id')
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST, ClinicRole.DOCTOR)
  @Audit(AuditAction.PATIENT_UPDATED, AuditEntityType.PATIENT)
  async updatePatient(
    @Param('id') id: string,
    @Body() dto: UpdatePatientDto,
    @ClinicCtx() clinicId: string
  ) {
    return this.patientService.update(id, dto, clinicId);
  }

  @Post(':id/vitals')
  @Roles(ClinicRole.ADMIN, ClinicRole.CLINIC_OWNER, ClinicRole.RECEPTIONIST)
  @Audit(AuditAction.PATIENT_UPDATED, AuditEntityType.PATIENT)
  async recordVitals(
    @Param('id') id: string,
    @Body() dto: CreateVitalsDto,
    @ClinicCtx() clinicId: string,
    @CurrentUser() user: any
  ) {
    return this.patientService.recordVitals(id, clinicId, dto, user.userId);
  }
}
