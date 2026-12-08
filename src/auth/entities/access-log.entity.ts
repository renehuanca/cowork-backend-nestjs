import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class AccessLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', nullable: true })
  userId: string | null;

  @Column()
  email: string;

  @Column()
  ip: string;

  @Column()
  event: 'INGRESO' | 'SALIDA' | 'FALLIDO';

  @Column()
  userAgent: string;

  @CreateDateColumn()
  createdAt: Date;
}
