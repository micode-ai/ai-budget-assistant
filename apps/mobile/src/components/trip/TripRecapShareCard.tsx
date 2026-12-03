import { forwardRef, useImperativeHandle, useRef } from 'react';
import { ShareImageCard, type ShareCardLine, type ShareImageCardHandle } from '@/components/share/ShareImageCard';

export interface TripRecapSharePayload {
  title: string;
  lines: ShareCardLine[];
  footer: string;
}

export interface TripRecapShareCardHandle {
  /** Resolves false on any failure (and always on web) — the caller falls back to a text share. */
  share: (payload: TripRecapSharePayload) => Promise<boolean>;
}

/** Thin wrapper over `ShareImageCard` (ABA-353 rule): owns only gradient, file prefix and payload shape. */
export const TripRecapShareCard = forwardRef<TripRecapShareCardHandle>(function TripRecapShareCard(_props, ref) {
  const inner = useRef<ShareImageCardHandle>(null);
  useImperativeHandle(ref, () => ({
    share: (p) =>
      inner.current?.share({ fileTag: new Date().toISOString().slice(0, 10), ...p }) ?? Promise.resolve(false),
  }));
  return (
    <ShareImageCard
      ref={inner}
      renderFnName="__renderTripRecap"
      gradientFrom="#0891B2"
      gradientTo="#4F46E5"
      fileNamePrefix="trip-recap"
    />
  );
});
