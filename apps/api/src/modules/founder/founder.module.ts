import { Module } from '@nestjs/common';
import { FounderController } from './founder.controller';
import { FounderService } from './founder.service';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  controllers: [FounderController],
  providers: [FounderService, PrismaService],
  exports: [FounderService],
})
export class FounderModule {}
