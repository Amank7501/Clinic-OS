import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AuditActorType, AuditAction, AuditEntityType } from '@prisma/client';

export interface CreateAuditDto {
  clinicId?: string;
  actorId: string;
  actorType: AuditActorType;
  actorRole: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  before?: any;
  after?: any;
  ipAddress?: string;
  userAgent?: string;
  metadata?: any;
}

function sanitizeAuditPayload(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean') return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (obj instanceof Date) return obj.toISOString();
  
  // Handle Prisma Decimal or any other decimal-like object
  if (typeof obj === 'object' && obj.constructor?.name === 'Decimal') {
    return typeof obj.toNumber === 'function' ? obj.toNumber() : Number(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeAuditPayload(item));
  }

  if (typeof obj === 'object') {
    const sanitized: any = {};
    for (const key of Object.keys(obj)) {
      sanitized[key] = sanitizeAuditPayload(obj[key]);
    }
    return sanitized;
  }

  return obj;
}

@Injectable()
export class AuditRepository {
  constructor(private prisma: PrismaService) {}

  // Intentionally Append Only. No 'update' or 'delete' routines constructed.
  async create(data: CreateAuditDto) {
    return this.prisma.auditLog.create({
      data: {
        clinicId: data.clinicId,
        actorId: data.actorId,
        actorType: data.actorType,
        actorRole: data.actorRole,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        before: data.before ? sanitizeAuditPayload(data.before) : null,
        after: data.after ? sanitizeAuditPayload(data.after) : null,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        metadata: data.metadata ? sanitizeAuditPayload(data.metadata) : null,
      }
    });
  }
}
