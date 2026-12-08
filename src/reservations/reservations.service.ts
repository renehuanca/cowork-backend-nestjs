import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientsService } from '../clients/clients.service.js';
import { SpacesService } from '../spaces/spaces.service.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import { UpdateReservationDto } from './dto/update-reservation.dto.js';
import { Reservation } from './entities/reservation.entity.js';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepo: Repository<Reservation>,
    private readonly clientsService: ClientsService,
    private readonly spacesService: SpacesService,
  ) {}

  private calculateTotal(
    price: number,
    priceUnit: string,
    startTime: string,
    endTime: string,
  ) {
    if (priceUnit === 'hora') {
      const [sh, sm] = startTime.split(':').map(Number);
      const [eh, em] = endTime.split(':').map(Number);
      const hours = Math.max(1, Math.ceil((eh * 60 + em - (sh * 60 + sm)) / 60));
      return price * hours;
    }
    return Number(price);
  }

  async create(dto: CreateReservationDto) {
    const space = await this.spacesService.findOne(dto.spaceId);

    if (!space.available) {
      throw new BadRequestException('El espacio no está disponible');
    }
    if (dto.guests > space.capacity) {
      throw new BadRequestException(
        `El espacio admite máximo ${space.capacity} personas`,
      );
    }
    if (dto.endTime <= dto.startTime) {
      throw new BadRequestException(
        'La hora de fin debe ser mayor a la hora de inicio',
      );
    }

    const client = dto.clientId
      ? await this.clientsService.findOne(dto.clientId)
      : await this.clientsService.findOrCreateByEmail({
          name: dto.name ?? '',
          email: dto.email ?? '',
          phone: dto.phone ?? '',
        });

    const reservation = this.reservationsRepo.create({
      clientId: client.id,
      spaceId: space.id,
      date: dto.date,
      startTime: dto.startTime,
      endTime: dto.endTime,
      guests: dto.guests,
      total: this.calculateTotal(space.price, space.priceUnit, dto.startTime, dto.endTime),
      status: 'Pendiente',
      notes: dto.notes?.trim() || null,
      createdAt: new Date().toISOString().slice(0, 10),
    });

    return this.reservationsRepo.save(reservation);
  }

  async findAll() {
    const reservations = await this.reservationsRepo.find({
      order: { createdAt: 'DESC' },
    });
    return Promise.all(
      reservations.map(async (reservation) => ({
        ...reservation,
        client: await this.clientsService.findOneIncludingDeleted(reservation.clientId),
        space: await this.spacesService.findOneIncludingDeleted(reservation.spaceId),
      })),
    );
  }

  async findOne(id: string) {
    const reservation = await this.reservationsRepo.findOne({
      where: { id },
    });
    if (!reservation) throw new NotFoundException('Reserva no encontrada');
    return reservation;
  }

  async lookupByEmail(email: string) {
    const client = await this.clientsService.findByEmail(email);
    if (!client) return [];

    const reservations = await this.reservationsRepo.find({
      where: { clientId: client.id },
      order: { date: 'DESC' },
    });

    return Promise.all(
      reservations.map(async (reservation) => ({
        reservation,
        space: await this.spacesService.findOneIncludingDeleted(reservation.spaceId),
      })),
    );
  }

  async update(id: string, dto: UpdateReservationDto) {
    const reservation = await this.findOne(id);
    Object.assign(reservation, dto);

    if (dto.startTime || dto.endTime) {
      if (reservation.endTime <= reservation.startTime) {
        throw new BadRequestException(
          'La hora de fin debe ser mayor a la hora de inicio',
        );
      }
      const space = await this.spacesService.findOne(reservation.spaceId);
      reservation.total = this.calculateTotal(
        space.price,
        space.priceUnit,
        reservation.startTime,
        reservation.endTime,
      );
    }

    return this.reservationsRepo.save(reservation);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.reservationsRepo.softDelete(id);
    return { deleted: true };
  }
}
