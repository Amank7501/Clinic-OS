import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private prisma: PrismaService) {}

  async findUserByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        clinicMembers: {
          include: { clinic: true },
        },
      },
    });
  }

  async findAdminByEmail(email: string) {
    return this.prisma.adminUser.findUnique({
      where: { email },
    });
  }

  async createAdminSession(data: {
    adminUserId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.adminSession.create({
      data: {
        adminUserId: data.adminUserId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
    });
  }

  async getAdminSession(tokenHash: string) {
    return this.prisma.adminSession.findUnique({ where: { tokenHash } });
  }

  async revokeAdminSession(tokenHash: string) {
    return this.prisma.adminSession.update({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  async createRefreshSession(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.refreshSession.create({
      data: {
        userId: data.userId,
        tokenHash: data.tokenHash,
        expiresAt: data.expiresAt,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
    });
  }

  async revokeRefreshSession(tokenHash: string) {
    return this.prisma.refreshSession.update({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllSessions(userId: string) {
    return this.prisma.refreshSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getSession(tokenHash: string) {
    return this.prisma.refreshSession.findUnique({
      where: { tokenHash },
    });
  }
}
