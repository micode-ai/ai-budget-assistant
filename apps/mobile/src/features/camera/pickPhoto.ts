import * as ImagePicker from 'expo-image-picker';
import i18n from '@/i18n';
import { showAlert } from '@/utils/alert';
import { capturePhoto, type CapturedPhoto } from './capturePhoto';

export type PhotoSource = 'camera' | 'gallery';

/** One photo from the camera or the gallery. null = cancelled, or refused (the user is told). */
export async function pickPhoto(source: PhotoSource): Promise<CapturedPhoto | null> {
  if (source === 'camera') {
    // capturePhoto shoots inside the page on web — the system camera app
    // lets Android discard the tab and lose the photo (ABA-624).
    const shot = await capturePhoto({
      shutter: i18n.t('shoppingList.takePhoto'),
      cancel: i18n.t('common.cancel'),
    });
    if (shot.status === 'denied') showAlert(i18n.t('common.error'), i18n.t('errors.cameraPermissionDenied'));
    return shot.status === 'captured' ? shot.photo : null;
  }
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (perm.status !== 'granted') {
    showAlert(i18n.t('common.error'), i18n.t('errors.galleryPermissionDenied'));
    return null;
  }
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (picked.canceled || !picked.assets[0]) return null;
  return { uri: picked.assets[0].uri, width: picked.assets[0].width };
}
