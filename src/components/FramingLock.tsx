import React, {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../i18n/components';
import {analysisNow} from '../utils/compositionAnalysis';
import type {BackgroundReference} from '../utils/backgroundReference';

type Request = {selection: string; lens: string; after: number};
type Lock = Request & {reference: BackgroundReference};

// A selection requires explicit confirmation. Only an already confirmed
// selection may refresh automatically after a lens or zoom change.
export function useFramingLock(selection: string | null, lens: string, ready: boolean) {
  const [lock, setLock] = useState<Lock | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  const current = useRef<Request | null>(null);
  const settledAt = useRef(0);
  const [failed, setFailed] = useState(false);
  const confirm = useCallback(() => {
    if (!selection || !ready) return;
    setFailed(false);
    setRequest({selection, lens, after: Math.max(analysisNow(), settledAt.current)});
  }, [selection, lens, ready]);

  useLayoutEffect(() => {
    settledAt.current = analysisNow() + 400;
    setLock(previous => previous?.selection === selection && previous.lens === lens ? previous : null);
    setFailed(false);
    const after = settledAt.current;
    setRequest(previous => {
      if (!selection || previous?.selection !== selection) return null;
      return {selection, lens, after};
    });
  }, [selection, lens, ready]);

  const background = ready && lock?.selection === selection && lock?.lens === lens ? lock.reference : null;
  const pending = !!selection && !background && !!request;
  useLayoutEffect(() => {
    if (!pending || !ready || !request || request.lens !== lens || request.selection !== selection) return;
    current.current = request;
    const timer = setTimeout(() => {
      current.current = null;
      setRequest(null);
      setFailed(true);
    }, 5000);
    return () => {clearTimeout(timer); current.current = null;};
  }, [pending, ready, request, selection, lens]);

  const accepts = useCallback((capturedAt: number) =>
    !!request && current.current === request && capturedAt >= request.after, [request]);
  const save = useCallback((capturedAt: number, reference: BackgroundReference) => {
    if (!request || !accepts(capturedAt) || !reference.image) return;
    current.current = null;
    setLock({...request, reference});
  }, [request, accepts]);
  return {background, pending, failed, confirm, accepts, save};
}

export function ConfirmFraming({bottom, pending, failed, onConfirm}: {
  bottom: number; pending: boolean; failed: boolean; onConfirm: () => void;
}) {
  return <View pointerEvents="box-none" style={[styles.row, {bottom}]}>
    <Pressable accessibilityRole="button" disabled={pending} accessibilityState={{busy: pending}}
      onPress={onConfirm} style={styles.button}>
      <Text style={styles.text}>{pending ? '鎖定構圖中…' : failed ? '重新確認構圖' : '確認構圖'}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  row: {position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 32},
  button: {minHeight: 44, paddingHorizontal: 22, borderRadius: 24, justifyContent: 'center',
    backgroundColor: '#F4CD85', borderWidth: 1, borderColor: '#FFE2AB', elevation: 4},
  text: {color: '#191A1E', fontWeight: '700', fontSize: 14},
});
