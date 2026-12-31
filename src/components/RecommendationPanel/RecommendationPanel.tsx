import {CompositionPreview, type PreviewActions} from './CompositionPreview';
import {RangePicker} from '../CameraControls/PoseZoom';
import type {ShotRange} from '../../templates/poseSuggestions';
import {SmartPoseGuidePanel} from './SmartPoseGuidePanel';
import type {SmartPoseGuide} from '../../hooks/useSmartPoseGuide';
import {OtherPoseBrowser} from './OtherPoseBrowser';
import {CameraPanelTransition} from '../CameraControls/CameraPanelTransition';
import {Pressable, Text, View} from '../../i18n/components';
import React, {useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet} from 'react-native';
import type {CompositionRecommendation} from '../../utils/compositionRecommender';
import {suggestedCompositionPoses} from '../../templates/poseSuggestions';
import type {SilhouetteDefinition} from '../../types/composition';
import {CompositionPoseSuggestions} from './CompositionPoseSuggestions';
import {colors, radii, typography} from '../../theme';

type Props = {
  actions?: PreviewActions;
  range?: ShotRange;
  onRange?: (range: ShotRange) => void;
  filmInset?: number;
  smartPoseGuide?: SmartPoseGuide;
  onSelectSmartPose?: (pose: SilhouetteDefinition['variant'], mirror: boolean) => void;
  analyzing?: boolean; step?: 'scene' | 'composition' | 'pose'; hint?: string; onBack?: () => void; onRetry?: () => void; landscapeFrame?: {top: number; bottom: number; left: number; right: number}; recommendations: CompositionRecommendation[]; onApply: (recommendation: CompositionRecommendation) => void; onDismiss: () => void; personCount: number | null; templateId: string; onSelectPose: (pose: SilhouetteDefinition['variant']) => void};

