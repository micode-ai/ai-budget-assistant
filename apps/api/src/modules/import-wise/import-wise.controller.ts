import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportWiseService } from './import-wise.service';
import { WiseImportCommitDto } from './dto';
import { ImportAccountSuggestionService } from '../import-bank/import-account-suggestion.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccountContextGuard } from '../../common/middleware/account-context.middleware';
import { AuthenticatedRequest } from '../../common/types';
import { ViewerBlockGuard } from '../accounts/guards/account-role.guard';

@Controller('import/wise')
@UseGuards(JwtAuthGuard, AccountContextGuard)
export class ImportWiseController {
  constructor(
    private readonly service: ImportWiseService,
    private readonly accountSuggestions: ImportAccountSuggestionService,
  ) {}

  @Post('preview')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  async preview(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    // No `file` part must be a 400, not a TypeError 500 (Sentry AI-BUDGET-V).
    if (!file?.buffer) throw new BadRequestException('No file uploaded');
    const preview = await this.service.parsePreview(req.accountId, req.user.id, file.buffer);
    return this.accountSuggestions.attach(req.accountId, req.user.id, {
      ...preview,
      status: 'parsed',
      detectedBankId: 'wise',
    });
  }

  /** Installed apps older than 1.59.0; newer ones commit through `POST /import/bank/commit`. */
  @Post('commit')
  // Viewers may preview but not write (ABA-807).
  @UseGuards(new ViewerBlockGuard())
  commit(@Req() req: AuthenticatedRequest, @Body() dto: WiseImportCommitDto) {
    return this.service.commit(req.accountId, req.user.id, dto);
  }
}
