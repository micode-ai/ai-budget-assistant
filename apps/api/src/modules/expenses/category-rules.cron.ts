import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service';
import { applyChildCategoryRules } from '../children/child-category-rules.util';
import { applyVehicleCategoryRules } from '../vehicles/vehicle-cost-rules.util';
import { applyPetCategoryRules } from '../pets/pet-cost-rules.util';

interface CatchUp {
  name: string;
  accounts: () => Promise<{ accountId: string }[]>;
  apply: (accountId: string) => Promise<{ attributed: number }>;
}

/**
 * Daily catch-up for the category rules of children (ABA-802), vehicles
 * (ABA-803) and pets (ABA-833). The expense write paths apply the rules as they
 * go; bank imports, recurring and subscription crons write expenses without
 * passing through them. Only accounts that have a rule are visited.
 */
@Injectable()
export class CategoryRulesCron {
  private readonly logger = new Logger(CategoryRulesCron.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron('30 4 * * *')
  async run(): Promise<void> {
    const catchUps: CatchUp[] = [
      {
        name: 'child',
        accounts: () =>
          this.prisma.child.findMany({
            where: { isDeleted: false, archivedAt: null, NOT: { categoryIds: { isEmpty: true } } },
            select: { accountId: true },
            distinct: ['accountId'],
          }),
        apply: (accountId) => applyChildCategoryRules(this.prisma, accountId),
      },
      {
        name: 'vehicle',
        accounts: () =>
          this.prisma.vehicle.findMany({
            where: { isDeleted: false, NOT: { categoryRules: { equals: [] } } },
            select: { accountId: true },
            distinct: ['accountId'],
          }),
        apply: (accountId) => applyVehicleCategoryRules(this.prisma, accountId),
      },
      {
        name: 'pet',
        accounts: () =>
          this.prisma.pet.findMany({
            where: { isDeleted: false, NOT: { categoryRules: { equals: [] } } },
            select: { accountId: true },
            distinct: ['accountId'],
          }),
        apply: (accountId) => applyPetCategoryRules(this.prisma, accountId),
      },
    ];
    // One after another, and a failure stays with its account or its kind of rule.
    for (const catchUp of catchUps) await this.catchUp(catchUp);
  }

  private async catchUp({ name, accounts, apply }: CatchUp): Promise<void> {
    try {
      const rows = await accounts();
      let attributed = 0;
      for (const { accountId } of rows) {
        try {
          attributed += (await apply(accountId)).attributed;
        } catch (e) {
          this.logger.warn(`${name} category rules failed for an account: ${(e as Error).message}`);
        }
      }
      this.logger.log(`${name} category rules: ${rows.length} accounts, ${attributed} expenses attributed`);
    } catch (e) {
      this.logger.warn(`${name} category rules: could not list accounts: ${(e as Error).message}`);
    }
  }
}
