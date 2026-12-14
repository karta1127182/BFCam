import React, {Children, useState, type ReactNode} from 'react';
import {ScrollView, StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';

const minimumWidth = 44;
const gap = 4;
const inset = 8;

export function EditorToolRail({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) {
  const [viewportWidth, setViewportWidth] = useState(0);
  const items = Children.toArray(children);
  const spacing = inset * 2 + gap * Math.max(0, items.length - 1);
  const itemWidth = Math.max(minimumWidth, (viewportWidth - spacing) / Math.max(1, items.length));

  return (
    <ScrollView
      horizontal
      style={[styles.rail, style]}
      contentContainerStyle={styles.content}
      onLayout={event => setViewportWidth(event.nativeEvent.layout.width)}
      scrollEnabled={spacing + items.length * minimumWidth > viewportWidth}>
      {items.map((item, index) => (
        <View key={React.isValidElement(item) ? item.key : index} style={{width: itemWidth}}>
          {item}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: {flexGrow: 0, flexShrink: 0},
  content: {gap, paddingHorizontal: inset, paddingVertical: 4},
});
