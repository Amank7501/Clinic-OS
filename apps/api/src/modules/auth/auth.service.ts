import { createHash } from 'crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { AuthRepository } from './repositories/auth.repository';
import { AuthorizationException, NotFoundException, ValidationException } from '../../core/exceptions/domain.exception';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private authRepository: AuthRepository,
    private jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto, ipAddress?: string, userAgent?: string) {
    let user: any = await this.authRepository.findUserByEmail(loginDto.email);
    let isAdmin = false;

    if (!user || user.deletedAt) {
      user = await this.authRepository.findAdminByEmail(loginDto.email);
      isAdmin = true;
    }
    
    if (!user || user.deletedAt) {
      throw new AuthorizationException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isMatch) {
      throw new AuthorizationException('Invalid credentials');
    }

    // Route to correct session table to avoid FK violation
    const session = isAdmin
      ? await this.generateAdminAuthSession(user.id, ipAddress, userAgent)
      : await this.generateAuthSession(user.id, ipAddress, userAgent);

    const { passwordHash, ...sanitizedUser } = user;
    
    let enrichedUser: any;
    let clinicMemberships: any[] = [];

    if (isAdmin) {
      enrichedUser = {
        id: sanitizedUser.id,
        email: sanitizedUser.email,
        firstName: sanitizedUser.firstName,
        lastName: sanitizedUser.lastName,
        role: sanitizedUser.role,
      };
    } else {
      // Build the full memberships list for multi-clinic routing
      clinicMemberships = (sanitizedUser.clinicMembers || [])
        .filter((m: any) => m.status === 'ACTIVE' && m.clinic?.status === 'ACTIVE')
        .map((m: any) => ({
          clinicId: m.clinic.id,
          clinicName: m.clinic.name,
          role: m.role,
          plan: m.clinic.plan,
        }));

      // Primary clinic = last-active selection falls back to first active membership
      const primaryMember = sanitizedUser.clinicMembers?.[0];
      enrichedUser = {
        ...sanitizedUser,
        role: primaryMember?.role || 'PATIENT',
        clinicId: primaryMember?.clinic?.id,
        clinicName: primaryMember?.clinic?.name,
      };
    }

    return { ...session, user: enrichedUser, clinicMemberships };

  }

  async refresh(refreshToken: string, ipAddress?: string, userAgent?: string) {
    if (!refreshToken) {
      throw new AuthorizationException('Refresh token is required');
    }

    // Hash the incoming plain token to find the session
    const tokenHash = await this.hashToken(refreshToken);
    const session = await this.authRepository.getSession(tokenHash);

    if (!session || session.revokedAt) {
      throw new AuthorizationException('Session is invalid or expired');
    }
    
    if (new Date() > session.expiresAt) {
      throw new AuthorizationException('Session expired');
    }

    // Rotate the refresh token securely
    await this.authRepository.revokeRefreshSession(tokenHash);

    return this.generateAuthSession(session.userId, ipAddress, userAgent);
  }

  async logout(refreshToken: string) {
    if (!refreshToken) return;
    const tokenHash = await this.hashToken(refreshToken);
    await this.authRepository.revokeRefreshSession(tokenHash);
  }

  async logoutAll(userId: string) {
    await this.authRepository.revokeAllSessions(userId);
  }

  private async generateAdminAuthSession(adminUserId: string, ipAddress?: string, userAgent?: string) {
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = await this.hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const session = await this.authRepository.createAdminSession({
      adminUserId,
      tokenHash,
      expiresAt,
      ipAddress,
      userAgent,
    });

    // isAdmin: true in payload lets guards and strategies distinguish admin sessions
    const payload = { sub: adminUserId, sessionId: session.id, isAdmin: true };
    const accessToken = this.jwtService.sign(payload);

    return { accessToken, refreshToken };
  }

  private async generateAuthSession(userId: string, ipAddress?: string, userAgent?: string) {
    // Generate secure refresh token structure
    const refreshToken = randomBytes(32).toString('hex');
    const tokenHash = await this.hashToken(refreshToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 day TTL

    const session = await this.authRepository.createRefreshSession({
      userId,
      tokenHash,
      expiresAt,
      ipAddress,
      userAgent,
    });

    // Generate JWT Access Token (stateless)
    const payload = { sub: userId, sessionId: session.id };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      refreshToken, // returned plain so it can be cookie-bound, never stays plain in DB.
    };
  }

  private async hashToken(token: string): Promise<string> {
    // We cannot use bcrypt with SALT directly since we are trying to MATCH an exact hash without knowing the salt prior.
    // Actually wait, standard bcrypt uses standard salt generation, but if we need a deterministic lookup findUnique({ where: { tokenHash } }),
    // we must use a deterministic hash like SHA256. Bcrypt is for passwords where we know the email and fetch the row to run compare().
    // We will use native crypto for deterministic token hashing!
    return createHash('sha256').update(token).digest('hex');
  }
}
