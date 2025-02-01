import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
} from 'typeorm';
import { RecipeEntity } from './recipe.entity';
import { UserEntity } from '../user/user.entity';
import { BaseEntity } from '@app/common/base.entity';

@Entity('recipe_chat')
export class RecipeChatEntity extends BaseEntity {
  @Column('jsonb', { default: [] })
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;

  @ManyToOne(() => RecipeEntity, (recipe) => recipe.recipeChats, {
    onDelete: 'CASCADE',
  })
  recipe: RecipeEntity;

  @ManyToOne(() => UserEntity, (user) => user.recipeChats, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;
}
