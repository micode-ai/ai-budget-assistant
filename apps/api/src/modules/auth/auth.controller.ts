import { Controller, Get, Post, Body, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshTokenDto, ForgotPasswordDto, ResetPasswordDto, VerifyEmailDto, ChangeEmailRequestDto, ChangeEmailConfirmDto, GoogleAuthDto, TwoFactorLoginDto, TwoFactorSetupDto, TwoFactorCodeDto, ChangePasswordDto } from './dto';
import { TwoFactorService } from './two-factor.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Req() req: { ip?: string }, @Body() dto: LoginDto) {
    // req.ip is the client address: main.ts sets `trust proxy` to the one nginx hop.
    return this.authService.login(dto, req.ip);
  }

  @Post('login/2fa')
  @HttpCode(HttpStatus.OK)
  async loginTwoFactor(@Body() dto: TwoFactorLoginDto) {
    return this.authService.completeTwoFactorLogin(dto.challengeToken, dto.code);
  }

  @Get('2fa')
  @UseGuards(JwtAuthGuard)
  async twoFactorStatus(@Req() req: any) {
    return this.twoFactor.status(req.user.id);
  }

  @Post('2fa/setup')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async twoFactorSetup(@Req() req: any, @Body() dto: TwoFactorSetupDto) {
    return this.twoFactor.setup(req.user.id, dto.password);
  }

  @Post('2fa/enable')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async twoFactorEnable(@Req() req: any, @Body() dto: TwoFactorCodeDto) {
    return this.authService.enableTwoFactor(req.user.id, dto.code);
  }

  @Post('2fa/disable')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async twoFactorDisable(@Req() req: any, @Body() dto: TwoFactorCodeDto) {
    return this.authService.disableTwoFactor(req.user.id, dto.code);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto.refreshToken);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.email, dto.code, dto.newPassword);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.email, dto.code);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@Body() dto: ForgotPasswordDto) {
    return this.authService.resendVerificationEmail(dto.email);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  async googleLogin(@Body() dto: GoogleAuthDto) {
    return this.authService.googleLogin(dto);
  }

  @Post('change-email/request')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changeEmailRequest(@Req() req: any, @Body() dto: ChangeEmailRequestDto) {
    return this.authService.changeEmailRequest(req.user.id, dto);
  }

  @Post('change-email/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changeEmailConfirm(@Req() req: any, @Body() dto: ChangeEmailConfirmDto) {
    return this.authService.changeEmailConfirm(req.user.id, dto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.id, dto);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logoutAll(@Req() req: any) {
    return this.authService.logoutAll(req.user.id);
  }
}
