import { BadRequestException } from '@nestjs/common';

export type PasswordStrength = 'debil' | 'intermedia' | 'fuerte';

export function getPasswordStrength(password: string): PasswordStrength {
  const hasMin = password.length >= 8;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  if (hasMin && hasLower && hasUpper && hasNumber && hasSymbol) return 'fuerte';
  if (hasMin && (hasLower || hasUpper) && hasNumber) return 'intermedia';
  return 'debil';
}

export function assertStrongEnoughPassword(password: string) {
  const strength = getPasswordStrength(password);
  if (strength === 'debil') {
    throw new BadRequestException(
      'La contraseña es débil. Usa al menos 8 caracteres, letras y números.',
    );
  }
  return strength;
}
