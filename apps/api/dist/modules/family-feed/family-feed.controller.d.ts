import { FamilyFeedService } from './family-feed.service';
import { ReactToFeedEventApiDto } from './dto';
import type { AuthenticatedRequest } from '../../common/types/index';
export declare class FamilyFeedController {
    private readonly svc;
    constructor(svc: FamilyFeedService);
    getFeed(req: AuthenticatedRequest, limit?: number): Promise<import("@budget/shared-types").FeedGroup[]>;
    react(req: AuthenticatedRequest, eventId: string, dto: ReactToFeedEventApiDto): Promise<void>;
    removeReaction(req: AuthenticatedRequest, eventId: string): Promise<void>;
}
