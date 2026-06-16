import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { ValidationException, AuthorizationException } from '../../core/exceptions/domain.exception';
import { AppointmentStatus, QueueStatus, AppointmentType } from '@prisma/client';

@Injectable()
export class QueueService {
  constructor(private prisma: PrismaService) {}

  async enqueue(appointmentId: string, clinicId: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment || appointment.clinicId !== clinicId) {
      throw new AuthorizationException('Invalid appointment or unauthorized access');
    }

    if (appointment.status !== AppointmentStatus.CHECKED_IN) {
      throw new ValidationException('Appointments must strictly be CHECKED_IN prior to physical queue insertion.');
    }

    const { doctorId } = appointment;
    const queueDate = new Date();
    queueDate.setUTCHours(0, 0, 0, 0);

    const result: any[] = await this.prisma.$queryRaw`
      INSERT INTO "clinic_daily_queue_counters" ("id", "clinicId", "doctorId", "date", "currentNumber")
      VALUES (gen_random_uuid(), ${clinicId}, ${doctorId}, ${queueDate}, 1)
      ON CONFLICT ("clinicId", "doctorId", "date")
      DO UPDATE SET "currentNumber" = "clinic_daily_queue_counters"."currentNumber" + 1
      RETURNING "currentNumber"
    `;

    const tokenNumber = Number(result[0].currentNumber);

