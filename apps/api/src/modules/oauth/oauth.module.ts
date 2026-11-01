import { Module } from '@nestjs/common';
import { DeveloperAppsController } from './developer-apps.controller';
import { OAuthAuthorizeController } from './oauth-authorize.controller';
import { OAuthAuthorizeService } from './oauth-authorize.service';
import { OAuthGrantsService } from './oauth-grants.service';
import { OAuthClientsService } from './oauth-clients.service';
import { PublicApiEnabledGuard } from './guards/public-api-enabled.guard';

@Module({
  controllers: [DeveloperAppsController, OAuthAuthorizeController],
  providers: [OAuthClientsService, OAuthGrantsService, OAuthAuthorizeService, PublicApiEnabledGuard],
  exports: [OAuthClientsService, OAuthGrantsService],
})
export class OAuthModule {}
