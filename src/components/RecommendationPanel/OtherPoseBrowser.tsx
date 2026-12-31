import {matchesRange, type ShotRange} from '../../templates/poseSuggestions';
import {shutterLabel} from './shutterLabel';
import {PoseZoom} from '../CameraControls/PoseZoom';
import React, {useMemo, useState} from 'react';
import {FlatList, ScrollView, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {accessoryGroups, isAccessoryGroup, silhouettePoseGroups, matchesSilhouetteCategory, matchesSilhouettePoseGroup, selectablePoseCatalog, type SilhouettePoseGroup} from '../../silhouettes/catalog';
import {colors, radii} from '../../theme';
import type {SilhouetteDefinition} from '../../types/composition';
import {PoseThumbnail} from '../Silhouette/PoseThumbnail';

const modes = ['單人', '男', '女', '多人'] as const;
const singleGroups = ['蹲姿', '站姿', '坐姿', '趴姿', '對鏡拍'] as const;
const people = selectablePoseCatalog.filter(item => item.category === '人物');

export function OtherPoseBrowser({onSelect, range = 'auto'}: {
  range?: ShotRange;
  onSelect: (pose: SilhouetteDefinition['variant']) => void;
}) {
  const [group, setGroup] = useState<SilhouettePoseGroup | null>(null);
  const [category, setCategory] = useState<typeof modes[number]>('單人');
  const available = useMemo(() => people.filter(item => matchesRange(item, range) && (category === '單人'
    ? !matchesSilhouetteCategory(item, '多人') : matchesSilhouetteCategory(item, category))), [category, range]);
  const hasChoices = (value: SilhouettePoseGroup) => available.some(item => matchesSilhouettePoseGroup(item, value));
  const groups = (category === '單人' ? singleGroups : silhouettePoseGroups[category]).filter(hasChoices);
  const activeGroup = isAccessoryGroup(group) ? '配件' : group;
  const choices = useMemo(() => group ? available.filter(item => matchesSilhouettePoseGroup(item, group)) : available,
    [available, group]);
  return <View style={styles.browser}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {modes.map(mode => {
        const active = category === mode;
        return <Pressable key={mode} accessibilityRole="button" accessibilityState={{selected: active}}
          onPress={() => {setCategory(mode); setGroup(null);}}
          style={[styles.chip, active && styles.selected]}>
          <Text style={styles.label}>{mode}</Text>
        </Pressable>;
      })}
    </ScrollView>
    <ScrollView horizontal key={category} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {[null, ...groups].map(value => <Pressable key={value ?? 'all'} accessibilityRole="button"
        accessibilityState={{selected: value === activeGroup}} onPress={() => setGroup(value)}
        style={[styles.chip, value === activeGroup && styles.selected]}>
        <Text style={styles.label}>{value ?? '全部'}</Text>
      </Pressable>)}
    </ScrollView>
    {activeGroup === '配件' && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {accessoryGroups.filter(hasChoices).map(value => <Pressable key={value} accessibilityRole="button"
        accessibilityState={{selected: value === group}} onPress={() => setGroup(value)}
        style={[styles.chip, value === group && styles.selected]}>
        <Text style={styles.label}>{value}</Text>
      </Pressable>)}
    </ScrollView>}
    <FlatList key={`${category}:${group ?? 'all'}`} horizontal data={choices} keyExtractor={pose => pose.id}
      contentContainerStyle={styles.row} initialNumToRender={6} maxToRenderPerBatch={6} windowSize={3}
      ListEmptyComponent={<Text style={styles.label}>此分類目前沒有姿勢</Text>}
      renderItem={({item}) => <Pressable accessibilityRole="button" accessibilityLabel={item.name}
        onPress={() => onSelect(item.id)} style={styles.pose}>
        <View style={styles.thumbnail}><PoseThumbnail variant={item.id} /></View>
        <Text numberOfLines={3} adjustsFontSizeToFit minimumFontScale={.88} style={styles.label}>{item.name}<PoseZoom id={item.id} />{'\n'}{shutterLabel(item.id)}</Text>
      </Pressable>} />
  </View>;
}

const styles = StyleSheet.create({
  browser: {gap: 8},
  row: {gap: 8, paddingVertical: 2},
  chip: {minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.border, borderRadius: radii.medium},
  selected: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  pose: {width: 94, padding: 6, gap: 4, alignItems: 'center', backgroundColor: colors.card, borderRadius: radii.medium},
  thumbnail: {height: 64, width: 78},
  label: {color: colors.text, fontSize: 13},
});