    return this.prisma.queueEntry.create({
      data: {
        clinicId,
        appointmentId,
        queueDate,
        tokenNumber,
        position: tokenNumber,
        status: QueueStatus.WAITING,
        isWalkIn: appointment.type === AppointmentType.WALK_IN,
        checkedInAt: new Date(),
      },
    });
  }

  /**
   * Primary queue query — used by both receptionist (all queue) and doctor (filtered by doctorId).
   * Returns rich entries with vitals, last visit context, and pending follow-up state.
   */
  async getFilteredQueue(clinicId: string, doctorId?: string) {
    const queueDate = new Date();
    queueDate.setUTCHours(0, 0, 0, 0);

    const entries = await this.prisma.queueEntry.findMany({
      where: {
        clinicId,
        queueDate,
        status: { in: [QueueStatus.WAITING, QueueStatus.IN_ROOM, QueueStatus.COMPLETED] },
        ...(doctorId ? { appointment: { doctorId } } : {}),
      },
      orderBy: { position: 'asc' },
      include: {
        appointment: {
          include: {
            invoices: {
              take: 1,
              orderBy: { createdAt: 'desc' },
              select: { status: true }
            },
            patient: {
              include: {
                vitalRecords: {
                  orderBy: { recordedAt: 'desc' },
                  // Only today's vitals count for consultationReady
                  where: { recordedAt: { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
                  take: 1,
                },
                appointments: {
                  where: { clinicId, status: 'COMPLETED' },
                  orderBy: { scheduledAt: 'desc' },
                  take: 1,
                  include: { consultation: { select: { diagnosis: true, updatedAt: true } } },
                },
                followUps: {
                  where: { clinicId, status: { in: ['SCHEDULED', 'MISSED'] } },
                  orderBy: { scheduledFor: 'asc' },
                  take: 1,
                },
              },
            },
          },
        },
      },

    });

    const now = new Date();

    return entries.map((entry) => {
      const patient = entry.appointment?.patient;
      const latestVitals = patient?.vitalRecords?.[0];
      const lastAppt = patient?.appointments?.[0];
      const pendingFollowUp = patient?.followUps?.[0];

        const invoice = entry.appointment?.invoices?.[0];
        const billingStatus = invoice ? (invoice.status === 'PAID' ? 'PAID' : 'PENDING') : 'UNBILLED';

        const hasMinimumVitals = !!latestVitals && !!latestVitals.bpSystolic && !!latestVitals.heartRate;
        
        return {
          id: entry.id,
          appointmentId: entry.appointmentId,
          queueNumber: entry.tokenNumber,
          patientId: patient?.id,
          patientName: patient?.fullName ?? 'Unknown',
          patientAge: patient?.dateOfBirth
            ? `${Math.floor((now.getTime() - new Date(patient.dateOfBirth).getTime()) / (1000 * 3600 * 24 * 365.25))}Y`
            : null,
          status: entry.status,
          billingStatus,
          vitalsCaptured: !!latestVitals,
          vitalsStatus: latestVitals ? (hasMinimumVitals ? 'COMPLETED' : 'PARTIAL') : 'PENDING',
          consultationReady: hasMinimumVitals && entry.status === QueueStatus.WAITING,
        vitalsPreview: latestVitals
          ? {
              id: latestVitals.id,
              bp: latestVitals.bpSystolic && latestVitals.bpDiastolic
                ? `${latestVitals.bpSystolic}/${latestVitals.bpDiastolic}`
                : null,
              pulse: latestVitals.heartRate,
              temp: latestVitals.temperature ? Number(latestVitals.temperature) : null,
              weight: latestVitals.weight ? Number(latestVitals.weight) : null,
              notes: latestVitals.notes,
            }
          : null,
        lastVisit: lastAppt?.scheduledAt ?? null,
        previousDiagnosis: lastAppt?.consultation?.diagnosis ?? null,
        pendingFollowUpContext: pendingFollowUp
          ? `Follow-up: ${pendingFollowUp.status === 'MISSED' ? 'MISSED' : 'due ' + new Date(pendingFollowUp.scheduledFor).toLocaleDateString()}`
          : null,
        checkedInAt: entry.checkedInAt,
      };
    });
  }

  /** Backward compat alias */
  async getTodayQueue(clinicId: string) {
    return this.getFilteredQueue(clinicId, undefined);
  }

  /**
   * POST /queue/:queueId/vitals
   * Resolves queueId → patientId via the appointment relation, then writes a VitalRecord.
   * This closes the broken vitals chain: frontend calls /queue/:id/vitals,
   * backend resolves the patient and delegates to prisma.vitalRecord.create.
   */
  async recordVitalsFromQueue(queueId: string, clinicId: string, actorId: string, dto: any) {
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id: queueId },
      select: { clinicId: true, appointment: { select: { patientId: true } } },
    });

    if (!entry || entry.clinicId !== clinicId) {
      throw new ValidationException('Queue entry not found or unauthorized.');
    }

    const patientId = entry.appointment?.patientId;
    if (!patientId) {
      throw new ValidationException('Cannot resolve patientId from this queue entry.');
    }

    // Parse the combined BP string (e.g. "120/80") into separate systolic/diastolic columns
    let bpSystolic: number | undefined;
    let bpDiastolic: number | undefined;
    if (dto.bloodPressure) {
      const parts = String(dto.bloodPressure).split('/');
      bpSystolic = parts[0] ? parseInt(parts[0], 10) : undefined;
      bpDiastolic = parts[1] ? parseInt(parts[1], 10) : undefined;
    }

    if (dto.vitalsId) {
      const existing = await this.prisma.vitalRecord.findUnique({
        where: { id: dto.vitalsId },
        select: { patientId: true, clinicId: true },
      });
      if (!existing || existing.patientId !== patientId || existing.clinicId !== clinicId) {
        throw new ValidationException('Vitals record does not belong to this patient or clinic.');
      }

      return this.prisma.vitalRecord.update({
        where: { id: dto.vitalsId },
        data: {
          recordedById: actorId,
          bpSystolic,
          bpDiastolic,
          heartRate: dto.pulse ? parseInt(dto.pulse, 10) : undefined,
          temperature: dto.temperature ? parseFloat(dto.temperature) : undefined,
          weight: dto.weight ? parseFloat(dto.weight) : undefined,
          notes: dto.notes,
        }
      });
    }

    return this.prisma.vitalRecord.create({
      data: {
        patientId,
        clinicId,
        recordedById: actorId,
        bpSystolic,
        bpDiastolic,
        heartRate: dto.pulse ? parseInt(dto.pulse, 10) : undefined,
        temperature: dto.temperature ? parseFloat(dto.temperature) : undefined,
        weight: dto.weight ? parseFloat(dto.weight) : undefined,
        notes: dto.notes,
      },
    });
  }
}
