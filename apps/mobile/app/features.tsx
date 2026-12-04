import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { FeatureCatalogView } from '@/components/catalog/FeatureCatalogView';

/**
 * "All features" catalog and search. Thin: `FeatureCatalogView` (component-level `.web.tsx`
 * split) draws it; the header is registered in `app/_layout.tsx`. `?focus=1` (the header search
 * icon) focuses the search field.
 */
export default function FeaturesScreen() {
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  return <FeatureCatalogView autoFocus={focus === '1'} />;
}