export function RecommendationPanel({actions, range = 'auto', onRange, filmInset = 0, recommendations, onApply, onDismiss, personCount, templateId, onSelectPose, landscapeFrame, analyzing, step, hint, onBack, onRetry, smartPoseGuide, onSelectSmartPose}: Props) {
  const [allPoses, setAllPoses] = useState(false);
  const posePersonCount = personCount === 0 ? 1 : personCount;
  if (actions && recommendations.length && !analyzing) {
    return <View pointerEvents="box-none" style={[styles.overlay, styles.dock, landscapeFrame, landscapeFrame && styles.side, {bottom: (landscapeFrame?.bottom ?? 68) + filmInset}]}>
      <CompositionPreview side={!!landscapeFrame} actions={actions} items={recommendations} dismiss={onDismiss} />
    </View>;
  }
  const showPoses = (step ? step === 'pose' : !landscapeFrame || recommendations.length === 0) && posePersonCount !== null &&
    (Boolean(actions) || Boolean(smartPoseGuide && onSelectSmartPose) || suggestedCompositionPoses(templateId, posePersonCount).length > 0);
  if (!step && !analyzing && !recommendations.length && !showPoses) return null;
  return <View pointerEvents="box-none" style={[styles.overlay, landscapeFrame, {bottom: (landscapeFrame?.bottom ?? 68) + filmInset}]}>
    <ScrollView style={[styles.panel, landscapeFrame && styles.landscapePanel]} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>智慧構圖推薦</Text>
          {step ? <Text style={styles.title}>{step === 'scene' ? '智慧構圖分析' : step === 'pose' ? (actions ? '2 · 姿勢選填' : '選擇姿勢') : '選擇構圖'}</Text> : landscapeFrame ? <Text style={styles.title}>{analyzing ? '偵測中…' : showPoses ? '選擇姿勢' : '選擇構圖'}</Text>
            : recommendations.length > 0 && <Text style={styles.title}>最佳構圖已自動套用</Text>}
        </View>
        {step === 'pose' && onBack && <Pressable accessibilityRole="button" accessibilityLabel="上一步" style={styles.skip} onPress={onBack}>
          <Text style={styles.apply}>上一步</Text>
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="關閉構圖推薦" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
      <CameraPanelTransition key={showPoses ? 'pose' : analyzing ? 'analysis' : 'composition'}>
      {analyzing && <ActivityIndicator color={colors.primary} />}
      {step === 'scene' && !!hint && <Text style={styles.reason}>{hint}</Text>}
      {step === 'scene' && !analyzing && onRetry && <Pressable accessibilityRole="button" onPress={onRetry}>
        <Text style={styles.apply}>重試</Text>
      </Pressable>}
      {showPoses && <>
        {actions && <Pressable accessibilityRole="button" style={styles.skip} onPress={() => actions.skip()}>
          <Text style={styles.apply}>只用構圖</Text>
        </Pressable>}
        {posePersonCount <= 4 && onRange && <RangePicker value={range} onChange={onRange} />}
        {!allPoses && smartPoseGuide && onSelectSmartPose && <SmartPoseGuidePanel guide={smartPoseGuide}
          onSelect={onSelectSmartPose} onBrowse={() => {
            smartPoseGuide.setExpanded(false);
            setAllPoses(true);
          }} />}
        {!allPoses && !smartPoseGuide?.expanded && <CompositionPoseSuggestions range={range} templateId={templateId} personCount={posePersonCount} onSelect={onSelectPose} />}
        {(!smartPoseGuide?.expanded || allPoses) && <Pressable accessibilityRole="button" accessibilityState={{expanded: allPoses}}
          onPress={() => setAllPoses(value => !value)} style={styles.poseToggle}>
          <Text style={styles.apply}>{allPoses ? '只看推薦姿勢' : '查看其他姿勢'}</Text>
        </Pressable>}
        {allPoses && <OtherPoseBrowser key={range} range={range} onSelect={onSelectPose} />}
      </>}
      {(!step || step === 'composition') && recommendations.map((recommendation, index) => <Pressable key={`${recommendation.templateIndex}-${recommendation.title}`} accessibilityRole="button" onPress={() => onApply(recommendation)} style={[styles.option, index === 0 && styles.best]}>
        <View style={styles.rank}><Text style={styles.rankText}>{index + 1}</Text></View>
        <View style={styles.copy}><Text style={styles.optionTitle}>{recommendation.title}{index === 0 ? ' · 最適合' : ''}</Text><Text numberOfLines={2} style={styles.reason}>{recommendation.reason}</Text></View>
        <Text style={styles.apply}>{step || landscapeFrame ? '選用' : index === 0 ? '已套用' : '改用'}</Text>
      </Pressable>)}
      </CameraPanelTransition>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  dock: {justifyContent: 'flex-end'},
  side: {alignItems: 'flex-end'},
  skip: {minHeight: 44, justifyContent: 'center', paddingHorizontal: 8},
  poseToggle: {minHeight: 44, justifyContent: 'center'},
  overlay: {position: 'absolute', zIndex: 30, left: 14, right: 14, top: '22%', bottom: 68},
  landscapePanel: {flexGrow: 1, flexShrink: 1},
  panel: {flexGrow: 0, borderRadius: radii.large, borderWidth: 1, borderColor: 'rgba(215,185,120,.28)', backgroundColor: 'rgba(18,23,28,.98)'},
  content: {padding: 16},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10},
  eyebrow: {...typography.eyebrow, color: colors.primary}, title: {...typography.title, color: colors.text, marginTop: 3},
  heading: {flex: 1},
  close: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card}, closeText: {color: colors.text, fontSize: 23, lineHeight: 26},
  option: {minHeight: 70, flexDirection: 'row', alignItems: 'center', padding: 11, marginTop: 8, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  best: {borderColor: colors.primary, backgroundColor: colors.primaryMuted}, rank: {width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary}, rankText: {color: '#211A0F', fontWeight: '900'},
  copy: {flex: 1, marginHorizontal: 11}, optionTitle: {color: colors.text, fontSize: 14, fontWeight: '700'}, reason: {color: colors.textSecondary, fontSize: 11, marginTop: 3, lineHeight: 15}, apply: {color: colors.primarySoft, fontSize: 12, fontWeight: '800'},
});
