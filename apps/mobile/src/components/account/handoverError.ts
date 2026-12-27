import type { TFunction } from 'i18next';
import { showAlert } from '@/utils/alert';

const CODES = [
  'TRANSFER_NOT_ALLOWED',
  'TRANSFER_NEEDS_KEY',
  'TRANSFER_ACCOUNT_LIMIT',
  'TRANSFER_TYPE_TAKEN',
  'TRANSFER_GONE',
];

export function showHandoverError(t: TFunction, error: unknown): void {
  const code = (error as { code?: string } | null)?.code;
  const message =
    code && CODES.includes(code)
      ? t(`accounts.handover.errors.${code}`)
      : error instanceof Error
        ? error.message
        : t('errors.unknown');
  showAlert(t('errors.error'), message);
}
