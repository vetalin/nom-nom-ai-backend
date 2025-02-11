import { DishEntity } from '../dish.entity';

export interface DishStream {
  index: number;
  dish: DishEntity;
  done?: boolean;
  nextCursor?: string | null;
}
