import { Module } from '@nestjs/common';
import { LaunchController } from './launch.controller';
import { LaunchService } from './launch.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [LaunchController],
  providers: [LaunchService, PrismaService],
  exports: [LaunchService],
})
export class LaunchModule {}
