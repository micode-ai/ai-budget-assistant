import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useStyles } from '@/theme';
import { createLoanStyles } from './loanStyles';

interface Props<T extends string> {
  options: readonly T[];
  value: T | null;
  label: (option: T) => string;
  onChange: (option: T) => void;
}

export function LoanChips<T extends string>({ options, value, label, onChange }: Props<T>) {
  const styles = useStyles(createLoanStyles);
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <TouchableOpacity
            key={option}
            style={[styles.chip, selected && styles.chipActive]}
            onPress={() => onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.chipText, selected && styles.chipTextActive]}>{label(option)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
