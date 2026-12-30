import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {StyleSheet} from 'react-native';
import {bottomAboveZoom} from '../CameraControls/ZoomStrip';
import {Sun} from 'lucide-react-native';
import {Text, View} from '../../i18n/components';
import {histogram, createFaceExposure, createLightingRate, createLightingTracker, decodeLighting, type MeterPoint, type Lighting} from '../../utils/lighting';

declare const performance: {now(): number};

const tips = {
  dark: {
    title: '畫面太暗',
    action: '把燈移到主體前方',
  },
  dim: {
    title: '畫面偏暗',
    action: '把主體移到窗邊的亮處',
  },
  bright: {
    title: '亮部細節快消失了',
    action: '把主體移出直射光，放到陰影裡',
  },
  glare: {
    title: '畫面偏亮',
    action: '轉動拍攝角度，避開反光',
  },
  faceDark: {
    title: '臉比背景暗',
    action: '請人物轉向窗戶，讓光照到雙眼',
  },
  faceBright: {
    title: '臉部亮處失去細節',
    action: '請人物往陰影裡移一步',
  },
  backlight: {
    title: '可能逆光',
    action: '移到光源那側，請人物面向鏡頭',
  },
  lightLeft: {
    title: '側光 · 畫面左側較亮',
    action: '請人物往畫面左側微轉臉',
  },
  lightRight: {
    title: '側光 · 畫面右側較亮',
    action: '請人物往畫面右側微轉臉',
  },
  uneven: {
    title: '兩邊臉頰明暗不一',
    action: '鼻尖慢慢轉向亮處，直到兩頰一樣亮',
  },
  upperShadow: {
    title: '上半臉有陰影',
    action: '下巴稍微抬高，讓眼睛接到光',
  },
  lowerShadow: {
    title: '下半臉有陰影',
    action: '在下巴下方放白紙，向上反光',
  },
  group: {
    title: '每個人的臉亮度不同',
    action: '讓大家並排，與窗戶保持相同距離',
  },
  contrast: {
    title: '畫面明暗差異大',
    action: '稍微轉動手機，把最亮的區域移出畫面',
  },
};

const messages = {
  good: '光線適合拍攝',
  frontLight: '面光均勻，保持這個角度',
  unavailable: '光線分析暫停，稍後自動重試',
};

// Coordinates are local to the preview, which already excludes the portrait dock.
export function lightingSlot(previewHeight: number, headerBottom: number, scoreHeight: number, bottomInset: number) {
  const top = headerBottom + (scoreHeight > 0 ? scoreHeight + 6 : 4);
  // Keep the middle clear, and leave room for the zoom strip and a two-line framing hint.
  const bottom = Math.min(previewHeight * .48, previewHeight - bottomInset - bottomAboveZoom - 64);
  const availableHeight = Math.floor(bottom - top);
  return availableHeight >= 32 ? {top, availableHeight} : null;
}

type NoticeLayout = {
  top: number;
  availableHeight?: number;
  onVisibilityChange?: (visible: boolean) => void;
};

type Props = NoticeLayout & {
  onFaces?: (faces: {width: number; height: number}[], light: number) => void;
  exposureWarningsOnly?: boolean;
  showHints?: boolean;
  lampLevel?: 1 | 2 | 3;
  onLamp?: (level: 0 | 1 | 2 | 3) => void;
  exposureLimit?: number;
  onExposure?: (steps: number) => void;
  tap?: MeterPoint;
  mirror?: boolean;
  sample: (active: boolean, delay: number) => Promise<number[] | null>;
  onUnavailable: (unavailable: boolean) => void;
};

