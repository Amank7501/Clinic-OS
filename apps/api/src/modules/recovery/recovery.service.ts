import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { FollowUpStatus, ReminderStatus, NotificationEventType, ReminderChannel, AuditAction, AuditActorType, AuditEntityType } from '@prisma/client';
import { NotFoundException, ValidationException } from '../../core/exceptions/domain.exception';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class RecoveryService {
  constructor(
    private prisma: PrismaService,
    private auditRepository: AuditRepository,
    // @InjectQueue('reminders') private readonly remindersQueue: Queue
  ) {}

  @OnEvent('consultation.followup_created')
  async handleNewFollowUp(payload: { followUpId: string, clinicId: string, priority?: string }) {
    const followUp = await this.prisma.followUp.findUnique({ where: { id: payload.followUpId }});
    if (!followUp) return;

    const isMustCall = payload.priority === 'MUST_CALL' || followUp.notes?.includes('MUST_CALL');

    // 1. FollowUp Scheduled -> ReminderJob Structurally Populated
    // MUST_CALL inherently forces the payload into a physical tracked manual operation 
    // ensuring the obligation physically exists within the Reminder tracking table logically natively.
    const reminderJob = await this.prisma.reminderJob.create({
      data: {
        clinicId: followUp.clinicId,
        patientId: followUp.patientId,
        followUpId: followUp.id,
        eventType: isMustCall ? 'MANUAL_CALLBACK_REQUIRED' as NotificationEventType : NotificationEventType.FOLLOW_UP_REMINDER,
        channel: isMustCall ? 'RECEPTIONIST_CALL' as ReminderChannel : ReminderChannel.WHATSAPP, 
        status: ReminderStatus.PENDING,
        // Enforce physical boundary 1 day before the scheduled follow-up
        scheduledFor: new Date(followUp.scheduledFor.getTime() - (24 * 60 * 60 * 1000)), 
      }
    });

    // 2. Exact MUST_CALL Automation Bypass Mechanism 
    // Manual recovery required natively tracking the DB row explicitly explicitly terminating BullMQ automations functionally.
    if (isMustCall) {
      return; 
    }

    // Else:
    // 3. Enqueue BullMQ delayed job natively completely preventing polling
    //
    // await this.remindersQueue.add('dispatch_reminder', { jobId: reminderJob.id }, ...
  }

  // 3. Claims API natively tracking receptionist accountability unconditionally 
  async claimFollowUp(followUpId: string, clinicId: string, userId: string) {
    const followUp = await this.prisma.followUp.findUnique({ where: { id: followUpId, clinicId }});
    if (!followUp) throw new NotFoundException('Follow Up naturally missing or reassigned globally.');

    if (followUp.assignedTo && followUp.assignedTo !== userId) {
      throw new ValidationException('Target actively claimed by another recovery owner universally.');
    }

    return this.prisma.followUp.update({
      where: { id: followUp.id },
      data: { assignedTo: userId }
    });
  }

  // 4. Measurable Patient Reponse API (Outcome Logging)
  async recordOutcome(followUpId: string, clinicId: string, userId: string, payload: any) {
    const followUp = await this.prisma.followUp.findUnique({ where: { id: followUpId, clinicId }});
    if (!followUp) throw new NotFoundException('Follow up targets logically severed.');

    const newLog = {
      timestamp: new Date().toISOString(),
      userId,
      outcome: payload.outcome,
      notes: payload.notes,
      callbackScheduledAt: payload.callbackScheduledAt
    };

    const existingLogs = followUp.outcomeHistory ? (followUp.outcomeHistory as any[]) : [];

    // Dynamically calculating correct end-state
    let newStatus = followUp.status;
    if (payload.outcome === 'CONFIRMED') newStatus = FollowUpStatus.SCHEDULED;    // Stays scheduled, patient commits
    if (payload.outcome === 'REFUSED')   newStatus = FollowUpStatus.CANCELLED;    // Ends explicitly
    if (payload.outcome === 'RESOLVED')  newStatus = FollowUpStatus.COMPLETED;    // Receptionist: patient reached + rebooked
    if (payload.outcome === 'FAILED')    newStatus = FollowUpStatus.MISSED;       // Receptionist: could not reach patient

    // Re-bind exact timestamps if rescheduled actively 
    const scheduledFor = payload.callbackScheduledAt ? new Date(payload.callbackScheduledAt) : followUp.scheduledFor;


    const updatedFollowUp = await this.prisma.followUp.update({
      where: { id: followUp.id },
      data: {
        status: newStatus,
        scheduledFor,
        outcomeHistory: [...existingLogs, newLog]
      }
    });

    await this.auditRepository.create({
      clinicId: followUp.clinicId,
      actorId: userId,
      actorType: AuditActorType.USER,
      actorRole: 'RECEPTIONIST',
      action: AuditAction.CONSULTATION_AMENDED, // closest available action
      entityType: AuditEntityType.CONSULTATION,
      entityId: followUp.consultationId,
      before: { status: followUp.status },
      after: { status: newStatus, outcome: payload.outcome },
      metadata: { followUpId, notes: payload.notes, callbackScheduledAt: payload.callbackScheduledAt },
    });

    return updatedFollowUp;
  }

  // 5. Query Active Operational Recovery Tasks
  async getRecoveryTasks(clinicId: string) {
    // We target FollowUps configured for manual communication that are PENDING or MISSED
    // OR any FollowUp that requires attention (like MUST_CALL)
    const followUps = await this.prisma.followUp.findMany({
      where: {
        clinicId,
        status: { in: ['SCHEDULED', 'MISSED'] }
      },
      include: {
        patient: true
      },
      orderBy: {
        scheduledFor: 'asc'
      }
    });

    const tasks: any[] = [];
    
    for (const f of followUps) {
       // Is it overdue?
       const isOverdue = f.scheduledFor < new Date();
       const isMustCall = f.notes?.includes('MUST_CALL');

       const urgency = isMustCall || isOverdue ? 'HIGH' : 'MEDIUM';
       
       let reason = 'Scheduled Follow-Up';
       if (isMustCall) reason = 'MUST_CALL Escalation';
       if (f.status === 'MISSED') reason = 'Missed Follow-Up';

       let status = 'UNCLAIMED';
       if (f.assignedTo) status = 'IN_PROGRESS';
       
       tasks.push({
         id: f.id,
         patientName: f.patient?.fullName || 'Unknown',
         phone: f.patient?.phone || 'Unknown',
         reason,
         urgency,
         status,
         assignedTo: f.assignedTo,
         createdAt: f.createdAt,
         scheduledFor: f.scheduledFor
       });
    }

    return tasks;
  }

  // 6. Query Doctor-Specific Follow-Up Context
  async getDoctorFollowUps(doctorId: string, clinicId: string) {
    const followUps = await this.prisma.followUp.findMany({
      where: { clinicId, doctorId },
      include: {
        patient: true,
      },
      orderBy: { scheduledFor: 'asc' }
    });

    return followUps.map(f => {
      const isMustCall = f.notes?.includes('MUST_CALL');
      const isOverdue = f.scheduledFor < new Date() && f.status === 'SCHEDULED';
      
      return {
        id: f.id,
        patientName: f.patient?.fullName || 'Unknown',
        patientPhone: f.patient?.phone || 'Unknown',
        scheduledFor: f.scheduledFor,
        status: f.status,
        isMustCall,
        isOverdue,
        notes: f.notes,
        outcomeHistory: f.outcomeHistory || [],
        assignedTo: f.assignedTo
      };
    });
  }
}

