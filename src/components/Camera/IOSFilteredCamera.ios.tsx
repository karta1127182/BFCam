import React, {useCallback, useEffect, useImperativeHandle, useRef} from 'react';
import {Skia} from '@shopify/react-native-skia';
import {CommonResolutions} from 'react-native-vision-camera';
import {SkiaCamera, type SkiaCameraProps, type SkiaCameraRef} from 'react-native-vision-camera-skia';
import type {IOSFilteredCameraProps} from './IOSFilteredCamera';

export function IOSFilteredCamera({ref, colorMatrix, onStarted, onStopped, onError, isActive, ...props}: IOSFilteredCameraProps) {
  const camera = useRef<SkiaCameraRef>(null);
  const firstFrameTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearFirstFrameTimer = useCallback(() => {
    if (firstFrameTimer.current !== null) clearTimeout(firstFrameTimer.current);
    firstFrameTimer.current = null;
  }, []);
  useEffect(() => {
    if (!isActive) clearFirstFrameTimer();
    return clearFirstFrameTimer;
  }, [clearFirstFrameTimer, isActive]);

  useImperativeHandle(ref, () => ({
    get controller() { return camera.current?.controller; },
    async focusTo(point, options) { await camera.current?.focusTo(point, options); },
  }), []);

  const renderFrame = useCallback<SkiaCameraProps['onFrame']>((frame, render) => {
    'worklet';
    try {
      render(({canvas, frameTexture}) => {
        if (!colorMatrix) {
          canvas.drawImage(frameTexture, 0, 0);
          return;
        }
        const paint = Skia.Paint();
        try {
          const filter = Skia.ColorFilter.MakeMatrix(colorMatrix);
          try {
            paint.setColorFilter(filter);
            canvas.drawImage(frameTexture, 0, 0, paint);
          } finally { filter.dispose(); }
        } finally { paint.dispose(); }
      });
    } finally { frame.dispose(); }
  }, [colorMatrix]);

  return <SkiaCamera
    {...props}
    ref={camera}
    isActive={isActive}
    onFrame={renderFrame}
    pixelFormat="yuv"
    targetResolution={CommonResolutions.VGA_4_3}
    enablePreviewSizedOutputBuffers
    onError={onError}
    onStarted={() => {
      onStarted?.();
      clearFirstFrameTimer();
      firstFrameTimer.current = setTimeout(() => {
        firstFrameTimer.current = null;
        try {
          const snapshot = camera.current?.takeSnapshot();
          if (snapshot) {
            snapshot.dispose();
            return;
          }
        } catch {
          // Use the native preview if the Skia output did not produce a usable frame.
        }
        onError?.(new Error('Filtered camera preview produced no frames'));
      }, 2500);
    }}
    onStopped={() => {
      clearFirstFrameTimer();
      onStopped?.();
    }}
  />;
}