export function LightingGuide({onFaces, onLamp, lampLevel = 1, exposureLimit = 0, onExposure, showHints = true, top, availableHeight, onVisibilityChange, sample, onUnavailable, tap, mirror = false, exposureWarningsOnly = false}: Props) {
  const [state, setState] = useState<Lighting>('unknown');
  const activeExposure = useRef<ReturnType<typeof createFaceExposure> | undefined>(undefined);
  const observer = useRef(onFaces);
  observer.current = onFaces;
  const sampler = useRef(sample);
  sampler.current = sample;
  const fallback = useRef(onUnavailable);
  fallback.current = onUnavailable;
  const hints = useRef(showHints);
  hints.current = showHints;

  useEffect(() => {
    setState('unknown');
    const exposure = onExposure || onLamp ? createFaceExposure(onExposure ?? (() => {}), exposureLimit, onLamp) : undefined;
    activeExposure.current = exposure;
    const guide = createLightingTracker(tap, exposure);
    const warnings = exposureWarningsOnly ? createLightingTracker(tap) : null;
    const rate = createLightingRate();
    let cancelled = false;
    let busy = false;
    let generation = 0;
    let interrupted = false;
    let last = performance.now();
    let interval = 200;
    let freshUntil = Infinity;
    let next = 0;
    // Expire a hung native poll too. A late result cannot reapply old exposure.
    const pause = (now: number, delay: number) => {
      generation++;
      busy = false;
      freshUntil = Infinity;
      exposure?.reset();
      setState('unknown');
      if (!interrupted && hints.current) fallback.current(true);
      interrupted = true;
      sampler.current(false, 180).catch(() => undefined);
      interval = 200;
      next = now + delay;
      last = next;
    };
    const tick = async () => {
      const now = performance.now();
      if (now > freshUntil) {
        freshUntil = Infinity;
        exposure?.reset();
        setState('unknown');
      }
      if (now - last > 3000) {
        pause(now, 1000);
        return;
      }
      if (busy || now < next) return;
      next = now + Math.min(350, interval);
      const ticket = generation;
      busy = true;
      try {
        const packet = await sampler.current(true, interval - 20);
        if (cancelled || generation !== ticket || !packet || performance.now() - now > 300) return;
        const frame = decodeLighting(packet, mirror);
        if (!frame) return;
        last = now;
        freshUntil = now + 700 - frame.age;
        interval = rate(now, Math.max(frame.duration, performance.now() - now), frame.heat);
        if (!interval) {
          pause(now, 10000);
          return;
        }
        if (interrupted) {
          interrupted = false;
          fallback.current(false);
        }
        observer.current?.(frame.faces, histogram(frame.scene).p50);
        const faceStatus = guide(frame);
        const status = warnings ? warnings({...frame, faces: []}) : faceStatus;
        const warning = status === 'dark' || status === 'bright' || status === 'dim' || status === 'glare' || status === 'contrast';
        const hidden = interval === 1000 || (exposureWarningsOnly && !warning);
        setState(hidden ? 'unknown' : status);
      } catch {
        if (!cancelled && generation === ticket) next = performance.now() + 500;
      } finally {
        if (generation === ticket) busy = false;
      }
    };
    const timer = setInterval(tick, 50);
    tick();
    return () => {
      cancelled = true;
      activeExposure.current = undefined;
      exposure?.reset();
      clearInterval(timer);
      sampler.current(false, 180).catch(() => undefined);
    };
  }, [tap, mirror, exposureWarningsOnly, onExposure, onLamp, exposureLimit]);

  // Apply the selection to both a newly created tracker and a running one.
  useEffect(() => {
    activeExposure.current?.setLampLevel(lampLevel);
  });

  return !showHints || state === 'unknown' ? null : <LightingNotice
    top={top} availableHeight={availableHeight} onVisibilityChange={onVisibilityChange} state={state} />;
}

export function LightingNotice({top, availableHeight = Infinity, onVisibilityChange, state}:
  NoticeLayout & {state: Exclude<Lighting, 'unknown'>}) {
  const [height, setHeight] = useState(0);
  const compact = availableHeight < 76;
  const simple = state === 'good' || state === 'frontLight' || state === 'unavailable';
  const tip = simple ? null : tips[state];
  const color = !tip && state !== 'unavailable' ? '#A6FFCA' : '#FFD384';
  const fits = height <= availableHeight && (height > 0 || availableHeight === Infinity);
  useLayoutEffect(() => {
    if (!fits || !onVisibilityChange) return;
    onVisibilityChange(true);
    return () => onVisibilityChange(false);
  }, [fits, onVisibilityChange]);
  return <View pointerEvents="none" accessible={fits} accessibilityLiveRegion={fits ? 'polite' : 'none'}
    accessibilityElementsHidden={!fits} importantForAccessibility={fits ? 'auto' : 'no-hide-descendants'}
    onLayout={event => setHeight(Math.ceil(event.nativeEvent.layout.height))}
    style={[styles.hint, tip && !compact ? styles.advice : styles.compact, tip && styles.amber, {top}, !fits && styles.hidden]}>
    {simple ? <>
      <Sun size={14} color={color} />
      <Text style={[styles.label, {color}]}>{messages[state]}</Text>
    </> : <>
      {compact ? <Sun size={14} color={color} /> : <View style={styles.heading}>
        <Sun size={14} color={color} />
        <Text style={styles.title}>{tips[state].title}</Text>
      </View>}
      <Text style={styles.action}>{tips[state].action}</Text>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  hidden: {opacity: 0},
  hint: {
    position: 'absolute', alignSelf: 'center', maxWidth: '78%', borderRadius: 14,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  compact: {flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#08151099'},
  advice: {gap: 2},
  amber: {backgroundColor: '#101010D6'},
  heading: {flexDirection: 'row', alignItems: 'center', gap: 5},
  title: {flexShrink: 1, color: '#FFD384', fontWeight: '700', fontSize: 13},
  action: {flexShrink: 1, color: '#FFFFFF', fontSize: 14, lineHeight: 19, fontWeight: '500'},
  label: {flexShrink: 1, fontSize: 13, fontWeight: '600'},
});
