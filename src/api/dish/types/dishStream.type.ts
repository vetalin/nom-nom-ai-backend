import { DishEntity } from '../dish.entity';

export type DishStream = {
  index?: number;
  dish: DishEntity;
  done?: boolean;
};
