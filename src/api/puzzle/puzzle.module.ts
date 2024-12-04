import { Module } from '@nestjs/common';
import { PuzzleController } from './puzzle.controller';
import { PuzzleService } from './puzzle.service';
import { AuthGuard } from '../../guards/auth.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PuzzleEntity } from './puzzle.entity';

@Module({
  imports: [TypeOrmModule.forFeature([PuzzleEntity])],
  providers: [PuzzleService, AuthGuard],
  controllers: [PuzzleController],
})
export class PuzzleModule {}
