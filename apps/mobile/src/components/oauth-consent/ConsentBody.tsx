import React from 'react';
import { ActivityIndicator, Image, Linking, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { ConsentState } from '@/features/oauth-consent/useConsent';
import { consentAppDisplay, isWriteScope, scopeIcon, scopeLabelKey } from '@/features/oauth-consent/consentDisplay';
import type { OAuthConsentAccount } from '@/services/oauth.api';
import { fontFamilies } from '@/theme/typography';

interface ConsentBodyProps {
  consent: ConsentState;
  /** Desktop web: Allow/Deny side by side; phone: stacked, Allow on top. */
  desktop: boolean;
}

function goHome() {
  router.replace('/(tabs)' as never);
}

/**
 * Everything the consent page shows, shared by the phone layout and the desktop card. It never
 * renders a link built from the request's `redirect_uri`: the only way out to the third party is
 * Allow/Deny, which navigate to the server's `redirectTo`.
 */
export function ConsentBody({ consent, desktop }: ConsentBodyProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  if (consent.status === 'loading') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.colors.primary} />
        <Text style={styles.muted}>{t('oauthConsent.loading')}</Text>
      </View>
    );
  }

  if (consent.status === 'error') {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={40} color={theme.colors.danger} />
        <Text style={styles.title}>{t('oauthConsent.errorTitle')}</Text>
        <Text style={styles.bodyCentered}>{t(`oauthConsent.errors.${consent.error ?? 'generic'}`)}</Text>
        <TouchableOpacity style={[styles.button, styles.buttonSecondary]} onPress={goHome} accessibilityRole="button">
          <Text style={[styles.buttonText, { color: theme.colors.primary }]}>{t('oauthConsent.goHome')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!consent.app) return null;
  // Everything about the app goes through one display decision: an app registered automatically by
  // an AI assistant is untrusted text (no links, punycode host, https-only logo, its own badge).
  const app = consentAppDisplay(consent.app);

  if (consent.status === 'done') {
    return (
      <View style={styles.centered}>
        <Ionicons name="checkmark-circle-outline" size={40} color={theme.colors.success} />
        <Text style={styles.title}>{t('oauthConsent.doneTitle')}</Text>
        <Text style={styles.bodyCentered}>{t('oauthConsent.doneBody', { app: app.name })}</Text>
        <TouchableOpacity style={[styles.button, styles.buttonSecondary]} onPress={goHome} accessibilityRole="button">
          <Text style={[styles.buttonText, { color: theme.colors.primary }]}>{t('oauthConsent.goHome')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const submitting = consent.status === 'submitting';
  const hasSelectable = consent.accounts.some((a) => a.selectable);
  const nothingTicked = consent.selectedAccountIds.length === 0;
  const homepageLinkUrl = app.homepageLinkUrl;
  const privacyUrl = app.privacyLinkUrl;

  const allowButton = (
    <TouchableOpacity
      key="allow"
      style={[styles.button, styles.buttonPrimary, desktop && styles.buttonDesktop, (nothingTicked || submitting) && styles.inactive]}
      onPress={() => void consent.allow()}
      disabled={nothingTicked || submitting}
      accessibilityRole="button"
      accessibilityState={{ disabled: nothingTicked || submitting }}
    >
      {consent.pendingDecision === 'allow' ? (
        <ActivityIndicator color={theme.colors.textInverse} />
      ) : (
        <Text style={[styles.buttonText, { color: theme.colors.textInverse }]}>{t('oauthConsent.allow')}</Text>
      )}
    </TouchableOpacity>
  );
  const denyButton = (
    <TouchableOpacity
      key="deny"
      style={[styles.button, styles.buttonSecondary, desktop && styles.buttonDesktop, submitting && styles.inactive]}
      onPress={() => void consent.deny()}
      disabled={submitting}
      accessibilityRole="button"
      accessibilityState={{ disabled: submitting }}
    >
      {consent.pendingDecision === 'deny' ? (
        <ActivityIndicator color={theme.colors.primary} />
      ) : (
        <Text style={[styles.buttonText, { color: theme.colors.primary }]}>{t('oauthConsent.deny')}</Text>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.content}>
      <View style={styles.appHeader}>
        {app.logoUrl ? (
          <Image source={{ uri: app.logoUrl }} style={styles.logo} accessibilityIgnoresInvertColors />
        ) : app.genericLogo ? (
          <View style={[styles.logo, styles.logoFallback]}>
            <Ionicons name="apps-outline" size={30} color={theme.colors.primaryDark} />
          </View>
        ) : (
          <View style={[styles.logo, styles.logoFallback]}>
            <Text style={styles.logoLetter}>{app.name.trim().charAt(0).toUpperCase() || '?'}</Text>
          </View>
        )}
        <Text style={styles.title}>{app.name}</Text>
        <View style={[styles.badge, app.verified ? styles.badgeVerified : styles.badgeUnverified]}>
          <Ionicons
            name={app.verified ? 'shield-checkmark' : 'warning'}
            size={app.verified ? 14 : 16}
            color={app.verified ? theme.colors.success : theme.colors.warning}
          />
          {/* Unverified must stand out (M2): warning colour on the icon and border, primary text so it stays readable. */}
          <Text
            style={[
              styles.badgeText,
              app.verified ? { color: theme.colors.success } : styles.badgeTextUnverified,
            ]}
          >
            {t(app.badgeKey)}
          </Text>
        </View>
        {app.redirectHost ? (
          // R11: the only fact about an assistant-registered app that is not self-declared. Shown
          // prominently (warning frame, bold host) so a look-alike name cannot hide where access goes.
          <View style={styles.redirectBox} accessibilityRole="text">
            <Ionicons name="arrow-forward-circle-outline" size={18} color={theme.colors.warning} />
            <Text style={styles.redirectText}>{t('oauthConsent.redirectHost', { host: app.redirectHost })}</Text>
          </View>
        ) : null}
        {consent.app.developerName ? (
          <Text style={styles.muted}>{t('oauthConsent.byDeveloper', { name: consent.app.developerName })}</Text>
        ) : null}
        <View style={styles.links}>
          {app.homepageHost && homepageLinkUrl ? (
            <TouchableOpacity onPress={() => void Linking.openURL(homepageLinkUrl)} accessibilityRole="link">
              <Text style={styles.link}>{app.homepageHost}</Text>
            </TouchableOpacity>
          ) : app.homepageHost ? (
            // Self-declared by an unverified client: plain text, never something to tap.
            <Text style={styles.muted}>{app.homepageHost}</Text>
          ) : null}
          {privacyUrl ? (
            <TouchableOpacity onPress={() => void Linking.openURL(privacyUrl)} accessibilityRole="link">
              <Text style={styles.link}>{t('oauthConsent.privacyPolicy')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('oauthConsent.wantsTo', { app: app.name })}</Text>
        {(consent.writeOptional ? consent.scopes.filter((s) => !isWriteScope(s)) : consent.scopes).map((scope) => (
          <View key={scope} style={styles.scopeRow}>
            <Ionicons name={scopeIcon(scope)} size={18} color={theme.colors.primary} />
            <Text style={styles.body}>{t(scopeLabelKey(scope))}</Text>
          </View>
        ))}
      </View>

      {consent.writeOptional ? (
        <View style={styles.section}>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.sectionTitle}>{t('oauthConsent.allowChanges')}</Text>
              <Text style={styles.hint}>{t('oauthConsent.allowChangesHint')}</Text>
            </View>
            <Switch
              value={consent.allowWrite}
              onValueChange={consent.setAllowWrite}
              disabled={submitting}
              accessibilityLabel={t('oauthConsent.allowChanges')}
            />
          </View>
          {consent.allowWrite
            ? consent.scopes.filter(isWriteScope).map((scope) => (
                <View key={scope} style={styles.scopeRow}>
                  <Ionicons name={scopeIcon(scope)} size={18} color={theme.colors.warning} />
                  <Text style={styles.body}>{t(scopeLabelKey(scope))}</Text>
                </View>
              ))
            : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('oauthConsent.accountTitle')}</Text>
        {consent.isReconsent ? <Text style={styles.warning}>{t('oauthConsent.reconsentNote')}</Text> : null}
        {consent.accounts.map((account) => (
          <AccountRow
            key={account.id}
            account={account}
            selected={consent.selectedAccountIds.includes(account.id)}
            disabled={submitting}
            onSelect={consent.toggle}
          />
        ))}
        {!hasSelectable ? (
          <Text style={styles.warning}>{t('oauthConsent.noSelectable')}</Text>
        ) : nothingTicked ? (
          <Text style={styles.warning}>{t('oauthConsent.accountsHint')}</Text>
        ) : null}
      </View>

      {consent.submitError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color={theme.colors.danger} />
          <Text style={[styles.body, { color: theme.colors.danger }]}>{t(`oauthConsent.errors.${consent.submitError}`)}</Text>
        </View>
      ) : null}

      <View style={[styles.actions, desktop && styles.actionsDesktop]}>
        {desktop ? [denyButton, allowButton] : [allowButton, denyButton]}
      </View>

      <Text style={styles.footer}>{t('oauthConsent.footer', { app: app.name })}</Text>
    </View>
  );
}

interface AccountRowProps {
  account: OAuthConsentAccount;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

function AccountRow({ account, selected, disabled, onSelect }: AccountRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const blocked = !account.selectable;
  const reason =
    account.reason === 'viewer'
      ? t('oauthConsent.reasonViewer')
      : account.reason === 'encrypted'
        ? t('oauthConsent.reasonEncrypted')
        : null;

  return (
    <TouchableOpacity
      style={[styles.accountRow, selected && styles.accountRowSelected, blocked && styles.accountRowBlocked]}
      onPress={blocked || disabled ? undefined : () => onSelect(account.id)}
      activeOpacity={blocked ? 1 : 0.7}
      disabled={blocked || disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: blocked || disabled }}
    >
      <Ionicons
        name={blocked ? 'lock-closed-outline' : selected ? 'checkbox' : 'square-outline'}
        size={20}
        color={blocked ? theme.colors.textDisabled : selected ? theme.colors.primary : theme.colors.textSecondary}
      />
      <View style={styles.accountText}>
        <Text style={[styles.accountName, blocked && { color: theme.colors.textTertiary }]} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={styles.caption}>
          {t(`accounts.types.${account.type}`)} · {t(`accounts.roles.${account.role}`)}
        </Text>
        {reason ? <Text style={styles.caption}>{reason}</Text> : null}
        {account.selectable && account.readOnly ? (
          <Text style={[styles.caption, { color: theme.colors.warning }]}>{t('oauthConsent.readOnlyEncrypted')}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  content: {
    gap: theme.spacing[5],
  },
  centered: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[4],
    paddingVertical: theme.spacing[10],
  },
  appHeader: {
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  logo: {
    width: 64,
    height: 64,
    borderRadius: theme.borderRadius.lg,
  },
  logoFallback: {
    backgroundColor: theme.colors.primaryLight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  logoLetter: {
    ...theme.textStyles.h2,
    color: theme.colors.primaryDark,
  },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  badge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[2.5],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.borderRadius.full,
    maxWidth: '100%' as const,
  },
  badgeVerified: {
    backgroundColor: theme.colors.successLight,
  },
  badgeUnverified: {
    backgroundColor: theme.colors.warningLight,
    borderWidth: 1.5,
    borderColor: theme.colors.warning,
    paddingVertical: theme.spacing[1.5],
  },
  badgeText: {
    ...theme.textStyles.bodySmMedium,
    // The assistant label is long; let it wrap inside the pill on a narrow phone.
    flexShrink: 1,
    textAlign: 'center' as const,
  },
  badgeTextUnverified: {
    color: theme.colors.textPrimary,
    fontWeight: '700' as const,
  },
  redirectBox: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.warning,
    backgroundColor: theme.colors.warningLight,
    maxWidth: '100%' as const,
  },
  redirectText: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.bold,
    flexShrink: 1,
  },
  links: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[4],
  },
  link: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textLink,
  },
  section: {
    gap: theme.spacing[2.5],
  },
  sectionTitle: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
  },
  switchRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  switchText: {
    flex: 1,
    gap: theme.spacing[1],
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  scopeRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[3],
  },
  body: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  bodyCentered: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  muted: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  caption: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
  },
  warning: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  accountRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  accountRowSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  accountRowBlocked: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
  accountText: {
    flex: 1,
    gap: 2,
  },
  accountName: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  errorBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.dangerLight,
  },
  actions: {
    gap: theme.spacing[3],
  },
  actionsDesktop: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    alignSelf: 'stretch' as const,
  },
  buttonDesktop: {
    flex: 1,
    minHeight: 44,
  },
  buttonPrimary: {
    backgroundColor: theme.colors.primary,
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: theme.colors.primary,
    backgroundColor: 'transparent',
  },
  buttonText: {
    ...theme.textStyles.button,
  },
  inactive: {
    opacity: 0.5,
  },
  footer: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
  },
});
