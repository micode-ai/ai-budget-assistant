import { FeatureCatalogMobile, type FeatureCatalogViewProps } from './FeatureCatalogMobile';

/**
 * Native. There is no desktop on a phone, so this is the phone view and nothing else. The web
 * counterpart is `FeatureCatalogView.web.tsx`; Metro resolves the platform file at bundle time, so
 * no desktop code reaches the native app.
 */
export function FeatureCatalogView(props: FeatureCatalogViewProps) {
  return <FeatureCatalogMobile {...props} />;
}
