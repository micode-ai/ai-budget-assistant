import { BadRequestException } from '@nestjs/common';
import { sniffImageType, type StoredImageType } from '../../common/utils/image-bytes';

/** The app sends an 800px JPEG (100-200 KB); this only stops abuse. */
export const ITEM_PHOTO_MAX_BYTES = 1536 * 1024;
export const ITEM_PHOTO_MAX_BASE64_CHARS = Math.ceil(ITEM_PHOTO_MAX_BYTES / 3) * 4;

export interface ItemPhoto {
  data: Buffer;
  mimeType: StoredImageType;
}

/** Checks the bytes of a photo. Stable 400 codes: photo_size / photo_format. */
export function toItemPhoto(data: Buffer): ItemPhoto {
  if (data.length > ITEM_PHOTO_MAX_BYTES) throw new BadRequestException('photo_size');
  const mimeType = sniffImageType(data);
  if (!mimeType) throw new BadRequestException('photo_format');
  return { data, mimeType };
}
