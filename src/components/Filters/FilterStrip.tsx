import React from 'react';
import {Canvas, ColorMatrix, Image, type SkImage} from '@shopify/react-native-skia';
import {FlatList, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {editMatrix, filterMatrix, filters, type PhotoAdjustments} from '../../filters';
import {colors, radii} from '../../theme';

const swatchWidth = 72;
const swatchHeight = 48;
const sampleColors = [[194, 86, 63], [233, 176, 126], [86, 137, 91], [76, 137, 187], [230, 230, 226], [46, 49, 55]];

type Props = {
  category: string;
  disabled?: boolean;
  image?: SkImage | null;
  selectedIndex: number;
  strength: number;
  adjustments?: PhotoAdjustments;
  onSelect: (index: number) => void;
};

export function FilterStrip({category, disabled, image, selectedIndex, strength, adjustments, onSelect}: Props) {
  const options = filters.filter(filter => category === '全部' || filter.category === category || filter === filters[0]);
  return <FlatList
    key={category}
    horizontal
    style={styles.list}
    initialNumToRender={6}
    windowSize={5}
    data={options}
    keyExtractor={filter => filter.name}
    contentContainerStyle={styles.strip}
    renderItem={({item}) => {
      const index = filters.indexOf(item);
      const selected = index === selectedIndex;
      const previewStrength = selected ? strength : strength || 1;
      const matrix = adjustments ? editMatrix(index, previewStrength, adjustments) : filterMatrix(index, previewStrength);
      return <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityState={{selected, disabled}}
        disabled={disabled}
        onPress={() => onSelect(index)}
        style={[styles.card, selected && styles.selected]}>
        <View style={styles.swatch}>
          {image ? <Canvas style={StyleSheet.absoluteFill}>
            <Image image={image} x={0} y={0} width={swatchWidth} height={swatchHeight} fit="cover">
              <ColorMatrix matrix={matrix} />
            </Image>
          </Canvas> : sampleColors.map(([red, green, blue], colorIndex) => {
            const channels = [0, 5, 10].map(row => Math.round(Math.max(0, Math.min(255,
              matrix[row] * red + matrix[row + 1] * green + matrix[row + 2] * blue + matrix[row + 4] * 255))));
            return <View key={colorIndex} style={[styles.color, {backgroundColor: `rgb(${channels.join(',')})`}]} />;
          })}
        </View>
        <Text numberOfLines={1} style={[styles.label, selected && styles.selectedLabel]}>{item.name}</Text>
      </Pressable>;
    }}
  />;
}

const styles = StyleSheet.create({
  list: {flexGrow: 0},
  strip: {gap: 8, paddingHorizontal: 12, paddingVertical: 4},
  card: {width: 84, alignItems: 'center', gap: 4, paddingVertical: 5, borderRadius: radii.small, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  swatch: {width: swatchWidth, height: swatchHeight, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: 6},
  color: {width: '33.333%', height: '50%'},
  label: {width: '100%', paddingHorizontal: 3, textAlign: 'center', color: colors.text, fontSize: 11},
  selectedLabel: {color: colors.primarySoft, fontWeight: '800'},
});
