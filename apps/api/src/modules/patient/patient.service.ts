import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { NotFoundException, ValidationException } from '../../core/exceptions/domain.exception';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { CreateVitalsDto } from './dto/create-vitals.dto';

@Injectable()
export class PatientService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreatePatientDto, clinicId: string) {
    // Support both fullName and firstName+lastName formats from frontend
    const fullName = dto.fullName || [dto.firstName, dto.lastName].filter(Boolean).join(' ').trim();
    if (!fullName) throw new ValidationException('Patient name is required.');

    if (!dto.overrideDuplicate) {
      // Duplicate detection explicitly executed before commits
      const matches = await this.prisma.patient.findMany({
        where: {
        AND: [
          { clinicId },
          {
            OR: [
              { phone: dto.phone },
              {
                AND: [
                 { fullName: { equals: fullName, mode: 'insensitive' } },
                 { dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined }
                ]
              }
            ]
          }
        ]
      },
      select: { id: true, fullName: true, phone: true } // Limit blast radius
      });

      if (matches.length > 0) {
        // Return 200 with a duplicate warning payload rather than throwing 409.
        // This allows the frontend onSuccess handler to detect and show the DUPLICATE_WARNING step.
        return {
          code: 'DUPLICATE_WARNING',
          candidates: matches,
        } as any;
      }
    }

