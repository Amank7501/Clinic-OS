import { Controller, Post, Body, Req, Res, HttpCode, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from '../../core/decorators/public.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.authService.login(loginDto, req.ip, req.headers['user-agent']);
    this.setRefreshTokenCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user, clinicMemberships: result.clinicMemberships };

  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refreshToken;
    const result = await this.authService.refresh(refreshToken, req.ip, req.headers['user-agent']);
    this.setRefreshTokenCookie(res, result.refreshToken);
    return { accessToken: result.accessToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const refreshToken = req.cookies?.refreshToken;
    await this.authService.logout(refreshToken);
    res.clearCookie('refreshToken');
    return { message: 'Logged out successfully' };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser() user: any,
    @Res({ passthrough: true }) res: Response
  ) {
    await this.authService.logoutAll(user.userId);
    res.clearCookie('refreshToken');
    return { message: 'Logged out from all devices successfully' };
  }

  private setRefreshTokenCookie(res: Response, token: string) {
    res.cookie('refreshToken', token, {
      httpOnly: true,
      secure: process.env.APP_ENV !== 'development', // require HTTPS except on localhost
      // SECURITY DECISION:
      // Evaluated 'Lax' vs 'Strict'. Since Clinic OS is a high-trust internal operational B2B SaaS,
      // 'Strict' natively prevents any cross-site CSRF forgery attempting to leverage the refresh logic.
      // Next.js and API MUST share the identical site boundary (eTLD+1).
      sameSite: 'strict',
      path: '/api/v1/auth', // lock cookie strictly to auth routes
      maxAge: 7 * 24 * 60 * 60 * 1000, 
    });
  }
}
