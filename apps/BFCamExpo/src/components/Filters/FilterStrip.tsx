import {toggleFilterFavorite, useFilterLibrary} from '../../store/filterLibrary';
import {FilmLayer} from '../../filters/filmRender';
import React, {memo, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Canvas, ColorMatrix, Image, type SkImage} from '@shopify/react-native-skia';
import {FlatList, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {selectPhotoFilter, editMatrix, filterMatrix, filters, type PhotoAdjustments} from '../../filters';
import {colors, radii} from '../../theme';

const swatchWidth = 72;
const swatchHeight = 48;
const editorCardWidth = 84;
const editorGap = 8;
const editorInset = 12;
const editorStride = editorCardWidth + editorGap;
const cameraItemWidth = 80;
const cameraThumbnailSize = 54;
const sampleColors = [[194, 86, 63], [233, 176, 126], [86, 137, 91], [76, 137, 187], [230, 230, 226], [46, 49, 55]];

type Props = {
  category: string;
  disabled?: boolean;
  image?: SkImage | null;
  selectedIndex: number;
  strength: number;
  adjustments?: PhotoAdjustments;
  suggested?: string[];
  cameraCarousel?: boolean;
  onSelect: (index: number) => void;
};

type SwatchProps = {image?: SkImage | null; index: number; strength: number; width: number; height: number; adjustments?: PhotoAdjustments};

const FilterSwatch = memo(function FilterSwatchPreview({image, index, strength, width, height, adjustments}: SwatchProps) {
  const film = !image ? undefined : selectPhotoFilter(index, strength);
  const baseIndex = film ? 0 : index;
  const matrix = adjustments ? editMatrix(baseIndex, strength, adjustments) : filterMatrix(baseIndex, strength);
  return <>{image ? <Canvas style={StyleSheet.absoluteFill}>
      <FilmLayer film={film} width={width} height={height}>
      <Image image={image} x={0} y={0} width={width}
        height={height} fit="cover">
        <ColorMatrix matrix={matrix} />
      </Image>
      </FilmLayer>
    </Canvas> : sampleColors.map(([red, green, blue], colorIndex) => {
      const channels = [0, 5, 10].map(row => Math.round(Math.max(0, Math.min(255,
        matrix[row] * red + matrix[row + 1] * green + matrix[row + 2] * blue + matrix[row + 4] * 255))));
      return <View key={colorIndex} style={[styles.color, {backgroundColor: `rgb(${channels.join(',')})`}]} />;
    })}</>;
});

export function FilterStrip({suggested, category, disabled, image, selectedIndex, strength, adjustments, cameraCarousel = false, onSelect}: Props) {
  const [thumbnailStrength, setThumbnailStrength] = useState(strength);
  useEffect(() => {
    if (!cameraCarousel) return;
    const timer = setTimeout(() => setThumbnailStrength(strength), 120);
    return () => clearTimeout(timer);
  }, [cameraCarousel, strength]);
  const {favorites, recent, strengths} = useFilterLibrary();
  // Keep the recent list in place while browsing it.
  const [recentOrder, setRecentOrder] = useState(recent);
  useEffect(() => {
    if (category !== '最近使用' || !recentOrder.length) setRecentOrder(recent);
  }, [category, recent, recentOrder.length]);
  const options = useMemo(() => {
    const names = category === '收藏' ? favorites : category === '最近使用' ? recentOrder : null;
    if (names) return names.map(name => filters.find(filter => filter.name === name))
      .filter((filter): filter is typeof filters[number] => Boolean(filter));
    return filters.filter(filter => category === '全部' || filter.category === category || filter === filters[0]);
  }, [category, favorites, recentOrder]);
  const list = useRef<FlatList<(typeof filters)[number]>>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const gesture = useRef({active: false, released: false, x: 0, target: undefined as number | undefined});
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sidePadding = 4;
  const selectedPosition = Math.max(0, options.indexOf(filters[selectedIndex]));
  const maxScrollOffset = Math.max(0, options.length * cameraItemWidth + sidePadding * 2 - viewportWidth);
  const selectedOffset = Math.min(selectedPosition * cameraItemWidth, maxScrollOffset);
  const previousCategory = useRef(category);
  const editorOffset = useRef(0);

  // Keep the applied filter visible on entry, rotation and undo. Leave the
  // scroll position alone when the selected thumbnail is already on screen.
  useEffect(() => {
    if (cameraCarousel || viewportWidth <= 0 || !options.length) return;
    if (previousCategory.current !== category) {
      previousCategory.current = category;
      editorOffset.current = 0;
    }
    if (options[selectedPosition] !== filters[selectedIndex]) return;
    const left = editorInset + selectedPosition * editorStride;
    const right = left + editorCardWidth;
    if (left >= editorOffset.current && right <= editorOffset.current + viewportWidth) return;
    const max = Math.max(0, editorInset * 2 + options.length * editorStride - editorGap - viewportWidth);
    const offset = Math.max(0, Math.min(max, left + (editorCardWidth - viewportWidth) / 2));
    editorOffset.current = offset;
    list.current?.scrollToOffset({offset, animated: false});
  }, [cameraCarousel, category, options, selectedIndex, selectedPosition, viewportWidth]);

  const clearSettleTimer = useCallback(() => {
    if (settleTimer.current !== null) clearTimeout(settleTimer.current);
    settleTimer.current = null;
  }, []);

  useEffect(() => {
    if (!cameraCarousel || viewportWidth <= 0 || gesture.current.active) return;
    const animate = previousCategory.current === category;
    previousCategory.current = category;
    list.current?.scrollToOffset({offset: selectedOffset, animated: animate});
  }, [cameraCarousel, category, disabled, selectedOffset, viewportWidth]);

  useEffect(() => () => {
    clearSettleTimer();
    gesture.current.active = false;
  }, [category, clearSettleTimer, disabled]);

  const selectAtOffset = (offset: number) => {
    const reachedEnd = viewportWidth > 0 && maxScrollOffset > 0 && offset >= maxScrollOffset - 1;
    const position = reachedEnd ? options.length - 1
      : Math.max(0, Math.min(options.length - 1, Math.round(offset / cameraItemWidth)));
    const index = filters.indexOf(options[position]);
    if (disabled || index < 0 || index === selectedIndex) return;
    onSelect(index);
  };
  const finishScroll = (offset: number) => {
    clearSettleTimer();
    if (!gesture.current.active || !gesture.current.released) return;
    gesture.current.active = false;
    selectAtOffset(offset);
  };
  const scheduleSelection = () => {
    clearSettleTimer();
    settleTimer.current = setTimeout(() => finishScroll(gesture.current.target ?? gesture.current.x), 120);
  };

  if (!options.length) return <View style={styles.empty}>
    <Text style={styles.emptyText}>{category === '收藏' ? '長按濾鏡縮圖即可收藏' : '使用過的濾鏡會顯示在這裡'}</Text>
  </View>;
  return <FlatList
    key={category}
    ref={list}
    horizontal
    showsHorizontalScrollIndicator={false}
    style={styles.list}
    initialNumToRender={6}
    windowSize={5}
    data={options}
    keyExtractor={filter => filter.name}
    contentContainerStyle={cameraCarousel ? [styles.carousel, {paddingHorizontal: sidePadding}] : styles.strip}
    {...(cameraCarousel ? {
      onLayout: event => {
        const width = event.nativeEvent.layout.width;
        if (width === viewportWidth) return;
        clearSettleTimer();
        gesture.current.active = false;
        setViewportWidth(width);
      },
      decelerationRate: 'fast' as const,
      snapToInterval: cameraItemWidth,
      scrollEnabled: !disabled,
      scrollEventThrottle: 16,
      getItemLayout: (_, index) => ({length: cameraItemWidth, offset: cameraItemWidth * index, index}),
      onContentSizeChange: () => {
        if (viewportWidth > 0 && !gesture.current.active) {
          list.current?.scrollToOffset({offset: selectedOffset, animated: false});
        }
      },
      onScrollBeginDrag: () => {
        clearSettleTimer();
        gesture.current.active = true;
        gesture.current.released = false;
        gesture.current.target = undefined;
      },
      onScroll: event => {
        if (!gesture.current.active) return;
        gesture.current.x = event.nativeEvent.contentOffset.x;
        if (gesture.current.released) scheduleSelection();
      },
      onScrollEndDrag: event => {
        if (!gesture.current.active) return;
        gesture.current.x = event.nativeEvent.contentOffset.x;
        gesture.current.target = event.nativeEvent.targetContentOffset?.x;
        gesture.current.released = true;
        scheduleSelection();
      },
      onMomentumScrollEnd: event => finishScroll(event.nativeEvent.contentOffset.x),
    } : {
      onLayout: event => setViewportWidth(event.nativeEvent.layout.width),
      onScroll: event => {editorOffset.current = event.nativeEvent.contentOffset.x;},
      scrollEventThrottle: 64,
      getItemLayout: (_, index) => ({length: editorCardWidth, offset: editorInset + index * editorStride, index}),
    })}
    renderItem={({item}) => {
      const index = filters.indexOf(item);
      const selected = index === selectedIndex;
      const swatchStrength = cameraCarousel ? thumbnailStrength : strength;
      const previewStrength = selected ? swatchStrength : strengths[item.name] ?? (swatchStrength || 1);
      const favorite = favorites.includes(item.name);
      return <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityHint={favorite ? '長按取消收藏' : '長按加入收藏'}
        onLongPress={() => {
          clearSettleTimer();
          gesture.current.active = false;
          toggleFilterFavorite(item.name);
        }}
        accessibilityState={{selected, disabled}}
        disabled={disabled}
        onPress={() => {
          clearSettleTimer();
          gesture.current.active = false;
          onSelect(index);
        }}
        style={cameraCarousel ? styles.cameraCard : [styles.card, selected && styles.selected]}>
        <View style={cameraCarousel && [styles.cameraFrame, selected && styles.cameraFrameSelected]}>
          <View style={[styles.swatch, cameraCarousel && styles.cameraSwatch]}>
            <FilterSwatch image={image} index={index} strength={previewStrength} adjustments={adjustments} width={cameraCarousel ? cameraThumbnailSize : swatchWidth}
              height={cameraCarousel ? cameraThumbnailSize : swatchHeight} />
            {favorite && <Text pointerEvents="none" style={styles.star}>★</Text>}
          </View>
        </View>
        <Text numberOfLines={1} style={[styles.label, selected && styles.selectedLabel]} adjustsFontSizeToFit>{suggested?.includes(item.name) && '★ '}<Text>{item.name}</Text></Text>
      </Pressable>;
    }}
  />;
}

const styles = StyleSheet.create({
  star: {position: 'absolute', top: 2, right: 2, width: 18, lineHeight: 18, textAlign: 'center',
    borderRadius: 9, overflow: 'hidden', fontSize: 13, color: colors.primarySoft, backgroundColor: '#111419E6'},
  empty: {minHeight: 78, justifyContent: 'center', alignItems: 'center'},
  emptyText: {fontSize: 13, color: colors.textSecondary},
  list: {flexGrow: 0},
  strip: {flexGrow: 1, justifyContent: 'space-evenly', gap: editorGap, paddingHorizontal: editorInset, paddingVertical: 4},
  carousel: {paddingVertical: 4},
  cameraCard: {width: cameraItemWidth, alignItems: 'center', gap: 3, paddingVertical: 2},
  cameraFrame: {borderRadius: radii.medium, padding: 3, borderWidth: 2, borderColor: colors.borderStrong},
  cameraFrameSelected: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  cameraSwatch: {width: cameraThumbnailSize, height: cameraThumbnailSize, borderRadius: radii.small},
  card: {width: editorCardWidth, alignItems: 'center', gap: 4, paddingVertical: 5, borderRadius: radii.small, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  swatch: {width: swatchWidth, height: swatchHeight, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: 6},
  color: {width: '33.333%', height: '50%'},
  label: {width: '100%', paddingHorizontal: 3, textAlign: 'center', color: colors.text, fontSize: 11},
  selectedLabel: {color: colors.primarySoft, fontWeight: '800'},
});
