import { Module } from '@nestjs/common';
import { BudgetsModule } from '../budgets/budgets.module';
import { DebtsModule } from '../debts/debts.module';
import { McpEnabledGuard } from '../oauth/guards/mcp-enabled.guard';
import { PriceHistoryModule } from '../price-history/price-history.module';
import { PublicApiModule } from '../public-api/public-api.module';
import { ShoppingListModule } from '../shopping-list/shopping-list.module';
import { McpController } from './mcp.controller';

/**
 * The MCP connector endpoint (`/mcp`): read tools, and since ABA-990 opt-in write tools, over the public API's query functions and
 * mappers (public-read.views.ts), authorized by PublicApiModule's PublicApiAuthorizer — never a second
 * authorization path. BudgetsModule supplies the BudgetsService the budget reads go through;
 * PublicApiModule exports the ONE PublicAnalyticsService (do not provide a second one here).
 * PriceHistoryModule and DebtsModule supply the services the price and debt reads go through (ABA-989);
 * PublicApiModule's write adapters and ShoppingListModule the writes (ABA-990).
 * Design: docs/superpowers/specs/2026-11-12-mcp-connector-design.md.
 */
@Module({
  imports: [PublicApiModule, BudgetsModule, PriceHistoryModule, DebtsModule, ShoppingListModule],
  controllers: [McpController],
  providers: [McpEnabledGuard],
})
export class McpModule {}
