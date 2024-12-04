import { Body, Controller, Get, Put } from '@nestjs/common';
import { PuzzleService } from './puzzle.service';
import { PuzzleEntity } from './puzzle.entity';

@Controller('puzzle')
export class PuzzleController {
  constructor(private puzzleService: PuzzleService) {}

  @Get('list')
  getList() {
    return this.puzzleService.getList();
  }

  @Put('create')
  createPuzzle(@Body() puzzle: PuzzleEntity) {
    return this.puzzleService.createPuzzle(puzzle);
  }
}
