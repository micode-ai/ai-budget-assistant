import { useIsDesktopWeb } from '../webLayout.constants';
import { FeatureCatalogMobile, type FeatureCatalogViewProps } from './FeatureCatalogMobile';
import { FeatureCatalogDesktop } from './desktop/FeatureCatalogDesktop';

/**
 * The one place that decides, on width alone. Below DESKTOP_MIN_WIDTH (1024) a browser gets the
 * phone view unchanged; at or above it, the multi-column grid.
 */
export function FeatureCatalogView(props: FeatureCatalogViewProps) {
  return useIsDesktopWeb() ? <FeatureCatalogDesktop {...props} /> : <FeatureCatalogMobile {...props} />;
}
