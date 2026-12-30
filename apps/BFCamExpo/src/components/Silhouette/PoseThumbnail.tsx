import React, {memo} from 'react';
import type {SilhouetteDefinition} from '../../types/composition';
import {colors} from '../../theme';
import {PoseDrawing} from './Silhouette';

type Props = {variant: SilhouetteDefinition['variant']; selected?: boolean};

// Only thumbnails use the light palette. Leave the live viewfinder outline alone.
export const PoseThumbnail = memo(function PoseThumbnailView({variant, selected}: Props) {
  return <PoseDrawing variant={variant} thumbnailTint={selected ? colors.primarySoft : colors.text} />;
});
