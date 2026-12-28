import { Type } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  Matches,
  MaxLength,
  IsIn,
  IsOptional,
  IsBoolean,
  IsInt,
  IsNumber,
  IsObject,
  IsDateString,
  Min,
  Max,
  ArrayMaxSize,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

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

/** Cap for free text that reaches a model. The chat input stops at 4000; voice and share-sheet text have no client cap. */
export const AI_TEXT_MAX_CHARS = 10_000;
export const AI_DESCRIPTION_MAX_CHARS = 2_000;
/** Whisper takes files up to 25 MB, which is about 34M base64 characters. */
export const AI_AUDIO_MAX_BASE64_CHARS = 34_000_000;
/** The vision model takes images up to 20 MB, which is about 27M base64 characters. */
export const AI_IMAGE_MAX_BASE64_CHARS = 28_000_000;
/** `SavingsGoal` amounts are Decimal(12, 2). */
const GOAL_AMOUNT_MAX = 9_999_999_999.99;
const GOAL_STATUSES = ['active', 'paused', 'completed', 'failed'] as const;

/** Optional on a PATCH, but an explicit `null` is still validated (and refused). */
const IfPresent = () => ValidateIf((_object, value) => value !== undefined);

export class TranscribeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_AUDIO_MAX_BASE64_CHARS)
  audio: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;
}

export class ParseTextDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_TEXT_MAX_CHARS)
  text: string;
}

export class CategorizeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_DESCRIPTION_MAX_CHARS)
  description: string;
}

export class ChatMentionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  userId: string;
}

export class ChatMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_TEXT_MAX_CHARS)
  message: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  conversationId?: string;

  @IsOptional()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ChatMentionDto)
  mentions?: ChatMentionDto[];

  @IsOptional()
  @IsBoolean()
  isShared?: boolean;
}

export class ChatActionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  conversationId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  actionId: string;
}

export class ConfirmChatActionDto extends ChatActionDto {
  // A batch card has at most 10 rows.
  @IsOptional()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  @Type(() => Number)
  skipIndexes?: number[];

  // Row index -> edited amount. `applyBatchOverrides` ignores a value that is not a positive number.
  @IsOptional()
  @IsObject()
  amountOverrides?: Record<string, number>;
}

export class RejectChatActionDto extends ChatActionDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class SetConversationSharedDto {
  @IsBoolean()
  isShared: boolean;
}

export class SetConversationPinnedDto {
  @IsBoolean()
  pinned: boolean;
}

export class ExtractTextDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_IMAGE_MAX_BASE64_CHARS)
  imageBase64: string;
}

export class SuggestProjectDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(AI_DESCRIPTION_MAX_CHARS)
  description: string;

  @IsDateString()
  date: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  locationName?: string;
}

export class CreateGoalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @IsNumber()
  @Min(0.01)
  @Max(GOAL_AMOUNT_MAX)
  targetAmount: number;

  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currencyCode: string;

  @IsDateString()
  deadline: string;
}

export class UpdateGoalDto {
  @IfPresent()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @IfPresent()
  @IsNumber()
  @Min(0.01)
  @Max(GOAL_AMOUNT_MAX)
  targetAmount?: number;

  @IfPresent()
  @IsDateString()
  deadline?: string;

  @IfPresent()
  @IsNumber()
  @Min(0)
  @Max(GOAL_AMOUNT_MAX)
  currentAmount?: number;

  @IfPresent()
  @IsIn([...GOAL_STATUSES])
  status?: (typeof GOAL_STATUSES)[number];
}
