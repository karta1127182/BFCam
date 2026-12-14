import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {EditorToolRail} from '../src/components/Filters/EditorToolRail';

test('shares spare width equally and preserves touch targets when the rail has to scroll', () => {
  let renderer: ReactTestRenderer | undefined;
  try {
    act(() => {
      renderer = create(<EditorToolRail><Text>One</Text><Text>Two</Text><Text>Three</Text></EditorToolRail>);
    });
    const rail = renderer!.root.findByType(ScrollView);
    const widths = () => rail.findAllByType(View)
      .map(item => StyleSheet.flatten(item.props.style)?.width)
      .filter((width): width is number => typeof width === 'number');

    act(() => rail.props.onLayout({nativeEvent: {layout: {width: 300}}}));
    expect(widths()).toEqual([92, 92, 92]);
    expect(rail.props.scrollEnabled).toBe(false);

    act(() => rail.props.onLayout({nativeEvent: {layout: {width: 120}}}));
    expect(widths()).toEqual([44, 44, 44]);
    expect(rail.props.scrollEnabled).toBe(true);
  } finally {
    act(() => renderer?.unmount());
  }
});
