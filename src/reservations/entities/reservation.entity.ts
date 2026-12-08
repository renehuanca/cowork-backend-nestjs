import { Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type ReservationStatus = 'Pendiente' | 'Confirmada' | 'Cancelada';

const decimalToNumber = {
  to: (value: number) => value,
  from: (value: string | number) => Number(value),
};

@Entity()
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  clientId: string;

  @Column()
  spaceId: string;

  @Column()
  date: string;

  @Column()
  startTime: string;

  @Column()
  endTime: string;

  @Column('int')
  guests: number;

  @Column('decimal', { precision: 10, scale: 2, transformer: decimalToNumber })
  total: number;

  @Column({ default: 'Pendiente' })
  status: ReservationStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column()
  createdAt: string;

  @DeleteDateColumn()
  deletedAt: Date | null;
}
