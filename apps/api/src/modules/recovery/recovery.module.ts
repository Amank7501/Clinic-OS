import { Module } from '@nestjs/common';
import { RecoveryController } from './recovery.controller';
import { RecoveryService } from './recovery.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Module({
  controllers: [RecoveryController],
  providers: [RecoveryService, PrismaService, AuditRepository],
  exports: [RecoveryService],
})
export class RecoveryModule {}
