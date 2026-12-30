import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { reportClientError } from '@/services/clientErrors';
import { useStyles, type Theme } from '@/theme';

/**
 * One dashboard card that fails to draw stays one failed card. Before it, the app's only boundary was
 * at the root, so a single widget replaced the whole app with an error screen, on every start.
 */
export class WidgetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[WidgetBoundary]', error.message);
    void reportClientError({ error, componentStack: info.componentStack, fatal: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <FailedCard onRetry={() => this.setState({ failed: false })} />;
  }
}

function FailedCard({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.card}>
      <Text style={styles.text}>{t('common.error')}</Text>
      <Button label={t('common.retry')} onPress={onRetry} variant="secondary" size="sm" />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
  },
  text: { ...theme.textStyles.bodyMedium, color: theme.colors.textSecondary, flexShrink: 1 },
});
