export interface OnboardingEmailCopy {
    subject: string;
    heading: string;
    greeting: (name: string) => string;
    intro: string;
    tips: [string, string, string];
    cta: string;
    footer: string;
    unsubscribe: string;
    unsubscribedTitle: string;
    unsubscribedBody: string;
}
export declare const ONBOARDING_EMAIL_LANGS: string[];
export declare function onboardingEmailCopy(lang: string | null | undefined): OnboardingEmailCopy;
