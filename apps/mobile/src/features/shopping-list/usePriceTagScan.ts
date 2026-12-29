import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import type { ScanPriceTagResponse } from '@budget/shared-types';
import { api } from '@/services/api';
import i18n from '@/i18n';
import { showAlert } from '@/utils/alert';
import { uriToBase64 } from '@/utils/fileBase64';
import { downscaleForOcr } from '@/features/receipt/receiptImage';
import type { CapturedPhoto } from '@/features/camera/capturePhoto';
import { pickPhoto, type PhotoSource } from '@/features/camera/pickPhoto';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { isEmptyPriceTag } from './priceTag';

export type PriceTagSource = PhotoSource;

/**
 * Photographs (or picks) a shelf price tag and reads it through
 * `POST /ai/scan-price-tag`. Resolves to the reading, or null when the user
 * cancelled or anything failed — every failure is reported to the user here,
 * so callers only handle the success path.
 */
export function usePriceTagScan() {
  const [isScanning, setIsScanning] = useState(false);

  const scan = useCallback(async (source: PriceTagSource): Promise<ScanPriceTagResponse | null> => {
    let photo: CapturedPhoto | null = null;
    try {
      photo = await pickPhoto(source);
      if (!photo) return null;

      setIsScanning(true);
      // Downscale before base64, same as a receipt — a full-resolution photo is
      // the memory spike Play's thresholds measure (docs/wiki/features/receipt-image-memory.md).
      const small = await downscaleForOcr(photo.uri, photo.width);
      const base64 = await uriToBase64(small);
      const tag = await api.scanPriceTag(base64);
      useSubscriptionStore.getState().loadUsage();
      if (isEmptyPriceTag(tag)) {
        showAlert(i18n.t('shoppingList.scanTagFailedTitle'), i18n.t('shoppingList.scanTagEmpty'));
        return null;
      }
      return tag;
    } catch (error) {
      if ((error as { status?: number }).status === 403) {
        useUpgradeStore.getState().show(i18n.t('subscription.limitReachedBody'), 'pro');
      } else {
        console.warn('Price tag scan failed:', error);
        showAlert(i18n.t('shoppingList.scanTagFailedTitle'), i18n.t('shoppingList.scanTagFailed'));
      }
      return null;
    } finally {
      setIsScanning(false);
      // The in-page web camera hands back a blob: URL; free it once read.
      if (Platform.OS === 'web' && photo?.uri.startsWith('blob:')) URL.revokeObjectURL(photo.uri);
    }
  }, []);

  return { scan, isScanning };
}
