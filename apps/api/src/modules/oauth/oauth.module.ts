import { Module } from '@nestjs/common';
import { DeveloperAppsController } from './developer-apps.controller';
import { OAuthClientsService } from './oauth-clients.service';
import { PublicApiEnabledGuard } from './guards/public-api-enabled.guard';

@Module({
  controllers: [DeveloperAppsController],
  providers: [OAuthClientsService, PublicApiEnabledGuard],
  exports: [OAuthClientsService],
})
export class OAuthModule {}
