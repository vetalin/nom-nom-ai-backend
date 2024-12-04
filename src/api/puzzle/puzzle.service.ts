import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PuzzleEntity } from './puzzle.entity';
import { Repository } from 'typeorm';

@Injectable()
export class PuzzleService {
  constructor(
    @InjectRepository(PuzzleEntity)
    private readonly puzzleRepository: Repository<PuzzleEntity>,
  ) {}

  async createPuzzle(puzzle: PuzzleEntity): Promise<PuzzleEntity> {
    return this.puzzleRepository.save(puzzle);
  }

  getList() {
    return this.puzzleRepository.find();
  }
}
