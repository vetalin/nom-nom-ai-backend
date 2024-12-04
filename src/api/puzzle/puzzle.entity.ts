import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class PuzzleEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  question: string;

  @Column()
  answer: string;
}
