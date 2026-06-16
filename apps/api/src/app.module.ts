import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RedisModule } from './core/redis/redis.module';
import { AuthModule } from './modules/auth/auth.module';
import { AuditModule } from './modules/audit/audit.module';
import { PatientModule } from './modules/patient/patient.module';
import { AppointmentModule } from './modules/appointment/appointment.module';
import { QueueModule } from './modules/queue/queue.module';
import { ConsultationModule } from './modules/consultation/consultation.module';
import { BillingModule } from './modules/billing/billing.module';
import { OwnerModule } from './modules/owner/owner.module';
import { RecoveryModule } from './modules/recovery/recovery.module';
import { GovernanceModule } from './modules/governance/governance.module';
import { LaunchModule } from './modules/launch/launch.module';
import { FounderModule } from './modules/founder/founder.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { JwtAuthGuard } from './core/guards/jwt-auth.guard';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ClinicContextGuard } from './core/guards/clinic-context.guard';
import { RolesGuard } from './core/guards/roles.guard';
import { SubscriptionGuard } from './core/guards/subscription.guard';
import { PrismaService } from './core/prisma/prisma.service';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    RedisModule,
    AuthModule,
    AuditModule,
    PatientModule,
    AppointmentModule,
    QueueModule,
    ConsultationModule,
    BillingModule,
    OwnerModule,
    RecoveryModule,
    GovernanceModule,
    LaunchModule,
    FounderModule,
    NotificationsModule,
  ],
  controllers: [],
  providers: [
    PrismaService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ClinicContextGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: SubscriptionGuard,
    },
  ],
})
export class AppModule {}
