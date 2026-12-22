import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { privateExpenseMiddleware } from '../common/privacy/private-expense.middleware';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
    });
    // Private expenses are redacted here, for every read path at once. `?.` for spec doubles.
    this.$use?.(privateExpenseMiddleware());
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async cleanDatabase() {
    if (process.env.NODE_ENV !== 'production') {
      // Order matters due to foreign key constraints
      await this.$transaction([
        this.chatMessage.deleteMany(),
        this.chatConversation.deleteMany(),
        this.budgetAlert.deleteMany(),
        this.expense.deleteMany(),
        this.budget.deleteMany(),
        this.category.deleteMany(),
        this.syncLog.deleteMany(),
        this.user.deleteMany(),
      ]);
    }
  }
}
