import { useState } from 'react';
import { Image, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ReceiptImageViewer } from '@/components/receipt/ReceiptImageViewer';
import { useTheme, useStyles, type Theme } from '@/theme';

interface ItemPhotoThumbProps {
  /** null while the photo is loading (or offline): a placeholder of the same size. */
  uri: string | null;
  size: number;
  label: string;
}

/** An item's photo; a tap opens it full screen with zoom. */
export function ItemPhotoThumb({ uri, size, label }: ItemPhotoThumbProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [open, setOpen] = useState(false);
  const box = [styles.box, { width: size, height: size }];

  if (!uri) {
    return (
      <View style={box}>
        <Ionicons name="image-outline" size={size / 2} color={theme.colors.textTertiary} />
      </View>
    );
  }
  return (
    <>
      <TouchableOpacity
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`${t('shoppingList.itemPhoto')}: ${label}`}
      >
        <Image source={{ uri }} style={box} resizeMode="cover" />
      </TouchableOpacity>
      <ReceiptImageViewer visible={open} uri={uri} onClose={() => setOpen(false)} />
    </>
  );
}

const createStyles = (theme: Theme) => ({
  box: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceSecondary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
    flexShrink: 0,
  },
});
