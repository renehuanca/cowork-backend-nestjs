import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import type { ReservationStatus } from '../entities/reservation.entity.js';

export class UpdateReservationDto {
  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  guests?: number;

  @IsOptional()
  @IsIn(['Pendiente', 'Confirmada', 'Cancelada'])
  status?: ReservationStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}
