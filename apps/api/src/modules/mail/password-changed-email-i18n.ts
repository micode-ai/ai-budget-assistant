/** Copy for the "your password was changed" e-mail, keyed by `user.language`, English fallback. */
export interface PasswordChangedCopy {
  subject: string;
  heading: string;
  body: string;
}

const translations: Record<string, PasswordChangedCopy> = {
  en: {
    subject: 'Your password was changed — AI Budget',
    heading: 'Your password was changed',
    body: 'The password of your AI Budget account was just changed, and your other devices were signed out. If this was not you, reset your password with “Forgot password” on the sign-in screen.',
  },
  de: {
    subject: 'Dein Passwort wurde geändert — AI Budget',
    heading: 'Dein Passwort wurde geändert',
    body: 'Das Passwort deines AI-Budget-Kontos wurde gerade geändert, und deine anderen Geräte wurden abgemeldet. Falls du das nicht warst, setze dein Passwort über „Passwort vergessen“ auf dem Anmeldebildschirm zurück.',
  },
  es: {
    subject: 'Se cambió tu contraseña — AI Budget',
    heading: 'Se cambió tu contraseña',
    body: 'La contraseña de tu cuenta de AI Budget acaba de cambiarse y se cerró la sesión en tus otros dispositivos. Si no fuiste tú, restablece la contraseña con «¿Olvidaste tu contraseña?» en la pantalla de inicio de sesión.',
  },
  fr: {
    subject: 'Votre mot de passe a été modifié — AI Budget',
    heading: 'Votre mot de passe a été modifié',
    body: 'Le mot de passe de votre compte AI Budget vient d’être modifié et vos autres appareils ont été déconnectés. Si ce n’était pas vous, réinitialisez-le avec « Mot de passe oublié » sur l’écran de connexion.',
  },
  pl: {
    subject: 'Twoje hasło zostało zmienione — AI Budget',
    heading: 'Hasło zostało zmienione',
    body: 'Hasło do Twojego konta AI Budget właśnie zmieniono, a pozostałe urządzenia wylogowano. Jeśli to nie Ty, zresetuj hasło opcją „Zapomniałeś hasła?” na ekranie logowania.',
  },
  ru: {
    subject: 'Ваш пароль изменён — AI Budget',
    heading: 'Пароль изменён',
    body: 'Пароль вашей учётной записи AI Budget только что изменён, на остальных устройствах выполнен выход. Если это были не вы, сбросьте пароль через «Забыли пароль» на экране входа.',
  },
  ua: {
    subject: 'Ваш пароль змінено — AI Budget',
    heading: 'Пароль змінено',
    body: 'Пароль вашого облікового запису AI Budget щойно змінено, на інших пристроях виконано вихід. Якщо це були не ви, скиньте пароль через «Забули пароль» на екрані входу.',
  },
  be: {
    subject: 'Ваш пароль зменены — AI Budget',
    heading: 'Пароль зменены',
    body: 'Пароль вашага ўліковага запісу AI Budget толькі што зменены, на астатніх прыладах выкананы выхад. Калі гэта былі не вы, скіньце пароль праз «Забыліся пароль» на экране ўваходу.',
  },
  nl: {
    subject: 'Je wachtwoord is gewijzigd — AI Budget',
    heading: 'Je wachtwoord is gewijzigd',
    body: 'Het wachtwoord van je AI Budget-account is zojuist gewijzigd en je andere apparaten zijn uitgelogd. Was jij dit niet, stel je wachtwoord dan opnieuw in via ‘Wachtwoord vergeten’ op het inlogscherm.',
  },
  pt: {
    subject: 'A sua palavra-passe foi alterada — AI Budget',
    heading: 'A palavra-passe foi alterada',
    body: 'A palavra-passe da sua conta AI Budget acabou de ser alterada e a sessão foi terminada nos seus outros dispositivos. Se não foi você, redefina-a em «Esqueceu-se da palavra-passe?» no ecrã de início de sessão.',
  },
  br: {
    subject: 'Sua senha foi alterada — AI Budget',
    heading: 'Sua senha foi alterada',
    body: 'A senha da sua conta AI Budget acabou de ser alterada e seus outros aparelhos foram desconectados. Se não foi você, redefina a senha em “Esqueceu a senha?” na tela de login.',
  },
};

export function passwordChangedEmailCopy(lang: string | null | undefined): PasswordChangedCopy {
  return (lang && translations[lang]) || translations.en;
}
