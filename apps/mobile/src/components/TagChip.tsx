import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fontFamilies } from '@/theme/typography';
import { readableOn } from '@/theme/deriveAccent';

interface TagChipProps {
  name: string;
  color?: string;
  onRemove?: () => void;
  onPress?: () => void;
  selected?: boolean;
  size?: 'small' | 'medium';
}

export const TagChip: React.FC<TagChipProps> = ({
  name,
  color = '#6B7280',
  onRemove,
  onPress,
  selected = false,
  size = 'medium',
}) => {
  const isSmall = size === 'small';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      style={[
        styles.chip,
        isSmall && styles.chipSmall,
        selected && { backgroundColor: color, borderColor: color },
        !selected && { borderColor: color },
      ]}
    >
      <Text
        style={[
          styles.text,
          isSmall && styles.textSmall,
          selected ? { color: readableOn(color) } : { color },
        ]}
      >
        #{name}
      </Text>
      {onRemove && (
        <TouchableOpacity onPress={onRemove} style={styles.removeBtn}>
          <Ionicons name="close-circle" size={isSmall ? 14 : 16} color={selected ? readableOn(color) : color} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  chipSmall: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 4,
    marginBottom: 4,
  },
  text: {
    fontSize: 14,
    fontFamily: fontFamilies.medium,
  },
  textSmall: {
    fontSize: 12,
  },
  removeBtn: {
    marginLeft: 4,
  },
});
