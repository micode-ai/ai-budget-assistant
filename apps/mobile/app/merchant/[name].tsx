import { useLocalSearchParams } from 'expo-router';
import { MerchantDetailView } from '@/components/merchants/MerchantDetailView';

/** Thin route: `/merchant/<encoded name>`. The page body lives in `src/components/merchants/`. */
export default function MerchantDetailScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const merchant = decodeURIComponent(Array.isArray(name) ? name[0] : name ?? '');
  return <MerchantDetailView merchant={merchant} />;
}
