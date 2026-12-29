import {
  Controller, Post, Get, Delete, Param, Body, UseGuards, Req,
  UseInterceptors, UploadedFile, Query, HttpCode, BadRequestException,
} from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportBankService } from './import-bank.service';
import { ImportBankAiPreviewService } from './ai-preview.service';
import { ImportAccountSuggestionService } from './import-account-suggestion.service';
import { MappingService } from './mapping/mapping.service';
import { BankImportCommitBodyDto, CreateMappingBodyDto, RequestBankBodyDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';
import { PDF_PASSWORD_MAX_LENGTH } from '../../common/pdf/pdf-password';
import type { AuthenticatedRequest } from '../../common/types';
import type { BankParser } from './parsers/parser.interface';

@Controller('import/bank')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class ImportBankController {
  constructor(
    private readonly service: ImportBankService,
    private readonly mapping: MappingService,
    private readonly aiPreview: ImportBankAiPreviewService,
    private readonly accountSuggestions: ImportAccountSuggestionService,
  ) {}

  @Post('preview')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async preview(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: {
      mapping?: string;
      delimiter?: string;
      amountFormat?: 'polish' | 'standard';
      dateFormat?: 'auto' | 'DD.MM.YYYY' | 'DD-MM-YYYY' | 'YYYY-MM-DD';
      password?: string;
    } = {},
    @Query('bankId') bankId?: BankParser['id'],
    @Query('mappingId') mappingId?: string,
    @Query('encoding') encoding?: 'auto' | 'utf-8' | 'windows-1250',
  ) {
    let inlineMapping: import('@budget/shared-types').ColumnMapping | undefined;
    if (body.mapping) {
      try { inlineMapping = JSON.parse(body.mapping); } catch { /* ignore malformed JSON */ }
    }
    // Preview never grants AI-import consent itself — only the dedicated,
    // ViewerBlockGuard-protected POST /import/bank/ai-consent does (see
    // ImportBankService.resolveAiConsent / grantAiConsent). The client flow
    // is: preview -> needs_ai_consent -> user accepts -> POST /ai-consent ->
    // re-request preview.
    // A multipart body with no `file` part (the web client once appended a
    // plain object, which a browser sends as the string "[object Object]")
    // must be a 400, not a TypeError 500 (Sentry AI-BUDGET-V).
    if (!file?.buffer) throw new BadRequestException('No file uploaded');
    // Inline-typed body: no ValidationPipe, so check the shape here.
    const password =
      typeof body.password === 'string' && body.password.length <= PDF_PASSWORD_MAX_LENGTH
        ? body.password || undefined
        : undefined;
    const preview = await this.service.parsePreview(req.accountId, req.user.id, file.buffer, {
      bankId, mappingId, encoding,
      inlineMapping,
      delimiter: body.delimiter,
      amountFormat: body.amountFormat,
      dateFormat: body.dateFormat,
      password,
    });
    return this.accountSuggestions.attach(req.accountId, req.user.id, preview);
  }

  /**
   * Record the account's one-time consent to send statement fragments to the
   * AI provider. Writes account-wide state, so viewers are blocked.
   */
  @Post('ai-consent')
  @UseGuards(new ViewerBlockGuard(), ThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  aiConsent(@Req() req: AuthenticatedRequest) {
    return this.aiPreview.grantAiConsent(req.accountId);
  }

  @Post('commit')
  // Viewers may preview but not write (ABA-807).
  @UseGuards(new ViewerBlockGuard())
  commit(@Req() req: AuthenticatedRequest, @Body() dto: BankImportCommitBodyDto) {
    return this.service.commit(req.accountId, req.user.id, dto);
  }

  @Get('mappings')
  listMappings(@Req() req: AuthenticatedRequest) {
    return this.mapping.list(req.accountId);
  }

  @Post('mappings')
  @UseGuards(new ViewerBlockGuard())
  createMapping(@Req() req: AuthenticatedRequest, @Body() dto: CreateMappingBodyDto) {
    return this.mapping.create(req.accountId, dto);
  }

  @Delete('mappings/:id')
  @UseGuards(new ViewerBlockGuard())
  @HttpCode(204)
  deleteMapping(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.mapping.delete(req.accountId, id);
  }

  // Lets users ask us to support a new bank by sending the bank name + an
  // example statement. The request is delivered to the ops Telegram chat
  // (the app owner), never to the requesting user.
  // Open to viewers on purpose: it writes nothing to the account.
  @Post('request-bank')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 600000 } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  requestBank(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: RequestBankBodyDto,
  ) {
    return this.service.requestBank(
      { name: req.user.name, email: req.user.email },
      dto,
      file,
    );
  }
}
