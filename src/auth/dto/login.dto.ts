import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin@gmail.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Password123!' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiPropertyOptional({
    example: 'captcha-token',
    description: 'Token de reCAPTCHA. Opcional si CAPTCHA_ENABLED=false.',
  })
  @IsOptional()
  @IsString()
  captchaToken?: string;
}
