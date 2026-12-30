import type { AdhocChartSpec } from '@budget/shared-types';
import { httpClient } from './http-client';
import { LONG_TIMEOUT_MS, fetchWithTimeout } from './requestTimeout';

export const chartsApi = {
  /**
   * The server-rendered PNG of an ad-hoc chart. Raw fetch like
   * `downloadRealSalaryBrief` - httpClient.request parses JSON, this body is an
   * image. On failure throws an Error carrying the HTTP `status` and the API's
   * `code` (TIER_REQUIRED) so the caller can open the upgrade sheet.
   */
  async adhocImage(spec: AdhocChartSpec): Promise<Blob> {
    const token = await httpClient.getAuthToken();
    const accountId = httpClient.accountIdGetter?.();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (accountId) headers['X-Account-Id'] = accountId;
    const response = await fetchWithTimeout(`${httpClient.baseUrl}/charts/adhoc/image`, {
      method: 'POST',
      headers,
      body: JSON.stringify(spec),
    }, LONG_TIMEOUT_MS);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}) as { message?: string; code?: string });
      const err = new Error(body.message || `HTTP ${response.status}`) as Error & {
        status?: number;
        code?: string;
      };
      err.status = response.status;
      err.code = body.code;
      throw err;
    }
    return response.blob();
  },
};
