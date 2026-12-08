import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateClientDto } from './dto/create-client.dto.js';
import { UpdateClientDto } from './dto/update-client.dto.js';
import { Client } from './entities/client.entity.js';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client)
    private readonly clientsRepo: Repository<Client>,
  ) {}

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase();
  }

  private getAvatar(name: string) {
    return (
      name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() ?? '')
        .join('') || '?'
    );
  }

  async create(createClientDto: CreateClientDto) {
    const email = this.normalizeEmail(createClientDto.email);
    const existing = await this.clientsRepo.findOne({ where: { email } });
    if (existing) throw new ConflictException('Ya existe un cliente con ese correo');

    const client = this.clientsRepo.create({
      ...createClientDto,
      email,
      company: createClientDto.company?.trim() || null,
      avatar: this.getAvatar(createClientDto.name),
    });
    return this.clientsRepo.save(client);
  }

  findAll() {
    return this.clientsRepo.find();
  }

  async findOne(id: string) {
    const client = await this.clientsRepo.findOne({ where: { id } });
    if (!client) throw new NotFoundException('Cliente no encontrado');
    return client;
  }

  findOneIncludingDeleted(id: string) {
    return this.clientsRepo.findOne({ where: { id }, withDeleted: true });
  }

  async findByEmail(email: string) {
    return this.clientsRepo.findOne({
      where: { email: this.normalizeEmail(email) },
    });
  }

  async findOrCreateByEmail(data: CreateClientDto) {
    const email = this.normalizeEmail(data.email);
    const existing = await this.clientsRepo.findOne({ where: { email } });
    if (existing) return existing;

    const client = this.clientsRepo.create({
      ...data,
      email,
      company: data.company?.trim() || null,
      avatar: this.getAvatar(data.name),
    });
    return this.clientsRepo.save(client);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.clientsRepo.softDelete(id);
    return { deleted: true };
  }

  async update(id: string, updateClientDto: UpdateClientDto) {
    const client = await this.findOne(id);

    if (updateClientDto.email) {
      const email = this.normalizeEmail(updateClientDto.email);
      const existing = await this.clientsRepo.findOne({ where: { email } });
      if (existing && existing.id !== id) {
        throw new ConflictException('Ya existe un cliente con ese correo');
      }
      client.email = email;
    }

    if (updateClientDto.name) {
      client.name = updateClientDto.name;
      client.avatar = this.getAvatar(updateClientDto.name);
    }

    if (updateClientDto.phone) client.phone = updateClientDto.phone;
    if (updateClientDto.company !== undefined) {
      client.company = updateClientDto.company.trim() || null;
    }

    return this.clientsRepo.save(client);
  }
}
