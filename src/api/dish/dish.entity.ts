import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class DishEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column()
  query: string;

  @Column()
  ingredients: string;
}
