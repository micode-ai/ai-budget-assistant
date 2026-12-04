import { PlanView } from '@/components/plan/PlanView';

import { PrivacyBoundary } from '@/components/PrivacyBoundary';

export default function PlanScreen() {
  return <PrivacyBoundary><PlanView /></PrivacyBoundary>;
}
