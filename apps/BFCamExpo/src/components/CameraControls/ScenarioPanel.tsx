import {PoseZoom} from '../CameraControls/PoseZoom';
import {CameraPanelTransition, useCameraPanelLayout} from './CameraPanelTransition';
import React, {useState} from 'react';
import {StyleSheet} from 'react-native';
import {
  ArrowLeft, ArrowRight, Check, Coffee, Footprints, Moon, Mountain, Package,
  PawPrint, Square, UserRound, Utensils, type LucideIcon,
} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {guidedScenes, guidedSceneOptions, guidedSceneTemplateIndex, type GuidedScene} from '../../scenarios/guidedCapture';
import {scenarioPresets, type ScenarioPreset} from '../../scenarios';
import {compositionTemplates} from '../../templates';
import {colors} from '../../theme';
import type {SilhouetteDefinition} from '../../types/composition';
import {PoseDrawing} from '../Silhouette/Silhouette';

const presetIcons: Record<string, LucideIcon> = {
  portrait: UserRound, food: Utensils, restaurant: Coffee, landscape: Mountain,
  night: Moon, pet: PawPrint, product: Package,
};
const guidedIcons = {wall: Square, stairs: Footprints, cafe: Coffee};

type Props = {
  landscape?: boolean;
  activeScenarioId: string | null;
  activePose: SilhouetteDefinition['variant'];
  onApplyPreset: (scenario: ScenarioPreset) => void;
  onApplyGuidedScene?: (scene: GuidedScene, pose: SilhouetteDefinition['variant']) => void;
};

export function ScenarioPanel({landscape, activeScenarioId, activePose, onApplyPreset, onApplyGuidedScene}: Props) {
  const [scene, setScene] = useState<GuidedScene | null>(null);
  const animateLayout = useCameraPanelLayout();
  const selectScene = (next: GuidedScene | null) => {
    animateLayout();
    setScene(next);
  };

  if (scene && onApplyGuidedScene) {
    return <CameraPanelTransition key={scene.id} style={styles.panel}>
      <View style={styles.sceneHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="返回情境" onPress={() => selectScene(null)}
          style={({pressed}) => [styles.back, pressed && styles.pressed]}>
          <ArrowLeft size={20} color={colors.primarySoft} />
        </Pressable>
        <View style={styles.sceneHeading}>
          <Text accessibilityRole="header" style={styles.sceneTitle}>{scene.title}</Text>
          <Text style={styles.detail}>{compositionTemplates[guidedSceneTemplateIndex(scene)]?.name} · {scene.hint}</Text>
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.sectionTitle}>選擇姿勢</Text>
      <View style={styles.grid}>
        {guidedSceneOptions(scene).map(pose => {
          const selected = activeScenarioId === scene.id && activePose === pose.id;
          return <Pressable key={pose.id} accessibilityRole="button" accessibilityLabel={pose.name}
            accessibilityHint="套用情境與姿勢" accessibilityState={{selected}}
            onPress={() => onApplyGuidedScene(scene, pose.id)}
            style={({pressed}) => [styles.poseCard, landscape && styles.landscapeCard,
              selected && styles.selected, pressed && styles.pressed]}>
            <View pointerEvents="none" style={styles.posePreview}><PoseDrawing variant={pose.id} /></View>
            <Text numberOfLines={2} style={styles.name}>{pose.name}<PoseZoom id={pose.id} templateId={scene.templateId} /></Text>
            {selected && <Check size={14} color={colors.primarySoft} />}
          </Pressable>;
        })}
      </View>
    </CameraPanelTransition>;
  }

  return <CameraPanelTransition key="overview" style={styles.panel}>
    {onApplyGuidedScene && <>
      <Text accessibilityRole="header" style={styles.sectionTitle}>依情境挑姿勢</Text>
      <View style={styles.sceneRow}>
        {guidedScenes.map(item => {
          const Icon = guidedIcons[item.id];
          const selected = activeScenarioId === item.id;
          return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title}
            accessibilityHint="開啟姿勢清單" accessibilityState={{selected}} onPress={() => selectScene(item)}
            style={({pressed}) => [styles.sceneCard, selected && styles.selected, pressed && styles.pressed]}>
            <Icon size={18} color={selected ? colors.primarySoft : colors.textSecondary} />
            <Text numberOfLines={1} style={styles.name}>{item.title}</Text>
            {selected ? <Check size={14} color={colors.primarySoft} /> : <ArrowRight size={14} color={colors.textSecondary} />}
          </Pressable>;
        })}
      </View>
    </>}
    <Text accessibilityRole="header" style={styles.sectionTitle}>快速套用</Text>
    <View style={styles.grid}>
      {scenarioPresets.map(preset => {
        const Icon = presetIcons[preset.id] ?? Square;
        const selected = activeScenarioId === preset.id;
        return <Pressable key={preset.id} accessibilityRole="button"
          accessibilityLabel={preset.name} accessibilityHint={preset.description} accessibilityState={{selected}}
          onPress={() => onApplyPreset(preset)}
          style={({pressed}) => [styles.presetCard, landscape && styles.landscapeCard,
            selected && styles.selected, pressed && styles.pressed]}>
          <View style={styles.cardHeader}>
            <Icon size={18} color={selected ? colors.primarySoft : colors.textSecondary} />
            <Text style={styles.name} numberOfLines={1}>{preset.name}</Text>
            {selected && <Check size={14} color={colors.primarySoft} />}
          </View>
          <Text style={styles.detail} numberOfLines={2}>{preset.description}</Text>
          <Text style={styles.filter} numberOfLines={1}>{preset.filterName} · {Math.round(preset.filterStrength * 100)}%</Text>
        </Pressable>;
      })}
    </View>
  </CameraPanelTransition>;
}

const styles = StyleSheet.create({
  panel: {padding: 12, gap: 9},
  sectionTitle: {color: colors.textSecondary, fontWeight: '700', fontSize: 13},
  sceneRow: {flexDirection: 'row', gap: 6},
  sceneCard: {flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 4,
    borderRadius: 12, borderWidth: 1, backgroundColor: colors.card, borderColor: colors.borderStrong},
  sceneHeading: {flex: 1, gap: 3},
  sceneHeader: {flexDirection: 'row', alignItems: 'center', gap: 8},
  sceneTitle: {color: colors.text, fontWeight: '800', fontSize: 16},
  back: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, borderRadius: 12},
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  presetCard: {width: '48%', minHeight: 95, padding: 9, gap: 5, borderRadius: 12, borderWidth: 1,
    borderColor: colors.borderStrong, backgroundColor: colors.card},
  poseCard: {width: '48%', minHeight: 68, padding: 8, gap: 6, borderRadius: 12, borderWidth: 1, flexDirection: 'row',
    alignItems: 'center', borderColor: colors.borderStrong, backgroundColor: colors.card},
  posePreview: {width: 31, height: 46, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surface},
  landscapeCard: {width: '32%'},
  cardHeader: {flexDirection: 'row', alignItems: 'center', gap: 5},
  name: {flex: 1, color: colors.text, fontSize: 13, fontWeight: '700'},
  detail: {color: colors.textSecondary, fontSize: 12, lineHeight: 16},
  filter: {color: colors.primarySoft, fontSize: 11, fontWeight: '600'},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  pressed: {opacity: .72},
});
