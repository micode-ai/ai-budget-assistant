import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { createOpenAi } from '../../common/utils/openai-client';
import type { UtilityDocumentReading } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { AI_MODELS } from '../ai/services/ai-models';
import { NO_REASONING } from '../ai/services/model-resolver';
import { ReceiptPdfService } from '../ai/services/receipt-pdf.service';
import { logCacheUsage } from '../ai/utils/log-cache-usage';
import { decodeExpenseDocument } from '../expenses/expense-documents.util';
import { assertNotOthersPrivate } from '../expenses/expense-privacy.util';
import { ReadUtilityDocumentDto } from './dto';
import { UTILITY_DOCUMENT_FORMAT, UTILITY_DOCUMENT_PROMPT, normalizeUtilityDocument } from './utility-document.util';

const MAX_TEXT_CHARS = 30_000;
const MAX_PAGES = 4;
const TIMEOUT_MS = 60_000;

/**
 * Reads a utility bill or a payment schedule on the user's request. The file goes to the model only
 * from here, nothing is stored, and the text (a name, an address) never reaches the logs.
 */
@Injectable()
export class UtilityDocumentService {
  private readonly logger = new Logger(UtilityDocumentService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pdf: ReceiptPdfService,
    config: ConfigService,
  ) {
    this.openai = createOpenAi(config.get<string>('OPENAI_API_KEY'), 'recognition');
  }

  async read(accountId: string, dto: ReadUtilityDocumentDto): Promise<UtilityDocumentReading> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { encryptionTier: true },
    });
    // From tier 1 the seller and the description are ciphertext on the server; a bill would undo that.
    if ((account?.encryptionTier ?? 0) >= 1) throw new ConflictException('documents_encrypted');
    const files = dto.documentId
      ? [await this.attached(accountId, dto.expenseId, dto.documentId)]
      : dto.receipt
        ? await this.receipt(accountId, dto.expenseId)
        : [decodeExpenseDocument(dto)];
    const content = (await Promise.all(files.map((f) => this.content(f.mimeType, f.data)))).flat();
    let answer: string;
    try {
      const response = await this.openai.chat.completions.create(
        {
          model: AI_MODELS.utilityDocument,
          ...NO_REASONING,
          messages: [
            { role: 'system', content: UTILITY_DOCUMENT_PROMPT },
            { role: 'user', content },
          ],
          max_completion_tokens: 6000,
          temperature: 0,
          response_format: UTILITY_DOCUMENT_FORMAT,
        },
        { timeout: TIMEOUT_MS },
      );
      logCacheUsage(this.logger, 'utility-document', response.usage);
      answer = response.choices[0]?.message?.content ?? '';
    } catch (e) {
      this.logger.warn(`Utility document call failed: ${e instanceof Error ? e.message : String(e)}`);
      throw new BadGatewayException('document_unreadable');
    }
    try {
      return normalizeUtilityDocument(JSON.parse(answer));
    } catch {
      this.logger.warn('Utility document: the model returned no JSON');
      throw new BadGatewayException('document_unreadable');
    }
  }

  private async attached(accountId: string, expenseId: string | undefined, documentId: string) {
    if (!expenseId) throw new BadRequestException('expenseId is required');
    const row = await this.prisma.expenseDocument.findFirst({
      where: {
        id: documentId,
        expense: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      },
      select: { mimeType: true, data: true, expense: { select: { isPrivate: true, userId: true } } },
    });
    if (!row) throw new NotFoundException('Document not found');
    assertNotOthersPrivate(row.expense);
    return { mimeType: row.mimeType, data: Buffer.from(row.data) };
  }

  /** The scanned receipt, every photo of it in order. */
  private async receipt(accountId: string, expenseId: string | undefined) {
    if (!expenseId) throw new BadRequestException('expenseId is required');
    const row = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: expenseId }, { clientId: expenseId }] },
      select: {
        isPrivate: true,
        userId: true,
        receiptImage: true,
        receiptMimeType: true,
        receiptParts: { orderBy: { index: 'asc' }, select: { image: true, mimeType: true } },
      },
    });
    if (!row?.receiptImage) throw new NotFoundException('Receipt not found');
    assertNotOthersPrivate(row);
    return [{ image: row.receiptImage, mimeType: row.receiptMimeType || 'image/jpeg' }, ...row.receiptParts].map((p) => ({
      mimeType: p.mimeType,
      data: Buffer.from(p.image),
    }));
  }

  /** A text PDF goes as text (cheap, exact digits); a scan or a photo goes as pictures. */
  private async content(mimeType: string, data: Buffer): Promise<OpenAI.Chat.Completions.ChatCompletionContentPart[]> {
    const image = (type: string, bytes: Buffer): OpenAI.Chat.Completions.ChatCompletionContentPart => ({
      type: 'image_url',
      image_url: { url: `data:${type};base64,${bytes.toString('base64')}`, detail: 'high' },
    });
    if (mimeType !== 'application/pdf') return [image(mimeType, data)];
    try {
      const { text, hasMeaningfulText } = await this.pdf.extractText(data);
      if (hasMeaningfulText) return [{ type: 'text', text: text.slice(0, MAX_TEXT_CHARS) }];
      const pages = await this.pdf.renderToPngs(data, undefined, MAX_PAGES);
      if (pages.length > 0) return pages.map((p) => image('image/png', p));
    } catch (e) {
      if (e instanceof BadRequestException) throw e; // PDF_PASSWORD_*
      this.logger.warn(`Utility document PDF failed: ${e instanceof Error ? e.message : String(e)}`);
    }
    throw new BadRequestException('document_unreadable');
  }
}
