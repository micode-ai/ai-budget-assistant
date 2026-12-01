import { ConfigService } from '@nestjs/config';
import type { BasketProduct } from './leaflet-basket.util';
import type { ConfirmedPromo } from './community-promo.service';
export interface PromoBasketPair {
    promoIndex: number;
    basketName: string;
}
export declare function buildPushMatchPrompt(basket: BasketProduct[], promos: ConfirmedPromo[]): string;
export declare class LeafletPushMatchService {
    private readonly configService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService);
    match(basket: BasketProduct[], promos: ConfirmedPromo[]): Promise<PromoBasketPair[]>;
}
