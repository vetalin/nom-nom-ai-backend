import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { DishEntity } from '../dish/dish.entity';
import { RecipeChatEntity } from './recipe-chat.entity';
import { BaseEntity } from '../../common/base.entity';

@Entity('recipe')
export class RecipeEntity extends BaseEntity {
  @OneToOne(() => DishEntity, (dish) => dish.id)
  @JoinColumn({ name: 'dishId' })
  dish: DishEntity;

  @Column()
  recipe: string;

  @Column({ default: '' })
  ingredients: string;

  @OneToMany(() => RecipeChatEntity, (recipeChat) => recipeChat.recipe)
  recipeChats: RecipeChatEntity[];
}