    // At this flow point, creation acts explicitly safely respecting override metadata via Audit Interceptor logging.
    return this.prisma.patient.create({
      data: {
        clinicId,
        fullName,
        phone: dto.phone,
        email: dto.email,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      }
    });
  }

  async update(id: string, dto: UpdatePatientDto, clinicId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id, clinicId }
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    if (dto.phone && dto.phone !== patient.phone) {
      const existing = await this.prisma.patient.findFirst({
        where: { clinicId, phone: dto.phone, id: { not: id } }
      });
      if (existing) {
        throw new ValidationException('Phone number is already associated with another patient.');
      }
    }

    return this.prisma.patient.update({
      where: { id },
      data: {
        fullName: dto.fullName ?? undefined,
        phone: dto.phone ?? undefined,
        email: dto.email ?? undefined,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        gender: dto.gender ?? undefined,
        address: dto.address ?? undefined,
        notes: dto.notes ?? undefined,
      }
    });
  }

  async recordVitals(patientId: string, clinicId: string, dto: CreateVitalsDto, actorId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId, deletedAt: null }
    });

    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    return this.prisma.vitalRecord.create({
      data: {
        patientId,
        clinicId,
        recordedById: actorId,
        ...dto,
      }
    });
  }

  // 3. Reception Patient Lookup List — returns recent patients when no search term
  async searchPatients(clinicId: string, searchTerms?: string) {
    const where: any = { clinicId, deletedAt: null };

    if (searchTerms && searchTerms.length >= 2) {
      where.OR = [
        { fullName: { contains: searchTerms, mode: 'insensitive' } },
        { phone: { contains: searchTerms } }
      ];
    }

    const patients = await this.prisma.patient.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 30,
      include: {
        // Outstanding dues
        invoices: {
          where: { status: { in: ['ISSUED', 'PARTIALLY_PAID'] } },
          select: { outstandingAmount: true },
        },
        // Latest appointment of any status (to show current state)
        appointments: {
          orderBy: { scheduledAt: 'desc' },
          take: 1,
          select: {
            id: true,
            scheduledAt: true,
            status: true,
            type: true,
            queueEntry: { select: { status: true } }
          },
        },
        // Latest vitals
        vitalRecords: {
          orderBy: { recordedAt: 'desc' },
          take: 1,
          select: { bpSystolic: true, bpDiastolic: true, heartRate: true, recordedAt: true },
        },
        // Pending follow-ups
        followUps: {
          where: { status: { in: ['SCHEDULED', 'MISSED'] } },
          orderBy: { scheduledFor: 'asc' },
          take: 1,
          select: { status: true, scheduledFor: true },
        },
      },
    });

    return patients.map((p) => {
      let vitalsStatus = null;
      if (p.appointments[0]) {
        const isToday = new Date(p.appointments[0].scheduledAt).toDateString() === new Date().toDateString();
        if (isToday && p.appointments[0].queueEntry) {
          const v = p.vitalRecords[0];
          const hasVitalsToday = v && new Date(v.recordedAt).toDateString() === new Date().toDateString();
          if (!hasVitalsToday) {
            vitalsStatus = 'PENDING';
          } else {
            const isComplete = Boolean(v.bpSystolic && v.bpDiastolic && v.heartRate);
            vitalsStatus = isComplete ? 'COMPLETED' : 'PARTIAL';
          }
        }
      }

      return {
        id: p.id,
        fullName: p.fullName,
        phone: p.phone,
        dateOfBirth: p.dateOfBirth,
        email: p.email,
        unpaidDues: p.invoices.reduce((sum, inv) => sum + Number(inv.outstandingAmount), 0),
        latestAppointment: p.appointments[0] ? { ...p.appointments[0], vitalsStatus } : null,
        pendingFollowUp: p.followUps[0] ?? null,
      };
    });
  }

  // 4. Full Patient Context History — rich detail for the patient detail panel
  async getPatientHistory(patientId: string, clinicId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: patientId, clinicId },
      include: {
        appointments: {
          orderBy: { scheduledAt: 'desc' },
          include: {
            // Include doctor name via user join
            consultation: { select: { id: true, status: true, diagnosis: true, symptoms: true } },
            queueEntry: { select: { id: true, tokenNumber: true, status: true } },
            invoices: {
              select: { id: true, status: true, totalAmount: true, outstandingAmount: true, invoiceNumber: true },
            },
          },
        },
        invoices: {
          orderBy: { createdAt: 'desc' },
          include: {
            items: { select: { description: true, totalPrice: true, serviceType: true } },
            payments: { select: { amount: true, method: true, paidAt: true, status: true } },
          },
        },
        followUps: {
          orderBy: { scheduledFor: 'desc' },
          select: {
            id: true,
            status: true,
            scheduledFor: true,
            notes: true,
          },
        },
        vitalRecords: {
          orderBy: { recordedAt: 'desc' },
          take: 5,
          select: {
            id: true,
            recordedAt: true,
            bpSystolic: true,
            bpDiastolic: true,
            heartRate: true,
            temperature: true,
            weight: true,
            notes: true,
          },
        },
      },
    });

    if (!patient) throw new NotFoundException('Patient not found.');

    // Get doctor names separately to avoid complex joins
    const doctorIds = [...new Set(patient.appointments.map((a) => a.doctorId))];
    const doctors = doctorIds.length > 0 ? await this.prisma.user.findMany({
      where: { id: { in: doctorIds } },
      select: { id: true, firstName: true, lastName: true },
    }) : [];
    const doctorMap = Object.fromEntries(doctors.map((d) => [d.id, `Dr. ${d.firstName} ${d.lastName}`]));

    const unpaidDues = patient.invoices
      .filter((i) => i.status === 'ISSUED' || i.status === 'PARTIALLY_PAID')
      .reduce((sum, inv) => sum + Number(inv.outstandingAmount), 0);

    const totalPaid = patient.invoices
      .filter((i) => i.status === 'PAID')
      .reduce((sum, inv) => sum + Number(inv.totalAmount), 0);

    return {
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        phone: patient.phone,
        email: patient.email,
        dateOfBirth: patient.dateOfBirth,
        followUps: patient.followUps,
        vitalRecords: patient.vitalRecords.map((v) => ({
          id: v.id,
          recordedAt: v.recordedAt,
          bpSystolic: v.bpSystolic,
          bpDiastolic: v.bpDiastolic,
          heartRate: v.heartRate,
          temperature: v.temperature ? Number(v.temperature) : null,
          weight: v.weight ? Number(v.weight) : null,
          notes: v.notes,
        })),
        appointments: patient.appointments.map((a) => ({
          id: a.id,
          scheduledAt: a.scheduledAt,
          status: a.status,
          type: a.type,
          doctorName: doctorMap[a.doctorId] ?? 'Unknown Doctor',
          chiefComplaint: a.chiefComplaint,
          consultation: a.consultation,
          queueEntry: a.queueEntry,
          invoices: a.invoices,
        })),
        invoices: patient.invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          status: inv.status,
          totalAmount: Number(inv.totalAmount),
          outstandingAmount: Number(inv.outstandingAmount),
          createdAt: (inv as any).createdAt,
          items: inv.items,
          payments: inv.payments,
        })),
      },
      summary: {
        unpaidDues,
        totalPaid,
        totalVisits: patient.appointments.length,
        lastVisit: patient.appointments[0]?.scheduledAt ?? null,
        activeFollowUps: patient.followUps.filter((f) => f.status === 'SCHEDULED').length,
        missedFollowUps: patient.followUps.filter((f) => f.status === 'MISSED').length,
      },
    };
  }
}

