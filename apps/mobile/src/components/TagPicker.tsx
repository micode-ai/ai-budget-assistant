import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { TagChip } from './TagChip';
import { useTagStore } from '../stores/tagStore';
import { api } from '../services/api';
import { useTheme, type Theme } from '../theme/ThemeContext';
import { useStyles } from '../theme/useStyles';

interface TagPickerProps {
  selectedTagIds: string[];
  onTagsChange: (tagIds: string[]) => void;
  description?: string; // For AI suggestions
}

export const TagPicker: React.FC<TagPickerProps> = ({
  selectedTagIds,
  onTagsChange,
  description,
}) => {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useStyles(createStyles);
  const { tags, createTag, searchTags, getMostUsedTags } = useTagStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestedTags, setSuggestedTags] = useState<{ name: string; confidence: number; existingTagId?: string }[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  const handleSuggestPress = useCallback(async () => {
    if (!description || description.length < 3) {
      showAlert(t('tags.suggestTags'), t('tags.descriptionRequired') || 'Enter a description first (at least 3 characters)');
      return;
    }
    setIsLoadingSuggestions(true);
    try {
      const result: any = await api.suggestTags(description);
      if (result?.tags && result.tags.length > 0) {
        setSuggestedTags(result.tags);
      }
    } catch (e: any) {
      console.error('[TagPicker] suggestTags error:', e?.message || e);
      showAlert(t('tags.suggestTags'), e?.message || 'Failed to load suggestions');
    } finally {
      setIsLoadingSuggestions(false);
    }
  }, [description, t]);

  const filteredTags = searchQuery
    ? searchTags(searchQuery)
    : getMostUsedTags(15);

  const selectedTags = tags.filter(t => selectedTagIds.includes(t.id));
  const unselectedTags = filteredTags.filter(t => !selectedTagIds.includes(t.id));

  const handleToggleTag = useCallback((tagId: string) => {
    if (selectedTagIds.includes(tagId)) {
      onTagsChange(selectedTagIds.filter(id => id !== tagId));
    } else {
      onTagsChange([...selectedTagIds, tagId]);
    }
  }, [selectedTagIds, onTagsChange]);

  const handleCreateAndAdd = useCallback(async (name: string) => {
    const tag = await createTag(name.trim());
    onTagsChange([...selectedTagIds, tag.id]);
    setSearchQuery('');
  }, [createTag, selectedTagIds, onTagsChange]);

  const handleSuggestionPress = useCallback(async (suggestion: { name: string; existingTagId?: string }) => {
    if (suggestion.existingTagId) {
      if (!selectedTagIds.includes(suggestion.existingTagId)) {
        onTagsChange([...selectedTagIds, suggestion.existingTagId]);
      }
    } else {
      await handleCreateAndAdd(suggestion.name);
    }
  }, [selectedTagIds, onTagsChange, handleCreateAndAdd]);

  return (
    <View style={styles.container}>
      {/* Selected tags */}
      {selectedTags.length > 0 && (
        <View style={styles.selectedRow}>
          {selectedTags.map(tag => (
            <TagChip
              key={tag.id}
              name={tag.name}
              color={tag.color}
              selected
              onRemove={() => handleToggleTag(tag.id)}
            />
          ))}
        </View>
      )}

      {/* Suggest tags button */}
      {suggestedTags.length === 0 && (
        <TouchableOpacity
          style={[styles.suggestBtn, (!description || description.length < 3) && styles.suggestBtnDisabled]}
          onPress={handleSuggestPress}
          disabled={isLoadingSuggestions}
        >
          {isLoadingSuggestions ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="sparkles" size={14} color={(!description || description.length < 3) ? colors.textTertiary : colors.primary} />
          )}
          <Text style={[styles.suggestBtnText, (!description || description.length < 3) && styles.suggestBtnTextDisabled]}>
            {t('tags.suggestTags') || 'Suggest tags'}
          </Text>
        </TouchableOpacity>
      )}

      {/* AI suggestions */}
      {suggestedTags.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            {isLoadingSuggestions ? (
              <ActivityIndicator size="small" />
            ) : (
              `${t('tags.aiSuggestions') || 'AI Suggestions'}`
            )}
          </Text>
          <View style={styles.tagRow}>
            {suggestedTags.map((suggestion, idx) => (
              <TagChip
                key={`ai-${idx}`}
                name={suggestion.name}
                color={colors.primary}
                size="small"
                onPress={() => handleSuggestionPress(suggestion)}
              />
            ))}
          </View>
        </View>
      )}

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('tags.tagName') || 'Search or create tag...'}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={colors.textTertiary}
          autoCapitalize="none"
        />
        {searchQuery.length > 0 && !tags.find(t => t.name.toLowerCase() === searchQuery.toLowerCase()) && (
          <TouchableOpacity
            onPress={() => handleCreateAndAdd(searchQuery)}
            style={styles.createBtn}
            accessibilityRole="button"
            accessibilityLabel={searchQuery}
          >
            <Ionicons name="add-circle" size={24} color={colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Available tags */}
      <View style={styles.tagRow}>
        {unselectedTags.map(tag => (
          <TagChip
            key={tag.id}
            name={tag.name}
            color={tag.color}
            onPress={() => handleToggleTag(tag.id)}
          />
        ))}
      </View>
    </View>
  );
};

const createStyles = (theme: Theme) => ({
  container: {
    marginVertical: 8,
  },
  selectedRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    marginBottom: 8,
  },
  section: {
    marginBottom: 8,
  },
  sectionTitle: {
    ...theme.textStyles.caption,
    fontFamily: theme.fonts.semiBold,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  tagRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
  },
  searchRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: {
    ...theme.textStyles.body,
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    color: theme.colors.textPrimary,
  },
  createBtn: {
    padding: 4,
  },
  suggestBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    marginBottom: 8,
  },
  suggestBtnText: {
    ...theme.textStyles.caption,
    fontFamily: theme.fonts.medium,
    color: theme.colors.textLink,
  },
  suggestBtnDisabled: {
    borderColor: theme.colors.border,
  },
  suggestBtnTextDisabled: {
    color: theme.colors.textTertiary,
  },
});
