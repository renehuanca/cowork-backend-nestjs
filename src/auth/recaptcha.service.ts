import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface RecaptchaVerifyResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  'error-codes'?: string[];
}

@Injectable()
export class RecaptchaService {
  private readonly logger = new Logger(RecaptchaService.name);
  private warnedDisabled = false;

  constructor(private readonly config: ConfigService) {}

  /**
   * Indica si la verificación está activa.
   * Se desactiva con CAPTCHA_ENABLED=false o si no hay RECAPTCHA_SECRET_KEY.
   */
  private isEnabled(): boolean {
    if (this.config.get<string>('CAPTCHA_ENABLED', 'true') !== 'true') {
      return false;
    }

    return Boolean(this.config.get<string>('RECAPTCHA_SECRET_KEY'));
  }

  async verify(token?: string) {
    // Modo demo/desarrollo: CAPTCHA desactivado o sin secret configurado.
    if (!this.isEnabled()) {
      if (!this.warnedDisabled) {
        this.warnedDisabled = true;
        this.logger.warn(
          'CAPTCHA desactivado (CAPTCHA_ENABLED=false o sin RECAPTCHA_SECRET_KEY): se omite la verificación.',
        );
      }
      return;
    }

    if (!token) {
      throw new BadRequestException('CAPTCHA inválido. Intenta de nuevo.');
    }

    try {
      const response = await fetch(
        'https://www.google.com/recaptcha/api/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            secret: this.config.get<string>('RECAPTCHA_SECRET_KEY')!,
            response: token,
          }),
        },
      );

      if (!response.ok) {
        throw new ServiceUnavailableException(
          'No se pudo verificar el CAPTCHA. Intenta de nuevo.',
        );
      }

      const data = (await response.json()) as RecaptchaVerifyResponse;

      if (!data.success) {
        this.logger.warn(
          `CAPTCHA rechazado por Google: ${
            data['error-codes']?.join(', ') ?? 'sin detalle'
          }`,
        );
        throw new BadRequestException('CAPTCHA inválido. Intenta de nuevo.');
      }
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }

      this.logger.error(
        'Error al verificar el CAPTCHA con Google',
        error as Error,
      );
      throw new ServiceUnavailableException(
        'No se pudo verificar el CAPTCHA. Intenta de nuevo.',
      );
    }
  }
}
