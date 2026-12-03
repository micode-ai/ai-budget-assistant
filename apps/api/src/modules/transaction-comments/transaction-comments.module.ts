import { Module } from '@nestjs/common';
import { TransactionCommentsController } from './transaction-comments.controller';
import { TransactionCommentsService } from './transaction-comments.service';

// PrismaService and NotificationsService are @Global().
@Module({
  controllers: [TransactionCommentsController],
  providers: [TransactionCommentsService],
  exports: [TransactionCommentsService],
})
export class TransactionCommentsModule {}
