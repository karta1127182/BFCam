import {ArrowLeft, ArrowRight} from 'lucide-react-native';
import React, {useMemo, useRef, useState} from 'react';
import {FlatList, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import type {SilhouetteCatalogItem} from '../../silhouettes/catalog';
import {rememberPose, restoreFavoritePose, toggleFavoritePose} from '../../store/poseLibrary';
import {colors} from '../../theme';
import {PoseCatalogCard, poseCardWidth} from './PoseCatalogCard';

type Props = {
  poses: SilhouetteCatalogItem[];
  category: string;
  selected: SilhouetteCatalogItem['id'];
  favorites: string[];
  compact: boolean;
  artworkHeight?: number;
  onClearRange?: () => void;
  onBrowse?: () => void;
  onSelect: (id: SilhouetteCatalogItem['id']) => void;
};

const gap = 10;
const inset = 14;

export function PoseCatalogList({poses, category, selected, favorites, compact, artworkHeight, onSelect, onBrowse, onClearRange}: Props) {
  const list = useRef<FlatList<SilhouetteCatalogItem>>(null);
  // This list remounts on a category change. Keep cards under the user's finger
  // when a selection moves to the front of the stored history.
  const [recentOrder, setRecentOrder] = useState<SilhouetteCatalogItem[]>();
  const items = recentOrder ?? poses;
  const selectedIndex = useMemo(() => items.findIndex(item => item.id === selected), [items, selected]);
  const [removed, setRemoved] = useState<{item: SilhouetteCatalogItem; index: number}>();
  const starred = useMemo(() => new Set(favorites), [favorites]);
  const width = poseCardWidth(compact);
  const [viewport, setViewport] = useState(0);
  const contentWidth = 2 * inset + items.length * width + Math.max(0, items.length - 1) * gap;
  const showJump = selectedIndex >= 0 && viewport > 0 && contentWidth > viewport;
  const positionedWidth = useRef<number | null>(null);
  const center = (index: number) => list.current?.scrollToIndex({index, viewPosition: .5, animated: false});
  const select = (id: Props['selected']) => {
    setRemoved(undefined);
    if (category === '最近' && !recentOrder) setRecentOrder(items);
    onSelect(id);
    rememberPose(id);
  };
  const step = (delta: number) => {
    const index = selectedIndex + delta;
    if (!items[index]) return;
    center(index);
    select(items[index].id);
  };
  const hasSteps = items.length > 1 && selectedIndex >= 0;
  return <>
    {removed && !starred.has(removed.item.id) ? <View style={styles.meta}>
      <Text accessibilityLiveRegion="polite" numberOfLines={2} style={styles.count}>
        <Text>{'已移除收藏'}</Text> · <Text style={styles.removedName}>{removed.item.name}</Text>
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel="復原取消收藏" accessibilityHint={removed.item.name}
        onPress={() => {
          restoreFavoritePose(removed.item.id, removed.index);
          setRemoved(undefined);
        }} style={({pressed}) => [styles.jump, pressed && styles.pressed]}>
        <Text style={styles.jumpText}>復原</Text>
      </Pressable>
    </View> : items.length > 0 && <View style={styles.meta}>
      {hasSteps ? <>
        <Pressable accessibilityLabel="上一個姿勢" accessibilityRole="button"
          accessibilityState={{disabled: selectedIndex === 0}} disabled={selectedIndex === 0}
          onPress={() => step(-1)} style={({pressed}) => [styles.step, (pressed || selectedIndex === 0) && styles.dim]}>
          <ArrowLeft size={19} color={colors.primary} />
        </Pressable>
        <Text numberOfLines={1} adjustsFontSizeToFit accessibilityLiveRegion="polite"
          style={styles.position}>{selectedIndex + 1} / {items.length}</Text>
        <Pressable accessibilityLabel="下一個姿勢" accessibilityRole="button"
          accessibilityState={{disabled: selectedIndex === items.length - 1}} disabled={selectedIndex === items.length - 1}
          onPress={() => step(1)} style={({pressed}) => [styles.step, (pressed || selectedIndex === items.length - 1) && styles.dim]}>
          <ArrowRight size={19} color={colors.primary} />
        </Pressable>
      </> : <Text numberOfLines={1} adjustsFontSizeToFit style={styles.count}>
        {items.length === 1 ? items[0].name : `${items.length} 款姿勢 · 左右滑動選擇`}
      </Text>}
      {showJump && <Pressable accessibilityRole="button" accessibilityLabel="回到所選姿勢"
        onPress={() => center(selectedIndex)}
        style={({pressed}) => [styles.jump, pressed && styles.pressed]}>
        <Text numberOfLines={2} adjustsFontSizeToFit style={styles.jumpText}>回到所選</Text>
      </Pressable>}
    </View>}
    {!items.length && <View style={styles.emptyBox}>
      <Text accessibilityLiveRegion="polite" style={styles.empty}>{onClearRange ? '此取景範圍沒有符合的姿勢。' : category === '收藏'
        ? '長按姿勢卡片即可收藏。' : category === '最近' ? '選過的姿勢會顯示在這裡。'
        : '沒有符合的姿勢，請返回上一層切換條件。'}</Text>
      {(onClearRange || onBrowse) && <Pressable accessibilityRole="button" accessibilityLabel={onClearRange ? '顯示所有取景範圍' : '選擇姿勢'} onPress={onClearRange ?? onBrowse}
        style={({pressed}) => [styles.browse, pressed && styles.pressed]}>
        <Text style={styles.jumpText}>{onClearRange ? '顯示所有取景範圍' : '選擇姿勢'}</Text>
        <ArrowRight size={16} color={colors.primary} />
      </Pressable>}
    </View>}
    <FlatList horizontal ref={list} onLayout={event => setViewport(event.nativeEvent.layout.width)} data={items} keyExtractor={pose => pose.id}
      getItemLayout={(_, index) => ({length: width, offset: inset + index * (width + gap), index})}
      onScrollBeginDrag={() => {positionedWidth.current = width;}}
      onContentSizeChange={() => {
        if (positionedWidth.current === width || !items.length) return;
        const rotated = positionedWidth.current !== null;
        positionedWidth.current = width;
        if (selectedIndex > 0 || (rotated && selectedIndex === 0)) center(selectedIndex);
      }}
      indicatorStyle="white" showsHorizontalScrollIndicator={contentWidth > viewport} contentContainerStyle={styles.cards}
      initialNumToRender={6} maxToRenderPerBatch={6} windowSize={3} removeClippedSubviews={false}
      renderItem={({item}) => <PoseCatalogCard name={item.name} variant={item.id} compact={compact} artworkHeight={artworkHeight}
        selected={selected === item.id} favorite={starred.has(item.id)}
        onSelect={() => select(item.id)}
        onToggleFavorite={() => {
          const index = favorites.indexOf(item.id);
          setRemoved(category === '收藏' && index >= 0 ? {item, index} : undefined);
          toggleFavoritePose(item.id);
        }} />}
    />
  </>;
}

const styles = StyleSheet.create({
  meta: {minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: inset, gap: 8},
  removedName: {fontWeight: '600', color: colors.text},
  count: {flex: 1, fontSize: 12, color: colors.textSecondary},
  step: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  dim: {opacity: .36},
  position: {color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'], fontSize: 14,
    textAlign: 'center', minWidth: 54, flexShrink: 1},
  jump: {marginLeft: 'auto', flexShrink: 1, minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', maxWidth: '48%'},
  jumpText: {fontSize: 13, color: colors.primary, fontWeight: '700'},
  pressed: {opacity: .65},
  cards: {gap, paddingHorizontal: inset, paddingTop: 2, paddingBottom: 8},
  emptyBox: {marginHorizontal: inset, padding: 12, gap: 8, alignItems: 'center', borderRadius: 16,
    backgroundColor: colors.card},
  browse: {minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.primaryMuted,
    flexDirection: 'row', gap: 6, alignItems: 'center'},
  empty: {color: colors.textSecondary, fontSize: 13, textAlign: 'center'},
});
