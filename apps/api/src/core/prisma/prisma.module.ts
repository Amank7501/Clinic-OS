import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { BaseRepository } from './base.repository';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
