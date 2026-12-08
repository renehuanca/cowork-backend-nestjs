import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Not, Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { User } from './entities/user.entity.js';
import { assertStrongEnoughPassword, getPasswordStrength } from './password-strength.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  private publicUser(user: User) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  async findAll() {
    const users = await this.usersRepo.find({ order: { name: 'ASC' } });
    return users.map((user) => this.publicUser(user));
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const exists = await this.usersRepo.findOne({ where: { email } });
    if (exists) throw new ConflictException('Ya existe un usuario con ese correo');

    assertStrongEnoughPassword(dto.password);
    const user = await this.usersRepo.save(
      this.usersRepo.create({
        name: dto.name.trim(),
        email,
        role: dto.role,
        passwordHash: await bcrypt.hash(dto.password, 10),
        failedLoginAttempts: 0,
        lockUntil: null,
      }),
    );

    return { ...this.publicUser(user), strength: getPasswordStrength(dto.password) };
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const exists = await this.usersRepo.findOne({ where: { email } });
      if (exists && exists.id !== id) {
        throw new ConflictException('Ya existe un usuario con ese correo');
      }
      user.email = email;
    }

    if (dto.name) user.name = dto.name.trim();

    if (dto.role && dto.role !== user.role) {
      if (user.role === 'ADMIN') await this.ensureAnotherAdmin(id);
      user.role = dto.role;
    }

    if (dto.password) {
      assertStrongEnoughPassword(dto.password);
      user.passwordHash = await bcrypt.hash(dto.password, 10);
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
    }

    await this.usersRepo.save(user);
    return this.publicUser(user);
  }

  async remove(id: string, currentUserId: string) {
    if (id === currentUserId) {
      throw new BadRequestException('No puedes eliminar tu propia cuenta');
    }

    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    if (user.role === 'ADMIN') await this.ensureAnotherAdmin(id);

    await this.usersRepo.remove(user);
    return { deleted: true };
  }

  private async ensureAnotherAdmin(excludeId: string) {
    const others = await this.usersRepo.count({
      where: { role: 'ADMIN', id: Not(excludeId) },
    });
    if (others === 0) {
      throw new BadRequestException('Debe existir al menos un administrador');
    }
  }
}
