import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { RecipeEntity } from '../recipe/recipe.entity';
import { UserEntity } from '../user/user.entity';

@Entity('favorites')
@Unique(['user', 'recipe'])
export class FavoritesEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.favorites, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @ManyToOne(() => RecipeEntity, (recipe) => recipe.favorites, {
    onDelete: 'CASCADE',
  })
  recipe: RecipeEntity;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
