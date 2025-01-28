import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../common/base.entity';

export type SearchView = 'dishes';

@Entity()
export class Search extends BaseEntity {
  @Column()
  text: string;

  @Column()
  latinText: string;

  @Column()
  valid: boolean;

  @Column()
  view: SearchView;

  @Column({ nullable: true })
  reason?: string;

  constructor(
    text: string,
    latinText: string,
    valid: boolean,
    view: SearchView,
    reason?: string,
  ) {
    super();
    this.text = text;
    this.latinText = latinText;
    this.valid = valid;
    this.view = view;
    this.reason = reason;
  }
}
