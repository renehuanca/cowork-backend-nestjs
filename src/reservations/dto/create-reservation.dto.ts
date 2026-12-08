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
  @IsString()
  clientId?: string;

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

  @IsString()
  @IsNotEmpty()
  spaceId: string;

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
