import { Module } from '@nestjs/common';
import { OwnerDashboardController, OwnerMetricsController } from './owner-dashboard.controller';
import { OwnerDashboardService } from './owner-dashboard.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [OwnerDashboardController, OwnerMetricsController],
  providers: [OwnerDashboardService, PrismaService],
  exports: [OwnerDashboardService],
})
export class OwnerModule {}

