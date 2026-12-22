import React, {useState} from 'react';
import {FlatList, ScrollView, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {silhouettePoseGroups, matchesSilhouettePoseGroup, selectablePoseCatalog, type SilhouettePoseGroup} from '../../silhouettes/catalog';
import {colors, radii} from '../../theme';
import type {SilhouetteDefinition} from '../../types/composition';
import {PoseDrawing} from '../Silhouette/Silhouette';

const groups: readonly SilhouettePoseGroup[] = ['站姿', '坐姿', '趴姿', ...silhouettePoseGroups.多人, '餐桌吃飯', ...silhouettePoseGroups.餐桌吃飯, '背影', ...silhouettePoseGroups.背影, ...silhouettePoseGroups.配件, '對鏡拍'];
const people = selectablePoseCatalog.filter(item => item.category === '人物');

export function OtherPoseBrowser({onSelect}: {
  onSelect: (pose: SilhouetteDefinition['variant']) => void;
}) {
  const [group, setGroup] = useState<SilhouettePoseGroup | null>(null);
  const choices = group ? people.filter(item => matchesSilhouettePoseGroup(item, group)) : people;
  return <View style={styles.browser}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {[null, ...groups].map(value => <Pressable key={value ?? 'all'} accessibilityRole="button"
        accessibilityState={{selected: value === group}} onPress={() => setGroup(value)}
        style={[styles.chip, value === group && styles.selected]}>
        <Text style={styles.label}>{value ?? '全部'}</Text>
      </Pressable>)}
    </ScrollView>
    <FlatList key={group ?? 'all'} horizontal data={choices} keyExtractor={pose => pose.id}
      contentContainerStyle={styles.row}
      ListEmptyComponent={<Text style={styles.label}>此分類目前沒有姿勢</Text>}
      renderItem={({item}) => <Pressable accessibilityRole="button" accessibilityLabel={item.name}
        onPress={() => onSelect(item.id)} style={styles.pose}>
        <View style={styles.thumbnail}><PoseDrawing variant={item.id} /></View>
        <Text numberOfLines={2} style={styles.label}>{item.name}</Text>
      </Pressable>} />
  </View>;
}

const styles = StyleSheet.create({
  browser: {gap: 8},
  row: {gap: 8, paddingVertical: 2},
  chip: {minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.border, borderRadius: radii.medium},
  selected: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  pose: {width: 100, padding: 8, gap: 4, alignItems: 'center', backgroundColor: colors.card, borderRadius: radii.medium},
  thumbnail: {height: 58, width: 38},
  label: {color: colors.text, fontSize: 13},
});
