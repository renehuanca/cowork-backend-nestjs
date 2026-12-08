import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class TurnstileService {
  constructor(private readonly config: ConfigService) {}

  async verify(token: string) {
    const secret = this.config.get<string>('TURNSTILE_SECRET_KEY');

    // Modo demo: si no hay secret configurado, no bloquea.
    if (!secret) return;

    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: token }),
      },
    );

    const data = (await response.json()) as { success?: boolean };
    if (!data.success) {
      throw new BadRequestException('CAPTCHA inválido. Intenta de nuevo.');
    }
  }
}
