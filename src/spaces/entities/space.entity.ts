import { Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

const decimalToNumber = {
  to: (value: number) => value,
  from: (value: string | number) => Number(value),
};

@Entity()
export class Space {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  type: string;

  @Column('text')
  description: string;

  @Column('int')
  capacity: number;

  @Column('decimal', { precision: 10, scale: 2, transformer: decimalToNumber })
  price: number;

  @Column()
  priceUnit: string;

  @Column()
  image: string;

  @Column('simple-array')
  features: string[];

  @Column({ default: true })
  available: boolean;

  @DeleteDateColumn()
  deletedAt: Date | null;
}
