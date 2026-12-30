import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PanResponder, StyleSheet, View, type GestureResponderEvent} from 'react-native';
import {LiveOutline} from '../Silhouette/Silhouette';
import type {RemoteOutline} from './RemoteCameraViewer';

type Placement = {x: number; y: number; scale: number};
type Props = {
  outline: RemoteOutline;
  width: number;
  height: number;
  enabled: boolean;
  onPlacement: (placement: Placement) => void;
};

function touchGeometry({nativeEvent: {touches}}: GestureResponderEvent) {
  const [first, second] = touches;
  if (!first) return null;
  if (!second) return {x: first.pageX, y: first.pageY, distance: 0};
  return {
    x: (first.pageX + second.pageX) / 2,
    y: (first.pageY + second.pageY) / 2,
    distance: Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY),
  };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function RemoteOutlineGesture(props: Props) {
  const [draft, setDraft] = useState<Placement>();
  const incoming = useRef(props);
  incoming.current = props;
  const current = useRef<Placement | undefined>(undefined);
  const anchor = useRef<{point: NonNullable<ReturnType<typeof touchGeometry>>; placement: Placement} | undefined>(undefined);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => incoming.current.enabled,
    onPanResponderGrant: event => {
      clearTimeout(settleTimer.current);
      const point = touchGeometry(event);
      const {outline} = incoming.current;
      const placement = current.current ?? {x: outline.x, y: outline.y, scale: outline.scale};
      current.current = placement;
      if (point) anchor.current = {point, placement};
      setDraft(placement);
    },
    onPanResponderMove: event => {
      const point = touchGeometry(event);
      const base = anchor.current;
      const {width, height} = incoming.current;
      if (!point || !base || !width || !height) return;
      if (Boolean(point.distance) !== Boolean(base.point.distance)) {
        anchor.current = {point, placement: current.current ?? base.placement};
        return;
      }
      const placement = {
        x: clamp(base.placement.x + (point.x - base.point.x) / width, 0, 1),
        y: clamp(base.placement.y + (point.y - base.point.y) / height, 0, 1),
        scale: clamp(base.placement.scale * (base.point.distance > 0 ? point.distance / base.point.distance : 1), 0.5, 2),
      };
      current.current = placement;
      setDraft(placement);
    },
    onPanResponderRelease: () => {
      anchor.current = undefined;
      if (current.current) incoming.current.onPlacement(current.current);
      settleTimer.current = setTimeout(() => {
        current.current = undefined;
        setDraft(undefined);
      }, 800);
    },
    onPanResponderTerminate: () => {
      anchor.current = undefined;
      current.current = undefined;
      setDraft(undefined);
    },
  }), []);

  const {outline, width, height, enabled} = props;
  const placement = draft ?? outline;
  const relativeScale = placement.scale / outline.scale;
  const artWidth = outline.width * width * relativeScale;
  const artHeight = outline.height * height * relativeScale;
  return <View {...(enabled ? responder.panHandlers : {})} pointerEvents={enabled ? 'auto' : 'none'} style={[styles.outline, {
    left: placement.x * width - artWidth / 2,
    top: placement.y * height - artHeight / 2,
    width: artWidth,
    height: artHeight,
    opacity: outline.opacity,
    transform: [{rotate: outline.rotation + 'deg'}, {scaleX: outline.mirrored ? -1 : 1}],
  }]}><LiveOutline variant={outline.variant} width={artWidth} height={artHeight} /></View>;
}

const styles = StyleSheet.create({
  outline: {position: 'absolute'},
});
