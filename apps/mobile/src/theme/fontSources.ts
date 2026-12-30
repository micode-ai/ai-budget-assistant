import {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
} from '@expo-google-fonts/montserrat';

/** What `useFonts` loads. The web build has its own copy: fontSources.web.ts. */
export const FONT_SOURCES = {
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
};

/** Native fonts ship in the app and always load, so there is nothing to give up on. */
export const FONT_WAIT_LIMIT_MS: number | null = null;
