import { ConfigService } from '@nestjs/config';
import { TokenPayload } from 'google-auth-library';
export declare class GoogleTokenVerifier {
    private readonly configService;
    private readonly client;
    private readonly audiences;
    constructor(configService: ConfigService);
    verify(idToken: string): Promise<TokenPayload>;
}
