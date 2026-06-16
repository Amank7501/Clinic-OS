import { Module } from '@nestjs/common';
import { GovernanceController, SuperAdminController } from './governance.controller';
import { GovernanceService } from './governance.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Module({
  controllers: [GovernanceController, SuperAdminController],
  providers: [GovernanceService, PrismaService, AuditRepository],
  exports: [GovernanceService],
})
export class GovernanceModule {}
