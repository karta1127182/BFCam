import {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {analysisNow} from '../utils/compositionAnalysis';
import type {BackgroundReference} from '../utils/backgroundReference';
import type {GrayImage, LineComposition} from '../utils/geometryComposition';

// Preview fits survive a pose change, but never authorize the shutter.
export function useZoomComposition(active: boolean, lens: string, ready: boolean, lock: BackgroundReference | null,
  scan: (image: GrayImage) => LineComposition[], apply: (fits: LineComposition[]) => void) {
  const [preview, setPreview] = useState<{lens: string; reference: BackgroundReference} | null>(null);
  const previous = useRef<string | null>(null);
  const pending = useRef(false);
  const after = useRef(Infinity);
  const manual = useRef(false);
  const keepTemplate = useCallback(() => {manual.current = true;}, []);
  useLayoutEffect(() => {
    if (!active) {
      previous.current = null;
      pending.current = false;
      setPreview(null);
      return;
    }
    if (previous.current !== null && previous.current !== lens) {
      pending.current = true;
      manual.current = false;
      setPreview(null);
    }
    previous.current = lens;
    after.current = ready ? analysisNow() + 400 : Infinity;
  }, [active, lens, ready]);
  const remember = useCallback((fits: LineComposition[]) => {
    setPreview({lens, reference: {uri: null, fits}});
  }, [lens]);
  useLayoutEffect(() => {
    if (lock) remember(lock.fits);
  }, [lock, remember]);
  const observe = useCallback((image: GrayImage | null, capturedAt: number, measured?: LineComposition[]) => {
    if (!active || !ready || !image || !pending.current || lens !== previous.current || capturedAt < after.current) return;
    const fits = measured ?? scan(image);
    pending.current = false;
    remember(fits);
    if (fits.length && !manual.current) apply(fits);
  }, [active, ready, lens, scan, remember, apply]);
  return {reference: lock ?? (active && preview?.lens === lens ? preview.reference : null), observe, remember, keepTemplate};
}
