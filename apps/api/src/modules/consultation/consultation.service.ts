import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AppointmentStatus, ConsultationStatus, QueueStatus, FollowUpStatus } from '@prisma/client';
import { ValidationException, NotFoundException, AuthorizationException } from '../../core/exceptions/domain.exception';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class ConsultationService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2
  ) {}

  private async fetchOrLazyCreateConsultation(appointmentId: string, clinicId: string, doctorId: string) {
    let consultation = await this.prisma.consultation.findUnique({
      where: { appointmentId }
    });

    if (consultation) {
      if (consultation.clinicId !== clinicId) throw new NotFoundException('Consultation not found.');
      const member = await this.prisma.clinicMember.findFirst({
        where: { clinicId, userId: doctorId, status: 'ACTIVE' },
        select: { role: true },
      });
      if (member && member.role === 'DOCTOR' && consultation.doctorId !== doctorId) {
        throw new AuthorizationException('Access denied. This consultation belongs to another doctor.');
      }
    }

    if (!consultation) {
      // Lazy Create safely enforcing readiness logic inherently upon initial mutation
      const appointment = await this.prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: { queueEntry: true, patient: { include: { vitalRecords: { orderBy: { recordedAt: 'desc' }, take: 1 } } } }
      });
  
      if (!appointment || appointment.clinicId !== clinicId) {
        throw new NotFoundException('Appointment not found.');
      }

      const member = await this.prisma.clinicMember.findFirst({
        where: { clinicId, userId: doctorId, status: 'ACTIVE' },
        select: { role: true },
      });
      if (member && member.role === 'DOCTOR' && appointment.doctorId !== doctorId) {
        throw new AuthorizationException('Access denied. This consultation belongs to another doctor.');
      }
      
      if (appointment.status !== AppointmentStatus.CHECKED_IN && appointment.status !== AppointmentStatus.IN_CONSULTATION) {
         throw new ValidationException('Cannot automatically initialize draft. The appointment is not ready.');
      }

      consultation = await this.prisma.$transaction(async (tx) => {
        const consult = await tx.consultation.create({
          data: {
            clinicId,
            appointmentId,
            doctorId,
            patientId: appointment.patientId,
            status: ConsultationStatus.DRAFT,
          }
        });

        if (appointment.queueEntry && appointment.queueEntry.status !== QueueStatus.IN_ROOM) {
          await tx.queueEntry.update({
            where: { id: appointment.queueEntry.id },
            data: { status: QueueStatus.IN_ROOM, calledAt: new Date() }
          });
        }

        await tx.appointment.update({
          where: { id: appointmentId },
          data: { status: AppointmentStatus.IN_CONSULTATION }
        });

        return consult;
      });
    }

    // Safety constraint: Never mutate explicitly frozen records directly
    if (consultation.status === ConsultationStatus.COMPLETED) {
      throw new ValidationException('Cannot directly overwrite a COMPLETED consultation. Use structural amendments.');
    }

    return consultation;
  }

  async upsertDraft(appointmentId: string, clinicId: string, doctorId: string, payload: any) {
    const consultation = await this.fetchOrLazyCreateConsultation(appointmentId, clinicId, doctorId);

    return this.prisma.consultation.update({
      where: { id: consultation.id },
      data: {
        symptoms: payload.symptoms !== undefined ? payload.symptoms : undefined,
        examination: payload.examination !== undefined ? payload.examination : undefined,
        diagnosis: payload.diagnosis !== undefined ? payload.diagnosis : undefined,
        advice: payload.advice !== undefined ? payload.advice : undefined,
        notes: payload.notes !== undefined ? payload.notes : undefined,
      }
    });
  }

  async addPrescriptionItems(appointmentId: string, clinicId: string, doctorId: string, items: any[]) {
     const consultation = await this.fetchOrLazyCreateConsultation(appointmentId, clinicId, doctorId);
     
     let prescription = await this.prisma.prescription.findFirst({
       where: { consultationId: consultation.id, clinicId }
     });

     if (!prescription) {
       prescription = await this.prisma.prescription.create({
         data: { 
           clinicId, 
           consultationId: consultation.id,
           patientId: consultation.patientId,
           doctorId: doctorId
         }
       });
     }

     return this.prisma.$transaction(async (tx) => {
       // Idempotent clear of existing items to allow editing/updating without duplication
       await tx.prescriptionItem.deleteMany({
         where: { prescriptionId: prescription!.id }
       });

       if (items && items.length > 0) {
         await tx.prescriptionItem.createMany({
           data: items.map((item, index) => ({
             prescriptionId: prescription!.id,
             medicineName: item.medicineName,
             dosage: item.dosage,
             frequency: item.frequency,
             duration: item.duration,
             route: item.route,
             instructions: item.instructions,
             quantity: item.quantity,
             sortOrder: index, 
           }))
         });
       }

       return tx.prescription.findUnique({
         where: { id: prescription!.id },
         include: { items: true }
       });
     });
  }

  async setFollowUpIntent(appointmentId: string, clinicId: string, doctorId: string, payload: any) {
    const consultation = await this.fetchOrLazyCreateConsultation(appointmentId, clinicId, doctorId);
    
    // Explicit Elimination of Ambiguity
    // We wipe prior intents systematically ensuring single truth mapping
    await this.prisma.followUp.deleteMany({
      where: { consultationId: consultation.id }
    });

    if (payload.isRequired) {
      const followUp = await this.prisma.followUp.create({
        data: {
          clinicId,
          consultationId: consultation.id,
          patientId: consultation.patientId,
          doctorId,
          scheduledFor: new Date(payload.recommendedDate),
          status: FollowUpStatus.SCHEDULED,
          notes: payload.reason,
        }
      });

      // ── CRITICAL: Emit event so RecoveryService can create ReminderJob
      // and route MUST_CALL items into the receptionist recovery queue.
      // Priority is embedded in notes as 'MUST_CALL: <reason>' by setFollowUpIntentFromQueue.
      this.eventEmitter.emit('consultation.followup_created', {
        followUpId: followUp.id,
        clinicId,
        priority: payload.priority ?? 'NORMAL',
      });

      return followUp;
    } else {
      // Map 'No Follow-up Required' identically seamlessly preserving Intent inside Schema structurally
      return this.prisma.followUp.create({
        data: {
          clinicId,
          consultationId: consultation.id,
          patientId: consultation.patientId,
          doctorId,
          scheduledFor: new Date(), // Operational bounds mapping
          status: FollowUpStatus.NOT_REQUIRED, // Semantically exact explicit path
          cancelReason: payload.noFollowUpReason, // Preserves the explicit justification identically
        }
      });
      // No event emitted for NOT_REQUIRED — no action needed in recovery queue.
    }
  }

  async completeConsultation(appointmentId: string, clinicId: string, doctorId: string) {
    // 1. Must ensure valid Draft creation universally (even covering blank 0s completions)
    const consultation = await this.fetchOrLazyCreateConsultation(appointmentId, clinicId, doctorId);

    // 2. Intent safety block "Silence must not mean none required. Mandatory"
    const intentExists = await this.prisma.followUp.findFirst({
      where: { consultationId: consultation.id }
    });

    if (!intentExists) {
      throw new ValidationException('Explicit Follow-Up intent is mandatory to conclude operations.');
    }

    const completedConsultation = await this.prisma.$transaction(async (tx) => {
       const consult = await tx.consultation.update({
         where: { id: consultation.id },
         data: { status: ConsultationStatus.COMPLETED }
       });

       const appt = await tx.appointment.findUnique({ where: { id: appointmentId }, include: { queueEntry: true } });
       
       if (appt?.queueEntry) {
         await tx.queueEntry.update({
           where: { id: appt.queueEntry.id },
           data: { status: QueueStatus.COMPLETED, completedAt: new Date() }
         });
       }

       await tx.appointment.update({
         where: { id: appointmentId },
         data: { status: AppointmentStatus.COMPLETED }
       });

       return consult;
    });

    // 3. Worker Integrations / Downstream Triggers 
    this.eventEmitter.emit('consultation.completed', {
      clinicId,
      appointmentId,
      consultationId: completedConsultation.id,
      patientId: completedConsultation.patientId
    });

    return completedConsultation;
  }

  // Doctor Consultation History
  async getDoctorHistory(doctorId: string, clinicId: string, search?: string, dateRange?: string, followUp?: string, rx?: string, limit = 50, patientId?: string) {
    
    // Build dynamic where clause
    const whereClause: any = {
      clinicId,
      doctorId,
      status: 'COMPLETED',
    };

    // 0. Patient-scoped filter (for patient history view)
    if (patientId) {
      whereClause.appointment = { patientId };
    }

    // 1. Search Filter
    if (search) {
      whereClause.appointment = {
        patient: {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search } },
          ]
        }
      };
    }

    // 2. Date Filter
    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      let startDate = new Date();
      if (dateRange === 'today') {
        startDate.setUTCHours(0, 0, 0, 0);
      } else if (dateRange === 'week') {
        startDate.setDate(now.getDate() - 7);
      } else if (dateRange === 'month') {
        startDate.setMonth(now.getMonth() - 1);
      }
      whereClause.updatedAt = { gte: startDate };
    }

    // 3. Follow-Up Filter
    if (followUp) {
      if (followUp === 'MUST_CALL') {
        whereClause.followUps = { some: { notes: { contains: 'MUST_CALL' } } };
      } else {
        whereClause.followUps = { some: { status: followUp } };
      }
    }

    // 4. Prescription Filter
    if (rx) {
      if (rx === 'YES') {
        whereClause.prescriptions = { some: {} };
      } else if (rx === 'NO') {
        whereClause.prescriptions = { none: {} };
      }
    }

    const consultations = await this.prisma.consultation.findMany({
      where: whereClause,
      include: {
        appointment: {
          include: {
            patient: { select: { fullName: true, phone: true, dateOfBirth: true } },
            invoices: { select: { status: true }, take: 1, orderBy: { createdAt: 'desc' } },
          }
        },
        followUps: { select: { status: true, scheduledFor: true, notes: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        prescriptions: { select: { id: true }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });

    return consultations.map(c => ({
      id: c.id,
      appointmentId: c.appointmentId,
      patientName: c.appointment?.patient?.fullName || 'Unknown',
      patientPhone: c.appointment?.patient?.phone || null,
      diagnosis: c.diagnosis || null,
      notes: c.notes || null,
      completedAt: c.updatedAt,
      followUpStatus: c.followUps[0]?.status || null,
      followUpDate: c.followUps[0]?.scheduledFor || null,
      followUpNotes: c.followUps[0]?.notes || null,
      prescriptionGenerated: c.prescriptions.length > 0,
      invoiceStatus: c.appointment?.invoices?.[0]?.status || null,
    }));
  }

  /** GET /consultation/history/:consultationId — read-only detail view */
  async getConsultationDetail(consultationId: string, clinicId: string, _doctorId: string) {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: {
        appointment: {
          include: {
            patient: {
              include: {
                vitalRecords: {
                  where: { clinicId },
                  orderBy: { recordedAt: 'desc' },
                  take: 1,
                },
              },
            },
            invoices: { select: { status: true, totalAmount: true, paidAmount: true }, take: 1, orderBy: { createdAt: 'desc' } },
          },
        },
        prescriptions: {
          include: { items: { orderBy: { sortOrder: 'asc' } } },
          take: 1,
        },
        followUps: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { status: true, scheduledFor: true, notes: true, cancelReason: true },
        },
      },
    });

    if (!consultation || consultation.clinicId !== clinicId) {
      throw new NotFoundException('Consultation not found.');
    }

    const patient = consultation.appointment?.patient;
    const vitals = patient?.vitalRecords?.[0];
    const prescription = consultation.prescriptions?.[0];
    const followUp = consultation.followUps?.[0];
    const invoice = consultation.appointment?.invoices?.[0];

    return {
      id: consultation.id,
      status: consultation.status,
      completedAt: consultation.updatedAt,
      // Clinical fields (read-only)
      symptoms: consultation.symptoms,
      examination: consultation.examination,
      diagnosis: consultation.diagnosis,
      advice: consultation.advice,
      notes: consultation.notes,
      // Patient
      patient: patient ? {
        id: patient.id,
        fullName: patient.fullName,
        phone: patient.phone,
        dateOfBirth: patient.dateOfBirth,
      } : null,
      // Vitals snapshot at time of consultation
      vitals: vitals ? {
        bp: vitals.bpSystolic && vitals.bpDiastolic ? `${vitals.bpSystolic}/${vitals.bpDiastolic}` : null,
        pulse: vitals.heartRate,
        temp: vitals.temperature ? Number(vitals.temperature) : null,
        weight: vitals.weight ? Number(vitals.weight) : null,
        oxygenSat: vitals.oxygenSat ? Number(vitals.oxygenSat) : null,
      } : null,
      // Prescription
      prescription: prescription ? {
        id: prescription.id,
        items: prescription.items.map(i => ({
          medicineName: i.medicineName,
          dosage: i.dosage,
          frequency: i.frequency,
          duration: i.duration,
          route: i.route,
          instructions: i.instructions,
        })),
      } : null,
      // Follow-up
      followUp: followUp ? {
        status: followUp.status,
        scheduledFor: followUp.scheduledFor,
        notes: followUp.notes,
        cancelReason: followUp.cancelReason,
      } : null,
      // Billing
      invoice: invoice ? {
        status: invoice.status,
        total: Number(invoice.totalAmount),
        paid: Number(invoice.paidAmount),
      } : null,
    };
  }

  // ─── Queue-scoped helpers ────────────────────────────────────────────────────
  /** Resolve queueEntryId → appointmentId */
  private async resolveAppointmentFromQueue(queueId: string, clinicId: string) {
    const entry = await this.prisma.queueEntry.findUnique({
      where: { id: queueId },
      select: { appointmentId: true, clinicId: true },
    });
    if (!entry || entry.clinicId !== clinicId) {
      throw new NotFoundException('Queue entry not found or unauthorized.');
    }
    return entry.appointmentId;
  }

  /** GET /consultation/:queueId — full doctor workspace context */
  async getConsultationContext(queueId: string, clinicId: string, doctorId: string) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);

    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: {
          include: {
            vitalRecords: { orderBy: { recordedAt: 'desc' }, take: 1 },
            appointments: {
              where: { clinicId, status: 'COMPLETED' },
              orderBy: { scheduledAt: 'desc' },
              take: 3,
              include: {
                consultation: { select: { diagnosis: true, notes: true, updatedAt: true } },
              },
            },
            followUps: {
              where: { clinicId, status: { in: ['SCHEDULED', 'MISSED'] } },
              orderBy: { scheduledFor: 'asc' },
              take: 1,
            },
          },
        },
        consultation: {
          include: {
            prescriptions: { include: { items: true }, take: 1 },
            followUps: { orderBy: { createdAt: 'desc' }, take: 1 },
          },
        },
      },
    });

    if (!appointment) throw new NotFoundException('Appointment not found.');

    const patient = appointment.patient;
    const consultation = appointment.consultation;
    const latestVitals = patient?.vitalRecords?.[0];
    const lastVisit = patient?.appointments?.[0];
    const now = new Date();

    return {
      draft: consultation
        ? {
            id: consultation.id,
            queueId,
            notes: consultation.notes ?? '',
            followUpIntent: consultation.followUps[0]?.status === 'SCHEDULED' ? 'REQUIRED'
              : consultation.followUps[0]?.status === 'NOT_REQUIRED' ? 'NOT_REQUIRED' : null,
            followUpDate: consultation.followUps[0]?.status === 'SCHEDULED' 
              ? consultation.followUps[0]?.scheduledFor?.toISOString() 
              : null,
            followUpReason: consultation.followUps[0]?.notes ?? consultation.followUps[0]?.cancelReason ?? null,
            priority: (consultation.followUps[0] as any)?.priority ?? 'NORMAL',
            prescriptionGenerated: (consultation.prescriptions?.length ?? 0) > 0,
            deliveryStatus: 'PENDING' as const,
          }
        : null,
      history: {
        patient: {
          id: patient?.id,
          fullName: patient?.fullName,
          phone: patient?.phone,
          dateOfBirth: patient?.dateOfBirth,
          gender: (patient as any)?.gender,
          age: patient?.dateOfBirth
            ? `${Math.floor((now.getTime() - new Date(patient.dateOfBirth).getTime()) / (1000 * 3600 * 24 * 365.25))}Y`
            : null,
        },
        todayVitals: latestVitals
          ? {
              bp: latestVitals.bpSystolic && latestVitals.bpDiastolic
                ? `${latestVitals.bpSystolic}/${latestVitals.bpDiastolic}`
                : latestVitals.bpSystolic
                  ? `${latestVitals.bpSystolic}/—`
                  : null,
              pulse: latestVitals.heartRate,
              temp: latestVitals.temperature ? Number(latestVitals.temperature) : null,
              weight: latestVitals.weight ? Number(latestVitals.weight) : null,
              height: latestVitals.height ? Number(latestVitals.height) : null,
              oxygenSat: latestVitals.oxygenSat ? Number(latestVitals.oxygenSat) : null,
              notes: latestVitals.notes,
            }
          : null,
        previousVisits: patient?.appointments?.map(a => ({
          date: a.scheduledAt,
          diagnosis: a.consultation?.diagnosis ?? 'No diagnosis recorded',
          notes: a.consultation?.notes ?? null,
        })) ?? [],
        pendingFollowUp: patient?.followUps?.[0] ?? null,
      },
    };
  }


  /** POST /consultation/:queueId/init — lazy create from queue context */
  async initFromQueue(queueId: string, clinicId: string, doctorId: string) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);
    return this.fetchOrLazyCreateConsultation(appointmentId, clinicId, doctorId);
  }

  /** PATCH /consultation/:queueId/notes */
  async updateNotesFromQueue(queueId: string, clinicId: string, doctorId: string, notes: string) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);
    return this.upsertDraft(appointmentId, clinicId, doctorId, { notes });
  }

  /** PATCH /consultation/:queueId/follow-up */
  async setFollowUpIntentFromQueue(queueId: string, clinicId: string, doctorId: string, dto: any) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);

    // Normalize frontend payload shape to service layer shape
    const isMustCall = dto.priority === 'MUST_CALL';
    const normalized = {
      isRequired: dto.followUpIntent === 'REQUIRED',
      recommendedDate: dto.followUpDate,
      // Inject MUST_CALL marker into notes so RecoveryService.handleNewFollowUp routes it correctly
      reason: isMustCall ? `MUST_CALL: ${dto.followUpReason || 'Urgent callback required'}` : dto.followUpReason,
      priority: dto.priority,
      noFollowUpReason: dto.followUpReason,
    };

    return this.setFollowUpIntent(appointmentId, clinicId, doctorId, normalized);
  }

  /** POST /consultation/:queueId/prescription */
  async generatePrescriptionFromQueue(queueId: string, clinicId: string, doctorId: string, items: any[]) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);
    return this.addPrescriptionItems(appointmentId, clinicId, doctorId, items);
  }

  /** POST /consultation/:queueId/complete */
  async completeFromQueue(queueId: string, clinicId: string, doctorId: string) {
    const appointmentId = await this.resolveAppointmentFromQueue(queueId, clinicId);
    return this.completeConsultation(appointmentId, clinicId, doctorId);
  }
}

