import type { AuthenticatedRequest } from '../../common/types';
import { RestoreCredentialsService } from './restore-credentials.service';
import { VerifyRestoreRegistrationDto } from './dto';
export declare class RestoreCredentialRegistrationController {
    private readonly service;
    constructor(service: RestoreCredentialsService);
    getOptions(req: AuthenticatedRequest): Promise<import("@simplewebauthn/server").PublicKeyCredentialCreationOptionsJSON>;
    register(req: AuthenticatedRequest, dto: VerifyRestoreRegistrationDto): Promise<{
        ok: true;
    }>;
    remove(req: AuthenticatedRequest): Promise<void>;
}
