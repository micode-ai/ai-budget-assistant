import { AuthenticatedRequest } from '../../common/types';
import { OAuthAuthorizeService } from './oauth-authorize.service';
import { AuthorizeApproveDto, AuthorizePreviewQueryDto } from './dto/authorize.dto';
export declare class OAuthAuthorizeController {
    private readonly authorize;
    constructor(authorize: OAuthAuthorizeService);
    preview(req: AuthenticatedRequest, q: AuthorizePreviewQueryDto): Promise<import("./oauth-authorize.service").AuthorizePreview>;
    approve(req: AuthenticatedRequest, dto: AuthorizeApproveDto): Promise<{
        redirectTo: string;
    }>;
}
