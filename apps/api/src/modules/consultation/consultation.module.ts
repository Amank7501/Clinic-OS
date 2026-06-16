import { Module } from '@nestjs/common';
import { ConsultationController, ConsultationQueueController, ConsultationQueryController } from './consultation.controller';
import { ConsultationService } from './consultation.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [ConsultationController, ConsultationQueueController, ConsultationQueryController],
  providers: [ConsultationService, PrismaService],
  exports: [ConsultationService],
})
export class ConsultationModule {}

