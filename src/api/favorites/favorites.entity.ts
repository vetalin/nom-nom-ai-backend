import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  JoinColumn,
} from 'typeorm';
import { UserEntity } from '../user/user.entity';
import { DishEntity } from '../dish/dish.entity';

@Entity('favorites')
@Unique(['user', 'dish'])
export class FavoritesEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.favorites, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: UserEntity;

  @ManyToOne(() => DishEntity, (dish) => dish.favorites, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'dishId' })
  dish: DishEntity;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
