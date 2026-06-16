import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditRepository } from './audit.repository';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  providers: [
    PrismaService,
    AuditRepository,
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
  exports: [AuditRepository],
})
export class AuditModule {}
