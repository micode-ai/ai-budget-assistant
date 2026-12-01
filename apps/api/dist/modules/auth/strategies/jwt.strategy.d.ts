import { Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../../users/users.service';
import { LastActiveService } from '../../users/last-active.service';
interface JwtPayload {
    sub: string;
    email: string;
    tv?: number;
}
declare const JwtStrategy_base: new (...args: any[]) => Strategy;
export declare class JwtStrategy extends JwtStrategy_base {
    private readonly configService;
    private readonly usersService;
    private readonly lastActive;
    constructor(configService: ConfigService, usersService: UsersService, lastActive: LastActiveService);
    validate(req: {
        headers?: Record<string, string | string[] | undefined>;
    }, payload: JwtPayload): Promise<{
        id: string;
        email: string;
        name: string;
        currencyCode: string;
        timezone: string;
        defaultAccountId: string | null;
    }>;
}
export {};
