import { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Linking,
} from 'react-native';
import { KeyboardAvoidingScreen as KeyboardAvoidingView } from '@/components/KeyboardAvoidingScreen';
import { Link, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/stores/authStore';
import { useGoogleAuth } from '@/features/auth/useGoogleAuth';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, changeLanguage } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getLegalUrls } from '@/constants/legal';
import { getReferralCode } from '@/services/attribution';
import { detectDeviceCurrency, setSignupChoice } from '@/features/auth/deviceCurrency';
import { fontFamilies } from '@/theme/typography';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import type { Currency } from '@budget/shared-types';

const API_ERROR_MAP: Record<string, string> = {
  'User with this email already exists': 'errors.emailAlreadyExists',
};

function mapApiError(message: string, t: (key: string) => string, fallbackKey: string): string {
  const i18nKey = API_ERROR_MAP[message];
  return i18nKey ? t(i18nKey) : t(fallbackKey);
}

/** Every supported currency, the detected one first so it is never below the fold. */
function currencyChips(first: Currency): { code: Currency; label: string }[] {
  return [...SUPPORTED_CURRENCIES]
    .sort((a, b) => Number(b.code === first) - Number(a.code === first))
    .map(({ code, symbol }) => ({ code, label: symbol === code ? code : `${symbol} ${code}` }));
}

