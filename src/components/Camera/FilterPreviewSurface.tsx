import type {ViewProps} from 'react-native';
import {View} from '../../i18n/components';

export type FilterPreviewSurfaceProps = ViewProps & {colorMatrix?: number[]};

export function FilterPreviewSurface({colorMatrix: _colorMatrix, ...props}: FilterPreviewSurfaceProps) {
  return <View {...props} />;
}
