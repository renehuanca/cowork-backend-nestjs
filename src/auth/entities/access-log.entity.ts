import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class AccessLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', nullable: true })
  userId: number | null;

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
