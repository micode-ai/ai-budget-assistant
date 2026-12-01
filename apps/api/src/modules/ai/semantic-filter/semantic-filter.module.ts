import { Module } from '@nestjs/common';
import { SemanticExpenseFilterService } from './semantic-expense-filter.service';

@Module({
  providers: [SemanticExpenseFilterService],
  exports: [SemanticExpenseFilterService],
})
export class SemanticFilterModule {}
