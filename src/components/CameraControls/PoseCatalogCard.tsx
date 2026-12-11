import React from 'react';
import {StyleSheet} from 'react-native';
import {Check, Star} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';
import {PoseDrawing} from '../Silhouette/Silhouette';

type Props = {
  name: string;
  variant: React.ComponentProps<typeof PoseDrawing>['variant'];
  compact?: boolean;
  selected: boolean;
  favorite: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
};

export function PoseCatalogCard({name, variant, compact, selected, favorite, onSelect, onToggleFavorite}: Props) {
  return (
    <View style={[styles.card, compact && styles.compact, selected && styles.selected]}>
      <Pressable accessibilityRole="button" accessibilityLabel={name} accessibilityState={{selected}}
        onPress={onSelect} onLongPress={onToggleFavorite} style={({pressed}) => [styles.select, pressed && styles.pressed]}>
        <View style={styles.artwork} pointerEvents="none">
          <PoseDrawing variant={variant} />
        </View>
        <View style={styles.caption}>
          <Text style={styles.name} numberOfLines={2}>{name}</Text>
          {selected && <Check size={14} color={colors.primarySoft} strokeWidth={2.6} />}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={favorite ? '取消收藏' : '加入收藏'}
        accessibilityState={{selected: favorite}} onPress={onToggleFavorite} hitSlop={4} style={styles.favorite}>
        <Star size={17} color={favorite ? colors.primarySoft : colors.textSecondary}
          fill={favorite ? colors.primarySoft : 'transparent'} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {width: 124, backgroundColor: '#20262B', borderWidth: 1, borderColor: '#353D44', borderRadius: 16},
  compact: {width: 112},
  selected: {backgroundColor: '#332D24', borderColor: '#C4A36B'},
  select: {padding: 5},
  pressed: {opacity: 0.75},
  artwork: {height: 110, borderRadius: 11, paddingTop: 12, paddingHorizontal: 13, paddingBottom: 4,
    backgroundColor: '#303840', overflow: 'hidden'},
  caption: {minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 5},
  name: {flex: 1, fontSize: 12, lineHeight: 16, color: colors.text, fontWeight: '600'},
  favorite: {position: 'absolute', top: 8, right: 8, width: 36, height: 36, alignItems: 'center',
    justifyContent: 'center', borderRadius: 18, backgroundColor: 'rgba(19,22,25,0.88)'},
});
