import type { Request, Response } from 'express';
import { OAuthRegisterService } from './oauth-register.service';
import type { RegistrationResponse } from './dto/register.dto';
export declare function clientIp(req: Pick<Request, 'headers' | 'ip'>): string;
export declare class OAuthRegisterController {
    private readonly registrations;
    constructor(registrations: OAuthRegisterService);
    register(body: Record<string, unknown>, req: Request, res: Response): Promise<RegistrationResponse>;
}
