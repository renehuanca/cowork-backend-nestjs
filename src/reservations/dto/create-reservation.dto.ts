import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateReservationDto {
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  clientId?: number;

  @ValidateIf((o) => !o.clientId)
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ValidateIf((o) => !o.clientId)
  @IsEmail()
  email?: string;

  @ValidateIf((o) => !o.clientId)
  @IsString()
  @IsNotEmpty()
  phone?: string;

  @IsInt()
  @Type(() => Number)
  spaceId: number;

  @IsString()
  @IsNotEmpty()
  date: string;

  @IsString()
  @IsNotEmpty()
  startTime: string;

  @IsString()
  @IsNotEmpty()
  endTime: string;

  @IsInt()
  @Min(1)
  guests: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
