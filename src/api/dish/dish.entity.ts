import {
  Column,
  Entity,
  OneToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RecipeEntity } from '../recipe/recipe.entity';
import { FavoritesEntity } from '../favorites/favorites.entity';
import { Search } from '../mainSearch/entities/search.entity';

@Entity('dish')
export class DishEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column()
  query: string;

  @Column()
  ingredients: string;

  @Column({ nullable: true })
  calories: number;

  @Column({ nullable: true })
  cookingTimeSeconds: number;

  @Column({ nullable: true })
  difficultyLevel: number;

  @Column({ nullable: true })
  imgUrl: string;

  @Column({ default: false })
  isImageGenerated: boolean;

  @ManyToOne(() => Search, (search) => search.dishes)
  @JoinColumn()
  search: Search;

  @OneToOne(() => RecipeEntity, (recipe) => recipe.id)
  recipe: RecipeEntity;

  @OneToMany(() => FavoritesEntity, (favorites) => favorites.dish)
  favorites: FavoritesEntity[];
}
