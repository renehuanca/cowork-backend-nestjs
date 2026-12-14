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

  constructor(private readonly config: ConfigService) {}

  async verify(token: string) {
    const secret = this.config.get<string>('RECAPTCHA_SECRET_KEY');

    // Modo demo: si no hay secret configurado, no bloquea.
    if (!secret) {
      this.logger.warn(
        'RECAPTCHA_SECRET_KEY no configurado: se omite la verificación del CAPTCHA.',
      );
      return;
    }

    try {
      const response = await fetch(
        'https://www.google.com/recaptcha/api/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ secret, response: token }),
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
