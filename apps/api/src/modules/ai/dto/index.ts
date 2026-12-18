import { IsString, IsNotEmpty, Matches, MaxLength, IsIn, IsOptional } from 'class-validator';

// Same gap `SettleUpPayDto` (modules/trip-settle-up/dto/index.ts) documents:
// a bare shared-types interface carries no class-validator decorators, so
// NestJS's global ValidationPipe (whitelist + forbidNonWhitelisted) silently
// skips it — there is no metatype to reflect on. This local decorated class
// is the one actually bound in the controller's @Body().
export class UpdateConversationTitleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;
}

export class PinChatQuestionDto {
  @IsString()
  @IsNotEmpty()
  // The service trims before storing, so whitespace-only text would become an empty pin.
  @Matches(/\S/, { message: 'text must not be blank' })
  @MaxLength(500)
  text: string;
}

export const CHAT_FEEDBACK_REASONS = ['wrong_numbers', 'misunderstood', 'wrong_action', 'other'] as const;

export class ChatFeedbackDto {
  @IsIn(['up', 'down'])
  rating: 'up' | 'down';

  @IsOptional()
  @IsIn([...CHAT_FEEDBACK_REASONS])
  reason?: (typeof CHAT_FEEDBACK_REASONS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(280)
  comment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;
}
