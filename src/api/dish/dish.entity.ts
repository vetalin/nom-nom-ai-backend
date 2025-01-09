import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { RecipeEntity } from '../recipe/recipe.entity';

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

  @OneToOne(() => RecipeEntity, (recipe) => recipe.id)
  recipe: RecipeEntity;
}
