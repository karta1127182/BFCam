import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet} from 'react-native';
import {Sun} from 'lucide-react-native';
import {Text, View} from '../../i18n/components';
import {createLightingRate, createLightingTracker, decodeLighting, type MeterPoint, type Lighting} from '../../utils/lighting';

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
    action: '請人物面向亮處，從亮處那側拍',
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
  unavailable: '此相機模式暫不支援光線引導',
};

type Props = {
  top: number;
  exposureWarningsOnly?: boolean;
  tap?: MeterPoint;
  mirror?: boolean;
  sample: (active: boolean, delay: number) => Promise<number[] | null>;
  onUnavailable: () => void;
};

export function LightingGuide({top, sample, onUnavailable, tap, mirror = false, exposureWarningsOnly = false}: Props) {
  const [state, setState] = useState<Lighting>('unknown');
  const sampler = useRef(sample);
  sampler.current = sample;
  const fallback = useRef(onUnavailable);
  fallback.current = onUnavailable;

  useEffect(() => {
    setState('unknown');
    const guide = createLightingTracker(tap);
    const rate = createLightingRate();
    let cancelled = false;
    let busy = false;
    let last = performance.now();
    let interval = 200;
    let freshUntil = Infinity;
    let next = 0;
    const tick = async () => {
      const now = performance.now();
      if (now > freshUntil) {
        freshUntil = Infinity;
        setState('unknown');
      }
      if (now - last > 3000) {
        fallback.current();
        return;
      }
      if (busy || now < next) return;
      next = now + Math.min(350, interval);
      busy = true;
      try {
        const packet = await sampler.current(true, interval - 20);
        if (cancelled || !packet || performance.now() - now > 300) return;
        const frame = decodeLighting(packet, mirror);
        if (!frame) return;
        last = now;
        freshUntil = now + 700 - frame.age;
        interval = rate(now, Math.max(frame.duration, performance.now() - now), frame.heat);
        if (!interval) {
          fallback.current();
          return;
        }
        const status = guide(exposureWarningsOnly ? {...frame, faces: []} : frame);
        const warning = status === 'dark' || status === 'bright' || status === 'dim' || status === 'glare' || status === 'contrast';
        const hidden = interval === 1000 || (exposureWarningsOnly && !warning);
        setState(hidden ? 'unknown' : status);
      } catch {
        if (!cancelled) fallback.current();
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(tick, 50);
    tick();
    return () => {
      cancelled = true;
      clearInterval(timer);
      sampler.current(false, 180).catch(() => undefined);
    };
  }, [tap, mirror, exposureWarningsOnly]);

  return state === 'unknown' ? null : <LightingNotice top={top} state={state} />;
}

export function LightingNotice({top, state}: {top: number; state: Exclude<Lighting, 'unknown'>}) {
  if (state === 'good' || state === 'unavailable') {
    const color = state === 'good' ? '#A6FFCA' : '#FFD384';
    return <View pointerEvents="none" style={[styles.hint, styles.compact, {top}]}>
      <Sun size={14} color={color} />
      <Text accessibilityLiveRegion="polite" style={[styles.label, {color}]}>{messages[state]}</Text>
    </View>;
  }
  const tip = tips[state];
  return <View pointerEvents="none" style={[styles.hint, styles.advice, {top}]} accessible accessibilityLiveRegion="polite">
    <View style={styles.heading}>
      <Sun size={14} color="#FFD384" />
      <Text style={styles.title}>{tip.title}</Text>
    </View>
    <Text style={styles.action}>{tip.action}</Text>
  </View>;
}

const styles = StyleSheet.create({
  hint: {
    position: 'absolute', alignSelf: 'center', maxWidth: '78%', borderRadius: 14,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  compact: {flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#08151099'},
  advice: {gap: 2, backgroundColor: '#101010AD'},
  heading: {flexDirection: 'row', alignItems: 'center', gap: 5},
  title: {flexShrink: 1, color: '#FFD384', fontWeight: '700', fontSize: 13},
  action: {color: '#FFFFFF', fontSize: 14, lineHeight: 19, fontWeight: '500'},
  label: {flexShrink: 1, fontSize: 13, fontWeight: '600'},
});
