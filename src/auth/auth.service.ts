import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import nodemailer from 'nodemailer';
import { Repository } from 'typeorm';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { AccessLog } from './entities/access-log.entity.js';
import { User } from './entities/user.entity.js';
import { assertStrongEnoughPassword, getPasswordStrength } from './password-strength.js';
import { TurnstileService } from './turnstile.service.js';

const MAX_LOGIN_ATTEMPTS = 3;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(AccessLog)
    private readonly logsRepo: Repository<AccessLog>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly turnstile: TurnstileService,
  ) {}

  async onModuleInit() {
    const email = this.normalizeEmail(
      this.config.get<string>('ADMIN_EMAIL', 'admin@gmail.com'),
    );
    const password = this.config.get<string>('ADMIN_PASSWORD', 'password');
    const name = this.config.get<string>('ADMIN_NAME', 'Administrador');

    const existing = await this.usersRepo.findOne({ where: { email } });
    if (!existing) {
      await this.usersRepo.save(
        this.usersRepo.create({
          name,
          email,
          passwordHash: await bcrypt.hash(password, 10),
          role: 'ADMIN',
          failedLoginAttempts: 0,
          lockUntil: null,
        }),
      );
    }
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async logAccess(data: {
    userId: string | null;
    email: string;
    ip: string;
    event: 'INGRESO' | 'SALIDA' | 'FALLIDO';
    userAgent: string;
  }) {
    await this.logsRepo.save(this.logsRepo.create(data));
  }

  private buildSession(user: User) {
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  async login(dto: LoginDto, ip: string, userAgent: string) {
    await this.turnstile.verify(dto.captchaToken);

    const email = this.normalizeEmail(dto.email);
    const user = await this.usersRepo.findOne({ where: { email } });
    if (!user) {
      await this.logAccess({ userId: null, email, ip, event: 'FALLIDO', userAgent });
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    const now = new Date();
    if (user.lockUntil && user.lockUntil.getTime() > now.getTime()) {
      await this.logAccess({ userId: user.id, email, ip, event: 'FALLIDO', userAgent });
      const minutes = Math.ceil((user.lockUntil.getTime() - now.getTime()) / 60000);
      throw new UnauthorizedException(
        `Cuenta bloqueada por intentos fallidos. Intenta en ${minutes} minuto(s).`,
      );
    }

    // Si el bloqueo ya expiró, reiniciamos contador.
    if (user.lockUntil && user.lockUntil.getTime() <= now.getTime()) {
      user.lockUntil = null;
      user.failedLoginAttempts = 0;
    }

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        user.failedLoginAttempts = 0;
        await this.usersRepo.save(user);
        await this.logAccess({ userId: user.id, email, ip, event: 'FALLIDO', userAgent });
        throw new UnauthorizedException(
          `Cuenta bloqueada por ${LOCK_MINUTES} minutos por intentos fallidos.`,
        );
      }

      await this.usersRepo.save(user);
      await this.logAccess({ userId: user.id, email, ip, event: 'FALLIDO', userAgent });
      const remaining = MAX_LOGIN_ATTEMPTS - user.failedLoginAttempts;
      throw new UnauthorizedException(
        `Credenciales incorrectas. Intentos restantes: ${remaining}.`,
      );
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await this.usersRepo.save(user);

    await this.logAccess({ userId: user.id, email, ip, event: 'INGRESO', userAgent });

    const payload = { sub: user.id, email: user.email, role: user.role, name: user.name };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: this.buildSession(user),
    };
  }

  async logout(user: { id: string; email: string }, ip: string, userAgent: string) {
    await this.logAccess({
      userId: user.id,
      email: user.email,
      ip,
      event: 'SALIDA',
      userAgent,
    });
    return { message: 'Sesión cerrada' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    await this.turnstile.verify(dto.captchaToken);

    const email = this.normalizeEmail(dto.email);
    const user = await this.usersRepo.findOne({ where: { email } });

    // Respuesta genérica para no revelar si existe.
    const response = {
      message: 'Si el correo existe, enviamos un enlace de recuperación.',
    };

    if (!user) return response;

    const token = randomBytes(24).toString('hex');
    user.resetTokenHash = this.hashToken(token);
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await this.usersRepo.save(user);

    const frontendUrl = this.config.get<string>(
      'FRONTEND_URL',
      'http://localhost:5173',
    );
    const link = `${frontendUrl}/restablecer-contrasena?token=${encodeURIComponent(token)}`;

    try {
      const transporter = nodemailer.createTransport({
        host: this.config.get<string>('MAILTRAP_HOST', 'sandbox.smtp.mailtrap.io'),
        port: Number(this.config.get<string>('MAILTRAP_PORT', '2525')),
        secure: false,
        auth: {
          user: this.config.get<string>('MAILTRAP_USER', ''),
          pass: this.config.get<string>('MAILTRAP_PASS', ''),
        },
      });

      await transporter.sendMail({
        from: this.config.get<string>('EMAIL_FROM', 'no-reply@cowork.test'),
        to: user.email,
        subject: 'Recuperar contraseña - Cowork',
        html: `
          <p>Hola ${user.name},</p>
          <p>Recibimos una solicitud para restablecer tu contraseña.</p>
          <p><a href="${link}">Restablecer contraseña</a></p>
          <p>El enlace caduca en 30 minutos. Si no lo solicitaste, ignora este correo.</p>
        `,
      });
    } catch (error) {
      this.logger.error('No se pudo enviar el correo de recuperación', error as Error);
    }

    return response;
  }

  async resetPassword(dto: ResetPasswordDto) {
    await this.turnstile.verify(dto.captchaToken);
    assertStrongEnoughPassword(dto.newPassword);

    const tokenHash = this.hashToken(dto.token);
    const user = await this.usersRepo.findOne({ where: { resetTokenHash: tokenHash } });

    if (!user || !user.resetTokenExpires || user.resetTokenExpires.getTime() < Date.now()) {
      throw new BadRequestException('El token es inválido o expiró');
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await this.usersRepo.save(user);

    return { message: 'Contraseña actualizada correctamente' };
  }

  async getAccessLogs() {
    return this.logsRepo.find({ order: { createdAt: 'DESC' }, take: 100 });
  }

  getPasswordStrength(password: string) {
    return { strength: getPasswordStrength(password) };
  }
}
