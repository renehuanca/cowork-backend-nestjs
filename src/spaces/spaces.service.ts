import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CloudinaryService, publicIdFromUrl } from '../storage/cloudinary.service.js';
import { CreateSpaceDto } from './dto/create-space.dto.js';
import { UpdateSpaceDto } from './dto/update-space.dto.js';
import { Space } from './entities/space.entity.js';

@Injectable()
export class SpacesService {
  constructor(
    @InjectRepository(Space)
    private readonly spacesRepo: Repository<Space>,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async create(createSpaceDto: CreateSpaceDto) {
    const space = this.spacesRepo.create({
      ...createSpaceDto,
      features: createSpaceDto.features ?? [],
      available: createSpaceDto.available ?? true,
    });
    return this.spacesRepo.save(space);
  }

  findAll() {
    return this.spacesRepo.find();
  }

  async findOne(id: number) {
    const space = await this.spacesRepo.findOne({ where: { id } });
    if (!space) throw new NotFoundException('Espacio no encontrado');
    return space;
  }

  findOneIncludingDeleted(id: number) {
    return this.spacesRepo.findOne({ where: { id }, withDeleted: true });
  }

  async update(id: number, updateSpaceDto: UpdateSpaceDto) {
    const space = await this.findOne(id);
    Object.assign(space, updateSpaceDto);
    return this.spacesRepo.save(space);
  }

  async remove(id: number) {
    const space = await this.findOne(id);

    const publicId = publicIdFromUrl(space.image);
    if (publicId) await this.cloudinary.deleteImage(publicId);

    await this.spacesRepo.softDelete(id);
    return { deleted: true };
  }
}
