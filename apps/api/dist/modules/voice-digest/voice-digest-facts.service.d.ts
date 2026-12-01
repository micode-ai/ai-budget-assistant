import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { SafeToSpendService } from '../insights/safe-to-spend.service';
import { InflationShieldService } from '../insights/inflation-shield.service';
import { ShoppingListService } from '../shopping-list/shopping-list.service';
import { RealSalaryService } from '../insights/real-salary/real-salary.service';
import { CoicopClassifierService } from '../insights/real-salary/coicop-classifier.service';
import type { DigestInputs } from './digest-facts.util';
export declare class VoiceDigestFactsService {
    private readonly prisma;
    private readonly exchangeRateService;
    private readonly safeToSpend;
    private readonly inflationShield;
    private readonly shoppingList;
    private readonly realSalary;
    private readonly coicopClassifier;
    private readonly logger;
    constructor(prisma: PrismaService, exchangeRateService: ExchangeRateService, safeToSpend: SafeToSpendService, inflationShield: InflationShieldService, shoppingList: ShoppingListService, realSalary: RealSalaryService, coicopClassifier: CoicopClassifierService);
    gather(accountId: string, userId: string, baseCurrency: string, now: Date): Promise<DigestInputs>;
    private loadSpend;
    private loadSafeToSpend;
    private loadShieldItem;
    private loadRestockNames;
    private loadRealChangePct;
}
