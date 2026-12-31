import {CompositionPreview, type PreviewActions} from './CompositionPreview';
import {RangePicker} from '../CameraControls/PoseZoom';
import type {ShotRange} from '../../templates/poseSuggestions';
import {PoseZoom} from '../CameraControls/PoseZoom';
import {SmartPoseGuidePanel} from './SmartPoseGuidePanel';
import type {SmartPoseGuide} from '../../hooks/useSmartPoseGuide';
import {OtherPoseBrowser} from './OtherPoseBrowser';
import {CameraPanelTransition} from '../CameraControls/CameraPanelTransition';
import {Pressable, Text, View} from '../../i18n/components';
import React, {useState} from 'react';
import {ActivityIndicator, Platform, ScrollView, StyleSheet, Switch} from 'react-native';
import {ChevronLeft, ChevronRight, Grid3X3, PersonStanding, ScanLine, X} from 'lucide-react-native';
import type {CompositionRecommendation} from '../../utils/compositionRecommender';
import {suggestedCompositionPoses} from '../../templates/poseSuggestions';
import {autoCaptureReferenceArtwork, autoCaptureReferenceJoints} from '../../silhouettes/referenceJoints';
import {isGroupReferencePose} from '../../silhouettes/groupReferenceJoints';
import {isManualCaptureReference} from '../../silhouettes/referencePoses';
import type {SilhouetteDefinition} from '../../types/composition';
import {PoseThumbnail} from '../Silhouette/PoseThumbnail';
import {colors, radii} from '../../theme';

const steps = {
  scene: '讀取場景',
  composition: '選擇構圖',
  pose: '選擇姿勢',
} as const;

type Props = {
  actions?: PreviewActions;
  range?: ShotRange;
  onRange?: (range: ShotRange) => void;
  step: keyof typeof steps;
  smartPoseGuide?: SmartPoseGuide;
  onSelectSmartPose?: (pose: SilhouetteDefinition['variant'], mirror: boolean) => void;
  analyzing: boolean;
  recommendations: CompositionRecommendation[];
  personCount: number;
  templateId: string;
  autoCapture: boolean;
  hint: string;
  fixedFrame?: boolean;
  top: number;
  bottom: number;
  left: number;
  right: number;
  onSelectPose: (pose: SilhouetteDefinition['variant']) => void;
  onBack: () => void;
  onToggleAutoCapture?: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  onApply: (recommendation: CompositionRecommendation) => void;
};

