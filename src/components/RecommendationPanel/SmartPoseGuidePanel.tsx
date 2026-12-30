import {shutterLabel} from './shutterLabel';
import {PoseZoom} from '../CameraControls/PoseZoom';
import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import type {SmartPoseGuide} from '../../hooks/useSmartPoseGuide';
import {Pressable, Text, View} from '../../i18n/components';
import {colors, radii} from '../../theme';
import type {SilhouetteDefinition} from '../../types/composition';
import type {PoseMode, PoseStyle} from '../../utils/smartPoseRecommendation';
import {PoseThumbnail} from '../Silhouette/PoseThumbnail';

const stylesList: readonly (readonly [PoseStyle, string])[] = [
  ['any', '不限風格'], ['masculine', '男生風格'], ['feminine', '女生風格'],
];
const modes: readonly (readonly [PoseMode, string])[] = [
  ['auto', '自動'], ['standing', '站姿'], ['sitting', '坐姿'],
];

const statusText = {
  waiting: '保持動作，等待姿勢辨識。',
  empty: '讓人物進入畫面。',
  group: '合照請手動選擇姿勢。',
  low: '請讓頭部和肩膀清楚入鏡。',
  paused: '智慧引導暫停，可繼續拍攝。',
  ready: '目前沒有適合的姿勢，請切換風格或手動選擇。',
};

function Options<T extends string>({items, selected, onChange}: {
  items: readonly (readonly [T, string])[];
  selected: T;
  onChange: (value: T) => void;
}) {
  return <View style={styles.options}>
    {items.map(([id, title]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{selected: id === selected}}
      onPress={() => onChange(id)} style={[styles.option, id === selected && styles.selected]}>
      <Text style={styles.text}>{title}</Text>
    </Pressable>)}
  </View>;
}

export function SmartPoseGuidePanel({guide, onSelect, onBrowse}: {
  guide: SmartPoseGuide;
  onSelect: (pose: SilhouetteDefinition['variant'], mirror: boolean) => void;
  onBrowse: () => void;
}) {
  return <View style={styles.container}>
    <Pressable accessibilityRole="button" accessibilityLabel="智慧姿勢推薦" accessibilityState={{expanded: guide.expanded}}
      onPress={() => guide.setExpanded(!guide.expanded)} style={styles.header}>
      <Text style={styles.title}>智慧姿勢推薦</Text>
      <Text style={styles.text}>{guide.expanded ? '收合' : '展開'}</Text>
    </Pressable>
    {guide.expanded && <>
      <Options items={stylesList} selected={guide.style} onChange={guide.setStyle} />
      <View style={styles.options}>
        <Options items={modes} selected={guide.mode} onChange={guide.setMode} />
        <Pressable accessibilityRole="button" accessibilityState={{selected: guide.mirrorScene}}
          onPress={() => guide.setMirrorScene(!guide.mirrorScene)} style={[styles.option, guide.mirrorScene && styles.selected]}>
          <Text style={styles.text}>對鏡拍</Text>
        </Pressable>
      </View>
      <View style={styles.results}>
      {guide.choices.length > 0
        ? <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
          {guide.choices.map(choice => <Pressable key={choice.id} accessibilityRole="button" accessibilityLabel={choice.label}
            onPress={() => onSelect(choice.id, choice.mirror)} style={styles.card}>
            <View style={[styles.artwork, choice.mirror && styles.mirrored]}>
              <PoseThumbnail variant={choice.id} />
            </View>
            <Text style={styles.text}>{choice.label}<PoseZoom id={choice.id} />{'\n'}{shutterLabel(choice.id)}</Text>
            <Text style={styles.detail}>{choice.reason}</Text>
          </Pressable>)}
        </ScrollView>
        : <Text accessibilityLiveRegion="polite" style={styles.detail}>{statusText[guide.state]}</Text>}
      </View>
      <View style={styles.options}>
        {guide.canAdvance && <Pressable accessibilityRole="button" onPress={guide.nextBatch} style={styles.option}>
          <Text style={styles.text}>換一組</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" onPress={onBrowse} style={styles.option}>
          <Text style={styles.text}>所有姿勢</Text>
        </Pressable>
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: {gap: 6, marginBottom: 8},
  header: {minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  title: {flexShrink: 1, color: colors.primarySoft, fontSize: 14, fontWeight: '700'},
  options: {flexDirection: 'row', flexWrap: 'wrap', gap: 4},
  option: {minHeight: 48, minWidth: 48, paddingHorizontal: 9, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radii.medium},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  results: {minHeight: 136, justifyContent: 'center'},
  cards: {gap: 8},
  card: {width: 108, minHeight: 88, padding: 8, gap: 4, backgroundColor: colors.card, borderRadius: radii.medium},
  artwork: {height: 65, alignSelf: 'stretch'},
  mirrored: {transform: [{scaleX: -1}]},
  text: {color: colors.text, fontSize: 13},
  detail: {color: colors.textSecondary, fontSize: 12},
});
