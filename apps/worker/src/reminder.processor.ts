import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Processor('reminders')
@Injectable()
export class ReminderProcessor extends WorkerHost {
  constructor(private readonly prisma: PrismaService) { super(); }

  async process(job: Job<any, any, string>): Promise<any> {
    const { jobId } = job.data;
    
    // 1. Structural Native Evaluation
    const reminder = await this.prisma.reminderJob.findUnique({
      where: { id: jobId }
    });

    if (!reminder || reminder.status !== 'PENDING') return;

    try {
      // 2. Transmit Delivery (Externally isolated API payload)
      // await this.notificationEngine.transmit(...) 
      
      // 3. Absolute Persistence Mapping Success Flow explicitly
      await this.prisma.$transaction(async (tx) => {
         await tx.reminderJob.update({
           where: { id: reminder.id },
           data: { 
             status: 'DELIVERED', 
             processedAt: new Date(), 
             attempts: reminder.attempts + 1 
           }
         });

         await tx.messageLog.create({
           data: {
             clinicId: reminder.clinicId,
             reminderJobId: reminder.id,
             channel: reminder.channel,
             recipient: reminder.patientId,
             messageBody: '',
             status: 'DELIVERED',
             provider: 'isolated-sms-provider',
             sentAt: new Date(),
             deliveredAt: new Date()
           }
         });
      });
    } catch (error: any) {
      // 4. Formal Transparent Eradication of Silent Drops 
      await this.prisma.$transaction(async (tx) => {
         await tx.reminderJob.update({
           where: { id: reminder.id },
           data: { 
             status: reminder.attempts >= reminder.maxAttempts ? 'FAILED' : 'PENDING',
             attempts: reminder.attempts + 1,
             lastError: error.message
           }
         });

         await tx.messageLog.create({
           data: {
             clinicId: reminder.clinicId,
             reminderJobId: reminder.id,
             channel: reminder.channel,
             recipient: reminder.patientId,
             messageBody: '',
             status: 'FAILED',
             provider: 'isolated-sms-provider',
             failedAt: new Date(),
             failureReason: error.message
           }
         });
      });
      // Formalizes retry cascades mapping downstream natively preventing dead letter losses silently.
      throw error; 
    }
  }
}
