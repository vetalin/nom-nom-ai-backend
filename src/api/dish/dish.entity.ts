import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { RecipeEntity } from '../recipe/recipe.entity';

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

  @OneToOne(() => RecipeEntity, (recipe) => recipe.id)
  recipe: RecipeEntity;
}
