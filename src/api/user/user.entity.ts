import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Unique,
  OneToMany,
} from 'typeorm';
import { FavoritesEntity } from '../favorites/favorites.entity';
import { RecipeChatEntity } from '../recipe/recipe-chat.entity';
import { BaseEntity } from '../../common/base.entity';

export enum UserRole {
  FREE = 'FREE',
  PREMIUM = 'PREMIUM',
}

@Entity('user')
export class UserEntity extends BaseEntity {
  @Column({ nullable: true })
  @Unique(['email'])
  email?: string;

  @Column({ nullable: true })
  password?: string;

  @Column({ nullable: true })
  username?: string;

  @Column({ nullable: true })
  firstName?: string;

  @Column({ nullable: true })
  lastName?: string;

  @Column({ nullable: true })
  photoUrl?: string;

  @Column({ nullable: true })
  telegramId?: number;

  @Column({ default: false })
  isEmailVerified: boolean;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.FREE,
  })
  role: UserRole;

  @Column({ nullable: true })
  subscriptionExpiresAt?: Date;

  @Column({ nullable: true })
  paymentMethodId?: string;

  @Column({ nullable: true })
  paymentMethodInfo?: string;

  @Column({ default: false })
  autoRenewalEnabled: boolean;

  @Column({ nullable: true })
  nextPaymentDate?: Date;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  fixedSubscriptionPrice?: number;

  @Column({ nullable: true })
  verificationCode?: string;

  @Column({ nullable: true })
  verificationCodeExpires?: Date;

  @Column({ nullable: true })
  resetPasswordToken?: string;

  @Column({ nullable: true })
  resetPasswordExpires?: Date;

  @OneToMany(() => FavoritesEntity, (favorites) => favorites.user)
  favorites: FavoritesEntity[];

  @OneToMany(() => RecipeChatEntity, (recipeChat) => recipeChat.user)
  recipeChats: RecipeChatEntity[];
}
