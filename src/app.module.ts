import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { SpacesModule } from './spaces/spaces.module.js';
import { StorageModule } from './storage/storage.module.js';
import { ClientsModule } from './clients/clients.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');

        return {
          type: 'postgres' as const,
          ...(url ? { url } : {
            host: config.get<string>('DB_HOST', 'localhost'),
            port: Number(config.get<string>('DB_PORT', '5432')),
            username: config.get<string>('DB_USER', 'postgres'),
            password: config.get<string>('DB_PASSWORD', 'password'),
            database: config.get<string>('DB_NAME', 'cowork'),
          }),
          ssl: config.get<string>('DB_SSL', 'false') === 'true',
          autoLoadEntities: true,
          synchronize: config.get<string>('DB_SYNCHRONIZE', 'false') === 'true',
        };
      },
    }),
    StorageModule,
    SpacesModule,
    ClientsModule,
    ReservationsModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
