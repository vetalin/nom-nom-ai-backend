import {
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DishEntity } from '../dish/dish.entity';
import { FavoritesEntity } from '../favorites/favorites.entity';
import { RecipeChatEntity } from './recipe-chat.entity';

@Entity('recipe')
export class RecipeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => DishEntity, (dish) => dish.id)
  @JoinColumn({ name: 'dishId' })
  dish: DishEntity;

  @Column()
  recipe: string;

  @OneToMany(() => FavoritesEntity, (favorites) => favorites.recipe)
  favorites: FavoritesEntity[];

  @OneToMany(() => RecipeChatEntity, (recipeChat) => recipeChat.recipe)
  recipeChats: RecipeChatEntity[];
}
