import type {Ref} from 'react';
import type {CameraRef, CameraViewProps} from 'react-native-vision-camera';

export type FilteredCameraRef = Pick<CameraRef, 'controller' | 'focusTo'>;

export type IOSFilteredCameraProps = Omit<CameraViewProps, 'ref'> & {
  ref?: Ref<FilteredCameraRef>;
  colorMatrix?: number[];
};

export function IOSFilteredCamera(_props: IOSFilteredCameraProps) {
  return null;
}
