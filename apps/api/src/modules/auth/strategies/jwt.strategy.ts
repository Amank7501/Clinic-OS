import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super-secret-local-jwt',
    });
  }

  async validate(payload: any) {
    // Pass isAdmin so guards can skip clinic-context checks for platform admins
    return { userId: payload.sub, sessionId: payload.sessionId, isAdmin: !!payload.isAdmin };
  }
}
