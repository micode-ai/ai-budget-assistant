import React, { useState } from 'react';
import { AttachSharedFileScreen } from '@/components/attach/AttachSharedFileScreen';
import { useShareIntakeStore } from '@/stores/shareIntakeStore';

/**
 * Opened by the share chooser (`useShareIntake`). The files wait in `shareIntakeStore.attachFiles`
 * — the route never carries a file URI — and are taken exactly once, on mount.
 */
export default function AttachRoute() {
  const [files] = useState(() => useShareIntakeStore.getState().takeAttachFiles());
  return <AttachSharedFileScreen files={files} />;
}