export function RecommendationPanel(props: Props) {
  const {step, personCount, range = 'auto', onRange} = props;
  const [allPoses, setAllPoses] = useState(false);
  const showBack = step === 'pose';
  const suggested = step === 'pose' ? suggestedCompositionPoses(props.templateId, Math.max(1, personCount), range) : [];
  const title = props.actions && showBack ? '2 · 姿勢選填' : steps[step];
  if (props.actions && step === 'composition' && props.recommendations.length) {
    return <View pointerEvents="box-none" style={[styles.position, styles.dock, props.fixedFrame && styles.side, {
      top: props.top, bottom: props.bottom, left: props.left, right: props.right,
    }]}>
      <CompositionPreview side={!!props.fixedFrame} actions={props.actions} items={props.recommendations} dismiss={props.onDismiss} />
    </View>;
  }

  return <View pointerEvents="box-none" style={[styles.position, {
    top: props.top, bottom: props.bottom, left: props.left, right: props.right,
  }]}>
    <View style={[styles.panel, props.fixedFrame && styles.fixedPanel]}>
      <View style={styles.header}>
        {showBack && <Pressable accessibilityRole="button" accessibilityLabel="上一步" onPress={props.onBack} style={styles.icon}>
          <ChevronLeft size={20} color={colors.text} />
        </Pressable>}
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        </View>
        {showBack && props.actions && <Pressable accessibilityRole="button" style={styles.skip} onPress={() => props.actions?.skip()}>
          <Text style={styles.optionTitle}>只用構圖</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="關閉構圖推薦" onPress={props.onDismiss} style={styles.icon}>
          <X size={19} color={colors.textSecondary} />
        </Pressable>
      </View>
      {step === 'pose' && props.onToggleAutoCapture && <View style={styles.switchRow}>
        <Text style={styles.optionTitle}>自動快門</Text>
        <Switch accessibilityLabel="自動快門" value={props.autoCapture} onValueChange={props.onToggleAutoCapture}
          trackColor={{false: colors.card, true: colors.primary}} />
      </View>}
      <ScrollView style={styles.scroll} key={step}>
        <CameraPanelTransition key={step} style={styles.content}>
        {step === 'scene' && <View style={styles.statusRow}>
          {props.analyzing ? <ActivityIndicator color={colors.primary} /> :
            <ScanLine size={20} color={colors.primary} />}
          <Text accessibilityLiveRegion="polite" style={styles.copyText}>{props.hint}</Text>
          {!props.analyzing && <Pressable accessibilityRole="button" onPress={props.onRetry} style={styles.primaryButton}>
            <Text style={styles.primaryLabel}>重試</Text>
          </Pressable>}
        </View>}
        {step === 'composition' && props.recommendations.map((item, index) => <Pressable
          key={`${item.templateIndex}-${index}`} accessibilityRole="button"
          onPress={() => props.onApply(item)} style={[styles.option, index === 0 && styles.featured]}>
          <View style={styles.symbol}><Grid3X3 size={20} color={colors.primarySoft} /></View>
          <View style={styles.copy}>
            <Text style={styles.optionTitle}>{item.title}</Text>
            <Text style={styles.copyText} numberOfLines={3}>{item.reason}</Text>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </Pressable>)}
        {step === 'pose' && personCount <= 4 && onRange && <RangePicker value={range} onChange={onRange} />}
        {step === 'pose' && !allPoses && props.smartPoseGuide && props.onSelectSmartPose && <SmartPoseGuidePanel
          guide={props.smartPoseGuide} onSelect={props.onSelectSmartPose} onBrowse={() => {
            props.smartPoseGuide?.setExpanded(false);
            setAllPoses(true);
          }} />}
        {step === 'pose' && (!props.smartPoseGuide?.expanded || allPoses) && <Pressable accessibilityRole="button" accessibilityState={{expanded: allPoses}}
          onPress={() => setAllPoses(value => !value)} style={styles.toggle}>
          <Text style={styles.optionTitle}>{allPoses ? '只看推薦姿勢' : '查看其他姿勢'}</Text>
        </Pressable>}
        {step === 'pose' && allPoses && <OtherPoseBrowser key={range} range={range} onSelect={props.onSelectPose} />}
        {step === 'pose' && !allPoses && !props.smartPoseGuide?.expanded && suggested.map(pose => {
          const supported = !isManualCaptureReference(pose.id) && (Platform.OS === 'ios'
            ? !isGroupReferencePose(pose.id) && (pose.category === '人物' || Boolean(autoCaptureReferenceArtwork(pose.id)))
            : pose.category === '人物' || Boolean(autoCaptureReferenceJoints(pose.id)));
          return <Pressable key={pose.id} accessibilityRole="button" onPress={() => props.onSelectPose(pose.id)} style={styles.option}>
            <View style={styles.thumbnail}><PoseThumbnail variant={pose.id} /></View>
            <View style={styles.copy}>
              <Text style={styles.optionTitle}>{pose.name}<PoseZoom id={pose.id} templateId={props.templateId} /></Text>
              <Text style={styles.copyText}>{supported ? '支援構圖自動快門' : '手動快門'}</Text>
            </View>
            <ChevronRight size={18} color={colors.textSecondary} />
          </Pressable>;
        })}
        {step === 'pose' && !allPoses && !props.smartPoseGuide?.expanded && !suggested.length && <Pressable accessibilityRole="button" onPress={() => props.onSelectPose('full-body')} style={styles.option}>
          <PersonStanding size={20} color={colors.primary} />
          <Text style={styles.copyText}>自然站姿</Text>
          <ChevronRight size={18} color={colors.textSecondary} />
        </Pressable>}

        </CameraPanelTransition>
      </ScrollView>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  dock: {justifyContent: 'flex-end'},
  side: {alignItems: 'flex-end'},
  skip: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 8},
  position: {position: 'absolute', zIndex: 35, justifyContent: 'flex-start'},
  fixedPanel: {flex: 1, padding: 8, gap: 4, backgroundColor: 'rgba(17,19,22,0.94)'},
  panel: {flexShrink: 1, padding: 12, gap: 8, borderRadius: radii.large, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface},
  header: {flexDirection: 'row', alignItems: 'center', gap: 8},
  title: {fontSize: 17, fontWeight: '700', color: colors.text},
  icon: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card},
  scroll: {flexGrow: 0, flexShrink: 1},
  content: {gap: 8, paddingBottom: 2},
  option: {minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  toggle: {minHeight: 44, justifyContent: 'center', alignItems: 'center'},
  featured: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  copy: {flex: 1, gap: 3},
  optionTitle: {color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1},
  copyText: {color: colors.textSecondary, fontSize: 12, lineHeight: 17, flexShrink: 1},
  symbol: {width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radii.small, backgroundColor: colors.surface},
  thumbnail: {width: 32, height: 48},
  statusRow: {minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: radii.medium, backgroundColor: colors.card},
  primaryButton: {minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: radii.medium, backgroundColor: colors.primary},
  primaryLabel: {fontSize: 13, fontWeight: '700', color: colors.background},
  switchRow: {minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8},
});
