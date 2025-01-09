import { DataSource } from 'typeorm';

export const createRepositoryProvider = (
  entity: any,
  entityProvider: string,
) => ({
  provide: entityProvider,
  useFactory: (dataSource: DataSource) => dataSource.getRepository(entity),
  inject: [DataSource],
});
