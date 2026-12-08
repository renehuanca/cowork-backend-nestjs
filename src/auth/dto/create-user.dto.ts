import { IsEmail, IsIn, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { USER_ROLES } from '../entities/user.entity.js';
import type { UserRole } from '../entities/user.entity.js';

export class CreateUserDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'recepcion@coworksopocachi.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ enum: USER_ROLES, example: 'RECEPTIONIST' })
  @IsIn(USER_ROLES)
  role: UserRole;
}
