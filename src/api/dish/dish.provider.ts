import { DataSource } from 'typeorm';
import { DishEntity } from './dish.entity';
import { DishRepositoryProvider } from '../../constants/repositoriesProviders';

export const dishProviders = [
  {
    provide: DishRepositoryProvider,
    useFactory: (dataSource: DataSource) =>
      dataSource.getRepository(DishEntity),
    inject: [DataSource],
  },
];
