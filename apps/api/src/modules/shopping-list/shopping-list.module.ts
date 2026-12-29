import { Module } from '@nestjs/common';
import { ShoppingListController } from './shopping-list.controller';
import { ShoppingListGuestController } from './shopping-list-guest.controller';
import { ShoppingListService } from './shopping-list.service';
import { ShoppingListTemplateService } from './shopping-list-template.service';
import { ShoppingListPhotoService } from './shopping-list-photo.service';
import { ShoppingReminderCron } from './shopping-reminder.cron';
import { ShoppingNotificationLedger } from './shopping-notification-ledger.service';

@Module({
  controllers: [ShoppingListController, ShoppingListGuestController],
  providers: [
    ShoppingListService,
    ShoppingListTemplateService,
    ShoppingListPhotoService,
    ShoppingReminderCron,
    ShoppingNotificationLedger,
  ],
  exports: [ShoppingListService, ShoppingListTemplateService, ShoppingListPhotoService],
})
export class ShoppingListModule {}
