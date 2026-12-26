import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { fontFamilies } from '@/theme/typography';
import { useFileDrop } from '@/hooks/useFileDrop';

interface Props {
  disabled: boolean;
  /**
   * Object URLs of the dropped images, in drop order. Resolves with the URLs
   * no part holds (a part whose downscale failed keeps the original URL).
   */
  onDropUris: (uris: string[]) => Promise<string[]>;
}

/**
 * Desktop web (>= 1024): drop receipt photos here to add them as parts, in the
 * order dropped. Below 1024 it draws nothing, like the native sibling. Object
 * URLs are revoked once the parts have been downscaled, except one a part still
 * holds because its downscale failed.
 */
export default function ReceiptPartsDropZone({ disabled, onDropUris }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isDesktop = useIsDesktopWeb();
  const addDropped = (files: File[]) => {
    if (disabled) return;
    const uris = files.filter((f) => f.type.startsWith('image/')).map((f) => URL.createObjectURL(f));
    if (uris.length === 0) return;
    // Revoke only what no part holds: a part whose downscale failed renders
    // and is read from the original object URL. A failed add revokes nothing.
    void onDropUris(uris)
      .then((revocable) => revocable.forEach((u) => URL.revokeObjectURL(u)))
      .catch((err) => console.warn('[ReceiptPartsDropZone] drop not added:', err));
  };
  const { dropRef, dragOver } = useFileDrop({ onFiles: addDropped, enabled: isDesktop });

  if (!isDesktop) return null;

  return (
    <View ref={dropRef} style={[styles.zone, dragOver && styles.zoneActive]}>
      <Ionicons name="cloud-upload-outline" size={28} color={dragOver ? theme.colors.primary : theme.colors.textTertiary} />
      <Text style={styles.text}>{dragOver ? t('receipt.partsDropActive') : t('receipt.partsDrop')}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  zone: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[6],
    borderWidth: 2,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
  },
  zoneActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  text: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
});
