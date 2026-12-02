import {Pressable, Text, View} from '../../i18n/components';
import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import type {CompositionRecommendation} from '../../utils/compositionRecommender';
import {CompositionPoseSuggestions} from './CompositionPoseSuggestions';
import {compositionTemplates} from '../../templates';
import type {SilhouetteDefinition} from '../../types/composition';
import {colors, radii, typography} from '../../theme';

type Props = {top: number; bottom: number; left: number; right: number; personCount: number; templateId: string; onSelectPose: (pose: SilhouetteDefinition['variant']) => void; recommendations: CompositionRecommendation[]; onApply: (recommendation: CompositionRecommendation) => void; onDismiss: () => void};

export function RecommendationPanel({recommendations, onApply, onDismiss, personCount, templateId, onSelectPose, top, bottom, left, right}: Props) {
  if (!recommendations.length) return null;
  return <View pointerEvents="box-none" style={[styles.position, {top, bottom, left, right}]}>
    <ScrollView style={styles.panel} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>智慧構圖推薦</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="關閉構圖推薦" onPress={onDismiss} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
      {recommendations.map(recommendation => {
        const applied = compositionTemplates[recommendation.templateIndex]?.id === templateId;
        return <Pressable key={`${recommendation.templateIndex}-${recommendation.title}`}
          accessibilityRole="button" accessibilityState={{selected: applied}} accessibilityHint={recommendation.reason}
          onPress={() => onApply(recommendation)} style={[styles.option, applied && styles.best]}>
          <View style={styles.copy}>
            <Text style={styles.optionTitle}>{recommendation.title}</Text>
            <Text style={styles.reason}>{recommendation.reason}</Text>
          </View>
          <Text style={styles.apply}>{applied ? '已套用' : '改用'}</Text>
        </Pressable>;
      })}
      <CompositionPoseSuggestions templateId={templateId} personCount={personCount} onSelect={onSelectPose} />
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  position: {position: 'absolute', zIndex: 20, justifyContent: 'flex-start'},
  content: {padding: 16},
  panel: {flexGrow: 0, flexShrink: 1, borderRadius: radii.large, borderWidth: 1, borderColor: 'rgba(215,185,120,.28)', backgroundColor: 'rgba(18,23,28,.98)', shadowColor: '#000', shadowOpacity: .5, shadowRadius: 20, elevation: 16},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10},
  title: {...typography.title, color: colors.text, flexShrink: 1, marginRight: 8},
  close: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card}, closeText: {color: colors.text, fontSize: 23, lineHeight: 26},
  option: {minHeight: 70, flexDirection: 'row', alignItems: 'center', padding: 11, marginTop: 8, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  best: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  copy: {flex: 1, marginHorizontal: 11}, optionTitle: {color: colors.text, fontSize: 14, fontWeight: '700'}, reason: {color: colors.textSecondary, fontSize: 11, marginTop: 3, lineHeight: 15}, apply: {color: colors.primarySoft, fontSize: 12, fontWeight: '800'},
});
