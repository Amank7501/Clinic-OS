import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { QueueService } from '../queue/queue.service';

import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { AppointmentStatus, AppointmentType } from '@prisma/client';
import { NotFoundException, ValidationException } from '../../core/exceptions/domain.exception';

@Injectable()
export class AppointmentService {
  constructor(
    private prisma: PrismaService,
    private queueService: QueueService,
  ) {}

  /** Returns active doctors in this clinic for the booking doctor selector. */
  async getClinicDoctors(clinicId: string) {
    const members = await this.prisma.clinicMember.findMany({
      where: { clinicId, role: 'DOCTOR', status: 'ACTIVE', deletedAt: null },
      include: { user: { select: { id: true, firstName: true, lastName: true } } },
    });
    return members.map((m) => ({
      id: m.userId,
      name: `Dr. ${m.user.firstName} ${m.user.lastName}`,
    }));
  }

  /** Returns today's appointments for the receptionist appointments page. */
  async getTodayAppointments(clinicId: string) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    return this.prisma.appointment.findMany({
      where: {
        clinicId,
        scheduledAt: { gte: today, lt: tomorrow },
        deletedAt: null,
      },
      orderBy: { scheduledAt: 'asc' },
      include: {
        patient: { select: { id: true, fullName: true, phone: true } },
        queueEntry: { select: { tokenNumber: true, status: true } },
      },
    });
  }

  async create(dto: CreateAppointmentDto, clinicId: string, actorId: string) {
    if (!dto.scheduledAt) {
      throw new ValidationException('Scheduled appointments naturally require a scheduledAt timestamp.');
    }

    return this.prisma.appointment.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        doctorId: dto.doctorId,
        scheduledAt: new Date(dto.scheduledAt),
        type: AppointmentType.REGULAR,
        status: AppointmentStatus.SCHEDULED,
        chiefComplaint: dto.chiefComplaint,
        notes: dto.notes,
        bookedById: actorId,
      }
    });
  }

  async createWalkIn(dto: CreateAppointmentDto, clinicId: string, actorId: string) {
    return this.prisma.appointment.create({
      data: {
        clinicId,
        patientId: dto.patientId,
        doctorId: dto.doctorId,
        scheduledAt: new Date(), 
        type: AppointmentType.WALK_IN,
        // MANDATORY STRUCTURE ENFORCEMENT: Never auto-push queue.
        status: AppointmentStatus.SCHEDULED, 
        chiefComplaint: dto.chiefComplaint,
        notes: dto.notes,
        bookedById: actorId,
      }
    });
  }

  async checkIn(appointmentId: string, clinicId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId }
    });

    if (!appointment || appointment.clinicId !== clinicId) {
      throw new NotFoundException('Appointment not found');
    }

    if (appointment.status === AppointmentStatus.CHECKED_IN) {
      throw new ValidationException('Appointment is already checked in.');
    }

    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new ValidationException('Cannot cleanly check in a cancelled appointment.');
    }

    // Explicit check-in
    const checkedInAppt = await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: AppointmentStatus.CHECKED_IN }
    });

    // EXPLICIT ENFORCEMENT: Only check-in pushes entries onto sequence
    // Auto-enqueue atomically: creates the QueueEntry with WAITING status
    const queueEntry = await this.queueService.enqueue(appointmentId, clinicId);

    return { ...checkedInAppt, queueEntry };
  }

  async getFrontDeskStatus(appointmentId: string, clinicId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: {
          include: {
            vitalRecords: {
              orderBy: { recordedAt: 'desc' },
              take: 1
            }
          }
        },
        queueEntry: true,
        consultation: true,
        invoices: true,
      }
    });

    if (!appointment || appointment.clinicId !== clinicId) {
      throw new NotFoundException('Appointment not found');
    }

    const today = new Date();
    today.setUTCHours(0,0,0,0);
    const vitalsComplete = appointment.patient.vitalRecords.some((vr) => new Date(vr.recordedAt) >= today);

    // Draft means started? The requested schema ConsultationStatus likely defaults to DRAFT then becomes COMPLETED. 
    // We check if it exists at all.
    const isConsultationCompleted = appointment.consultation?.status === 'COMPLETED'; 
    const isConsultationReady = appointment.status === AppointmentStatus.CHECKED_IN && vitalsComplete;

    // Detect missing invoice strictly natively
    const invoiceMissing = isConsultationCompleted && appointment.invoices.length === 0;

    const billingPending = invoiceMissing || appointment.invoices.some(inv => inv.status === 'DRAFT' || inv.status === 'ISSUED');
    const paymentPending = appointment.invoices.some(inv => inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID');

    // Prescription delivery checks aren't explicitly requested to be fully modeled right here, but 
    // the status wrapper conceptually accommodates frontend expectations.
    
    return {
      vitalsComplete,
      consultationReady: isConsultationReady,
      consultationCompleted: isConsultationCompleted,
      queueStatus: appointment.queueEntry?.status || null,
      billingPending,
      paymentPending,
      status: appointment.status,
    };
  }
}
