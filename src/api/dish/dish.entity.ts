import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class DishEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  query: string;

  @Column()
  ingredients: string;
}
