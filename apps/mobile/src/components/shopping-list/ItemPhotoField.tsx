import { useState } from 'react';
import { ActivityIndicator, Platform, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { pickPhoto, type PhotoSource } from '@/features/camera/pickPhoto';
import { compressAndEncodeImage } from '@/features/receipt/receiptImage';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';
import { ItemPhotoThumb } from './ItemPhotoThumb';

interface ItemPhotoFieldProps {
  /** What to show now: the picked photo, else the saved one. */
  uri: string | null;
  hasPhoto: boolean;
  label: string;
  onPick: (base64: string) => void;
  onRemove: () => void;
}

/** The photo row of the item sheet: take, pick from the gallery, look at, remove. */
export function ItemPhotoField({ uri, hasPhoto, label, onPick, onRemove }: ItemPhotoFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [busy, setBusy] = useState(false);

  const pick = async (source: PhotoSource) => {
    let picked: string | null = null;
    try {
      const photo = await pickPhoto(source);
      if (!photo) return;
      picked = photo.uri;
      setBusy(true);
      onPick(await compressAndEncodeImage(photo.uri, photo.width));
    } catch (e) {
      console.warn('Shopping item photo failed:', e);
      showAlert(t('common.error'), t('shoppingList.photoFailed'));
    } finally {
      setBusy(false);
      if (Platform.OS === 'web' && picked?.startsWith('blob:')) URL.revokeObjectURL(picked);
    }
  };

  return (
    <>
      <Text style={styles.label}>{t('shoppingList.itemPhoto')}</Text>
      <View style={styles.row}>
        {busy ? (
          <ActivityIndicator color={theme.colors.primary} style={styles.busy} />
        ) : (
          hasPhoto && <ItemPhotoThumb uri={uri} size={56} label={label} />
        )}
        <TouchableOpacity style={styles.button} onPress={() => pick('camera')} disabled={busy} accessibilityRole="button">
          <Ionicons name="camera-outline" size={18} color={theme.colors.primary} />
          <Text style={styles.buttonText}>{t('shoppingList.takePhoto')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.icon}
          onPress={() => pick('gallery')}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('shoppingList.photoFromGallery')}
        >
          <Ionicons name="images-outline" size={20} color={theme.colors.primary} />
        </TouchableOpacity>
        {hasPhoto && !busy && (
          <TouchableOpacity
            style={styles.icon}
            onPress={onRemove}
            accessibilityRole="button"
            accessibilityLabel={t('shoppingList.removePhoto')}
          >
            <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
          </TouchableOpacity>
        )}
      </View>
    </>
  );
}

const createStyles = (theme: Theme) => ({
  label: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginBottom: theme.spacing[1] },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[3],
  },
  busy: { width: 56, height: 56 },
  button: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    paddingHorizontal: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  buttonText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary, flexShrink: 1 },
  icon: {
    width: 48,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
});
