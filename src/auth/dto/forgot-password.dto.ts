import { IsEmail, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'admin@gmail.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description: 'Token de reCAPTCHA. Opcional si CAPTCHA_ENABLED=false.',
  })
  @IsOptional()
  @IsString()
  captchaToken?: string;
}
