import {useCallback, useEffect, useRef, useState, type RefObject} from 'react';
import type {CameraView} from 'expo-camera';
import {requireOptionalNativeModule} from 'expo';
import {requestPermissionsAsync} from 'expo-media-library';
import {saveToLibraryAsync} from 'expo-media-library/legacy';
import {File} from 'expo-file-system';

type State = 'idle' | 'starting' | 'recording' | 'stopping' | 'saving' | 'saveFailed';
const videoLibrary = requireOptionalNativeModule<{
  prepareVideoForPhotos?: (uri: string) => Promise<string | null>;
  saveVideoToAlbum?: (uri: string) => Promise<boolean>;
}>('BFCamPoseDetector');

function removeVideoFile(uri: string) {
  try {new File(uri).delete();} catch {}
}

async function saveVideo(uri: string) {
  if (videoLibrary?.saveVideoToAlbum) {
    const permission = await requestPermissionsAsync(false, ['video']);
    if (permission.granted && permission.accessPrivileges !== 'limited') {
      if (await videoLibrary.saveVideoToAlbum(uri)) return 'album';
    }
  }
  await saveToLibraryAsync(uri);
  return 'library';
}

const recordingError = '錄影失敗，請再試一次。';

export function useVideoRecording(camera: RefObject<CameraView | null>, lock: RefObject<boolean>, active: boolean, onFinished: (notice: string) => void) {
  const [state, setState] = useState<State>('idle');
  const [error, setError] = useState('');
  const recording = useRef<CameraView | null>(null);
  const stopTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pending = useRef<string | null>(null);
  const saving = useRef(false);

  const stop = useCallback(() => {
    if (!recording.current || stopTimer.current) return;
    setState('stopping');
    recording.current.stopRecording();
    // Expo resolves recordAsync on completion. A tap during native setup may
    // arrive before the file output starts, so keep the stop request pending.
    stopTimer.current = setInterval(() => recording.current?.stopRecording(), 250);
  }, []);

  // The native encoder may start well after the shutter tap, especially with audio.
  const onProgress = useCallback(({duration}: {duration: number}) => {
    // The patched iOS didStartRecordingTo event marks time zero.
    if (recording.current && !stopTimer.current && Number.isFinite(duration) && duration >= 0) {
      setState(current => current === 'starting' ? 'recording' : current);
    }
  }, []);
  useEffect(() => {
    if (state !== 'starting') return;
    const timeout = setTimeout(stop, 8000);
    return () => clearTimeout(timeout);
  }, [state, stop]);

  useEffect(() => {
    if (!active) stop();
  }, [active, stop]);
  useEffect(() => () => {
    recording.current?.stopRecording();
    if (stopTimer.current) clearInterval(stopTimer.current);
  }, []);

  async function save() {
    const uri = pending.current;
    if (!uri || saving.current) return;
    saving.current = true;
    lock.current = true;
    setState('saving');
    setError('');
    let converted: string | null | undefined;
    try {
      converted = await videoLibrary?.prepareVideoForPhotos?.(uri).catch(() => null);
      const destination = await saveVideo(converted ?? uri);
      const savedMessage = destination === 'album' ? '影片已儲存至 BFCam 相簿。' : '影片已儲存至照片圖庫。';
      pending.current = null;
      setState('idle');
      removeVideoFile(uri);
      onFinished(savedMessage);
    } catch {
      setState('saveFailed');
      onFinished('影片未儲存');
    } finally {
      if (converted && converted !== uri) removeVideoFile(converted);
      saving.current = false;
      lock.current = false;
    }
  }

  async function start() {
    const view = camera.current;
    if (!view || !active || lock.current || pending.current) return;
    lock.current = true;
    recording.current = view;
    setState('starting');
    setError('');
    try {
      const result = await view.recordAsync({codec: 'avc1', progressUpdateInterval: .2});
      if (!result?.uri) throw new Error(recordingError);
      pending.current = result.uri;
    } catch {
      setState('idle');
      setError(recordingError);
    } finally {
      if (stopTimer.current) clearInterval(stopTimer.current);
      stopTimer.current = null;
      recording.current = null;
      lock.current = false;
    }
    if (pending.current) await save();
  }

  function discard() {
    if (!pending.current || saving.current) return;
    const uri = pending.current;
    pending.current = null;
    removeVideoFile(uri);
    setError('');
    setState('idle');
  }

  return {state, error, start, stop, save, discard, onProgress};
}
