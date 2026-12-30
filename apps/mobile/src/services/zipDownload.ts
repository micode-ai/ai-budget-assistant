import { httpClient } from './http-client';
import { DOWNLOAD_TIMEOUT_MS, fetchWithTimeout } from './requestTimeout';

export interface ZipDownload {
  blob: Blob;
  fileName: string;
  skippedEncrypted: number;
  truncated: boolean;
  /** Receipts export only: some income files did not fit. */
  incomeTruncated: boolean;
}

/**
 * A server-built ZIP with the vault's `X-Export-*` headers. Binary body, so it bypasses
 * `httpClient.request` (JSON only) like the backup export does.
 */
export async function downloadZip(path: string, fallbackName: string): Promise<ZipDownload> {
  const token = await httpClient.getAuthToken();
  const accountId = httpClient.accountIdGetter?.();
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (accountId) headers['X-Account-Id'] = accountId;
  const response = await fetchWithTimeout(`${httpClient.baseUrl}${path}`, { headers }, DOWNLOAD_TIMEOUT_MS);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const err = new Error(body?.message || `HTTP ${response.status}`) as Error & { status?: number; code?: string };
    err.status = response.status;
    err.code = body?.code;
    throw err;
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  return {
    blob: await response.blob(),
    fileName: /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName,
    skippedEncrypted: Number(response.headers.get('X-Export-Skipped-Encrypted') ?? 0) || 0,
    truncated: response.headers.get('X-Export-Truncated') === 'true',
    incomeTruncated: response.headers.get('X-Export-Income-Truncated') === 'true',
  };
}
