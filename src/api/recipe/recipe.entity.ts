import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DishEntity } from '../dish/dish.entity';

@Entity()
export class RecipeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => DishEntity, (dish) => dish.id)
  @JoinColumn({ name: 'dishId' })
  dish: DishEntity;

  @Column()
  recipe: string;
}
