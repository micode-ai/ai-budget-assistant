import { Module } from '@nestjs/common';
import { SemanticExpenseFilterService } from './semantic-expense-filter.service';
import { SemanticNameMatcherService } from './semantic-name-matcher.service';

@Module({
  providers: [SemanticExpenseFilterService, SemanticNameMatcherService],
  exports: [SemanticExpenseFilterService, SemanticNameMatcherService],
})
export class SemanticFilterModule {}
