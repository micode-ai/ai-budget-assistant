import type OpenAI from 'openai';
import type { Logger } from '@nestjs/common';
export declare function logCacheUsage(logger: Logger, label: string, usage: OpenAI.Completions.CompletionUsage | undefined): void;