export default function RegisterScreen() {
  const { t, i18n } = useTranslation();
  const legalUrls = getLegalUrls(i18n.language);
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [detectedCurrency] = useState(detectDeviceCurrency);
  const [currencyCode, setCurrencyCode] = useState<Currency>(detectedCurrency);
  const [language, setLanguage] = useState(i18n.language);
  // Pre-filled from a `?ref=` link on web; empty on native, where an install
  // carries no query string and the code has to be typed from the message.
  const [referralCode, setReferralCode] = useState(() => getReferralCode() ?? '');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { register, isLoading } = useAuthStore();
  const { signIn: googleSignIn, isReady: googleReady } = useGoogleAuth();
  const scrollRef = useRef<ScrollView>(null);

  const showError = (msg: string) => {
    setError(msg);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const handleGoogle = async () => {
    setError(null);
    // The native flow comes back through app/oauth.tsx, not here, so the form's choices are parked.
    setSignupChoice({ currencyCode, referralCode });
    try {
      const outcome = await googleSignIn(i18n.language);
      if (outcome === 'success') {
        router.replace('/(tabs)');
      } else if (outcome === 'error') {
        showError(t('errors.googleSignInFailed'));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      showError(mapApiError(msg, t, 'errors.googleSignInFailed'));
    }
  };

  const handleRegister = async () => {
    if (!name || !email || !password || !confirmPassword) {
      showError(t('validation.fillAllFields'));
      return;
    }

    if (name.trim().length < 2) {
      showError(t('validation.nameMin2'));
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showError(t('validation.invalidEmail'));
      return;
    }

    if (password.length < 8) {
      showError(t('validation.passwordMin8'));
      return;
    }

    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      showError(t('validation.passwordLatin'));
      return;
    }

    if (password !== confirmPassword) {
      showError(t('validation.passwordsNoMatch'));
      return;
    }

    if (!acceptedTerms) {
      showError(t('legal.mustAcceptTerms'));
      return;
    }

    setError(null);

    try {
      await register(email, password, name, currencyCode, referralCode || undefined, language);
      router.replace({
        pathname: '/(auth)/verify-email',
        params: { email },
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      showError(mapApiError(msg, t, 'errors.registrationFailed'));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.content}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t('auth.createAccount')}</Text>
            <Text style={styles.subtitle}>{t('auth.startTracking')}</Text>
          </View>

          <View style={styles.form}>
            {error && (
              <View style={styles.errorContainer}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <TextInput
              style={styles.input}
              placeholder={t('auth.fullName')}
              placeholderTextColor={theme.colors.textTertiary}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />

            <TextInput
              style={styles.input}
              placeholder={t('auth.email')}
              placeholderTextColor={theme.colors.textTertiary}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder={t('auth.password')}
                placeholderTextColor={theme.colors.textTertiary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                accessibilityRole="button" accessibilityLabel={t(showPassword ? 'a11y.hidePassword' : 'a11y.showPassword')}
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.colors.textTertiary}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                placeholder={t('auth.confirmPassword')}
                placeholderTextColor={theme.colors.textTertiary}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity
                accessibilityRole="button" accessibilityLabel={t(showConfirmPassword ? 'a11y.hidePassword' : 'a11y.showPassword')}
                style={styles.eyeButton}
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.colors.textTertiary}
                />
              </TouchableOpacity>
            </View>

            <View>
              <Text style={styles.fieldLabel}>{t('auth.currency')}</Text>
              <View style={styles.chipRow}>
                {currencyChips(detectedCurrency).map((c) => (
                  <TouchableOpacity
                    key={c.code}
                    style={[
                      styles.chip,
                      currencyCode === c.code && styles.chipActive,
                    ]}
                    onPress={() => setCurrencyCode(c.code)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        currencyCode === c.code && styles.chipTextActive,
                      ]}
                    >
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View>
              <Text style={styles.fieldLabel}>{t('auth.language')}</Text>
              <View style={styles.chipRow}>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.chip,
                      language === lang.code && styles.chipActive,
                    ]}
                    onPress={() => {
                      setLanguage(lang.code);
                      changeLanguage(lang.code);
                    }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        language === lang.code && styles.chipTextActive,
                      ]}
                    >
                      {lang.flag}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <TextInput
              style={styles.input}
              placeholder={t('referral.codeOptional')}
              placeholderTextColor={theme.colors.textTertiary}
              value={referralCode}
              onChangeText={(text) => setReferralCode(text.toUpperCase())}
              autoCapitalize="characters"
              maxLength={10}
            />

            <TouchableOpacity
              style={styles.termsRow}
              onPress={() => setAcceptedTerms(!acceptedTerms)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                {acceptedTerms && (
                  <Ionicons name="checkmark" size={16} color={theme.colors.textInverse} />
                )}
              </View>
              <Text style={styles.termsText}>
                {t('legal.agreeToTerms')}{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() => Linking.openURL(legalUrls.termsOfService)}
                >
                  {t('legal.termsOfService')}
                </Text>
                {' '}{t('legal.and')}{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() => Linking.openURL(legalUrls.privacyPolicy)}
                >
                  {t('legal.privacyPolicy')}
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={theme.colors.textInverse} />
              ) : (
                <Text style={styles.buttonText}>{t('auth.createAccount')}</Text>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t('auth.or')}</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.googleButton}
              onPress={handleGoogle}
              disabled={isLoading || !googleReady}
            >
              <Ionicons name="logo-google" size={18} color={theme.colors.textPrimary} />
              <Text style={styles.googleButtonText}>{t('auth.continueWithGoogle')}</Text>
            </TouchableOpacity>

            <Text style={styles.googleTerms}>{t('auth.googleTermsNote')}</Text>

            <View style={styles.footer}>
              <Text style={styles.footerText}>{t('auth.haveAccount')}</Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkText}>{t('auth.signIn')}</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[8],
  },
  header: {
    alignItems: 'center' as const,
    marginBottom: theme.spacing[12],
  },
  title: {
    fontSize: 32,
    fontFamily: theme.fonts.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  subtitle: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textSecondary,
  },
  form: {
    gap: theme.spacing[4],
  },
  errorContainer: {
    backgroundColor: theme.colors.dangerLight,
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.danger,
  },
  errorText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
    textAlign: 'center' as const,
  },
  input: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordContainer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3.5],
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
  },
  eyeButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3.5],
  },
  fieldLabel: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  chipRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  chip: {
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  chipTextActive: {
    color: theme.colors.textInverse,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center' as const,
    marginTop: theme.spacing[2],
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    ...theme.textStyles.h3,
    color: theme.colors.textInverse,
  },
  footer: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    marginTop: theme.spacing[6],
  },
  footerText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  linkText: {
    ...theme.textStyles.bodySm,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.primary,
  },
  termsRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[3],
    marginTop: theme.spacing[2],
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: theme.borderRadius.sm,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  termsText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    flex: 1,
    lineHeight: 20,
  },
  termsLink: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  dividerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginVertical: theme.spacing[2],
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.border,
  },
  dividerText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  googleButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  googleButtonText: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
  },
  googleTerms: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
  },
});
