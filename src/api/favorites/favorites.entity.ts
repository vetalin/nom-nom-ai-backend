import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { UserEntity } from '../user/user.entity';
import { DishEntity } from '../dish/dish.entity';
import { BaseEntity } from '../../common/base.entity';

@Entity('favorites')
@Unique(['user', 'dish'])
export class FavoritesEntity extends BaseEntity {
  @ManyToOne(() => UserEntity, (user) => user.favorites, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @ManyToOne(() => DishEntity, (dish) => dish.favorites, {
    onDelete: 'CASCADE',
  })
  dish: DishEntity;
}
