import {PoseZoom} from './PoseZoom';
import React from 'react';
import {StyleSheet} from 'react-native';
import {Check, Star} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';
import {PoseThumbnail} from '../Silhouette/PoseThumbnail';

export const poseCardWidth = (compact: boolean) => compact ? 196 : 124;

type Props = {
  name: string;
  variant: React.ComponentProps<typeof PoseThumbnail>['variant'];
  compact?: boolean;
  artworkHeight?: number;
  selected: boolean;
  favorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
};

export function PoseCatalogCard({name, variant, compact, artworkHeight = compact ? 78 : 110, selected, favorite, onSelect, onToggleFavorite}: Props) {
  return (
    <View style={[styles.card, compact && styles.compact, selected && styles.selected]}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{selected}}
        accessibilityHint={favorite ? '長按取消收藏' : '長按加入收藏'}
        onPress={onSelect} onLongPress={onToggleFavorite} style={({pressed}) => [styles.select, compact && styles.sideBySide, pressed && styles.pressed]}>
        <View style={[styles.artwork, compact && styles.sideArt, {height: artworkHeight}]} pointerEvents="none">
          <PoseThumbnail variant={variant} selected={selected} />
          <PoseZoom id={variant} badge />
        </View>
        <View style={[styles.caption, compact && styles.sideCaption]}>
          <Text style={[styles.name, compact && styles.sideName, selected && styles.selectedName]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={.88}>{name}</Text>
          {selected && <View style={compact && styles.sideCheck}><Check size={15} color={colors.background} strokeWidth={2.6} /></View>}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={favorite ? '取消收藏' : '加入收藏'}
        accessibilityHint={name} accessibilityState={{selected: favorite}} onPress={onToggleFavorite} hitSlop={5} style={({pressed}) => [styles.favorite, compact && styles.sideStar, favorite && styles.saved, pressed && styles.pressed]}>
        <Star size={17} color={favorite ? colors.background : colors.textSecondary}
          fill={favorite ? colors.background : 'transparent'} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {width: poseCardWidth(false), backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16},
  compact: {width: poseCardWidth(true)},
  selected: {backgroundColor: colors.primary, borderColor: colors.primary},
  select: {padding: 5},
  pressed: {opacity: 0.75},
  artwork: {borderRadius: 11, paddingTop: 12, paddingHorizontal: 13, paddingBottom: 4,
    backgroundColor: '#10141C', overflow: 'hidden'},
  caption: {minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 5},
  sideBySide: {flexDirection: 'row', gap: 4},
  sideArt: {width: 80, paddingTop: 3, paddingHorizontal: 3, paddingBottom: 3},
  sideCaption: {flex: 1, paddingTop: 33, paddingHorizontal: 3},
  sideName: {fontSize: 12, lineHeight: 15},
  sideCheck: {position: 'absolute', left: 4, top: 8},
  sideStar: {right: 4, top: 3},
  selectedName: {color: colors.background, fontWeight: '800'},
  name: {flex: 1, fontSize: 13, lineHeight: 17, color: colors.text, fontWeight: '600'},
  saved: {backgroundColor: colors.primary},
  favorite: {position: 'absolute', top: 8, right: 8, width: 34, height: 34, alignItems: 'center',
    justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(19,22,25,0.88)'},
});
