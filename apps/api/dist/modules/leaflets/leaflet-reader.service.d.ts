import { ConfigService } from '@nestjs/config';
import type { BasketProduct } from './leaflet-basket.util';
import { type NormalizedLeafletPage } from './leaflet-page.util';
export declare function buildLeafletPrompt(basket: BasketProduct[], accountCurrency: string): string;
export declare class LeafletReaderService {
    private readonly configService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService);
    readPage(imageBase64: string, mimeType: string, basket: BasketProduct[], accountCurrency: string): Promise<NormalizedLeafletPage>;
}
