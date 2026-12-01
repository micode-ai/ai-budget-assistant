import { AppVersionsService } from './app-versions.service';
import { CheckAppVersionQueryDto } from './dto';
export declare class AppVersionsController {
    private readonly service;
    constructor(service: AppVersionsService);
    check(q: CheckAppVersionQueryDto): Promise<import("@budget/shared-types").AppVersionCheckResponse>;
}
