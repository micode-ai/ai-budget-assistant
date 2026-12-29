import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type {
  CreateCsvImportMappingDto,
  CsvImportMapping,
} from '@budget/shared-types';

@Injectable()
export class MappingService {
  constructor(private readonly prisma: PrismaService) {}

  list(accountId: string) {
    return this.prisma.csvImportMapping.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
  }

  findByFingerprint(accountId: string, headerFingerprint: string) {
    return this.prisma.csvImportMapping.findFirst({
      where: { accountId, headerFingerprint },
    });
  }

  create(
    accountId: string,
    dto: CreateCsvImportMappingDto,
  ): Promise<CsvImportMapping> {
    const data = {
      name: dto.name,
      bankId: dto.bankId ?? 'universal',
      mapping: dto.mapping as unknown as object,
      delimiter: dto.delimiter ?? ';',
      encoding: dto.encoding ?? 'utf-8',
      amountFormat: dto.amountFormat ?? 'polish',
      dateFormat: dto.dateFormat ?? 'auto',
    };
    // One mapping per account and header row: saving again replaces it.
    return this.prisma.csvImportMapping.upsert({
      where: {
        accountId_headerFingerprint: { accountId, headerFingerprint: dto.headerFingerprint },
      },
      create: { accountId, headerFingerprint: dto.headerFingerprint, ...data },
      update: data,
    }) as unknown as Promise<CsvImportMapping>;
  }

  async delete(accountId: string, id: string): Promise<void> {
    const existing = await this.prisma.csvImportMapping.findFirst({
      where: { id, accountId },
    });
    if (!existing) throw new NotFoundException('Mapping not found');
    await this.prisma.csvImportMapping.delete({ where: { id } });
  }

  /**
   * Re-key a saved mapping onto a different headerFingerprint. Used by
   * ImportBankService's legacy-fingerprint fallback: a mapping saved before
   * delimiter sniffing existed was fingerprinted on a single merged header
   * cell (peekHeaders hardcoded ';'). Once found under that legacy key, it is
   * moved onto the correctly-sniffed fingerprint, so the fallback lookup is
   * needed only once per mapping.
   */
  async rekey(id: string, headerFingerprint: string): Promise<void> {
    await this.prisma.csvImportMapping.update({
      where: { id },
      data: { headerFingerprint },
    });
  }
}
