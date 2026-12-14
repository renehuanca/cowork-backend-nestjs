import { Column, DeleteDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class Client {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  email: string;

  @Column()
  phone: string;

  @Column({ type: 'varchar', nullable: true })
  company: string | null;

  @Column()
  avatar: string;

  @DeleteDateColumn()
  deletedAt: Date | null;
}
