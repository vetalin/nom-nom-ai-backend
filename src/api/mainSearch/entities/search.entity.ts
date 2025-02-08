import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../common/base.entity';
import { DishEntity } from '../../dish/dish.entity';

export type SearchView = 'dishes';

@Entity()
export class Search extends BaseEntity {
  @Column()
  text: string;

  @Column()
  uriText: string;

  @Column()
  valid: boolean;

  @Column()
  view: SearchView;

  @Column({ nullable: true })
  reason?: string;

  @OneToMany(() => DishEntity, (dish) => dish.search)
  dishes: DishEntity[];

  constructor(
    text: string,
    uriText: string,
    valid: boolean,
    view: SearchView,
    reason?: string,
  ) {
    super();
    this.text = text;
    this.uriText = uriText;
    this.valid = valid;
    this.view = view;
    this.reason = reason;
  }
}
