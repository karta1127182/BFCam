import {useEffect, useState} from 'react';
import {identity, initialGeometry, selectPhotoFilter} from '../filters';
import {saveEditedPhoto} from '../filters/saveFilteredPhoto';

export type RemotePhotoStatus = 'saving' | 'saved' | 'failed' | 'library';
type Receipt = {photoId: string; addedToAlbum: boolean};

export function useRemotePhotoStatus() {
  const [status, setStatus] = useState<RemotePhotoStatus>();
  useEffect(() => {
    if (!status || status === 'saving') return;
    const timer = setTimeout(() => setStatus(undefined), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  return [status, setStatus] as const;
}

// Only a failed render or write can be retried. Once Photos owns the asset,
// neither album grouping nor trial accounting may trigger another write.
export async function saveRemotePhoto(
  source: string,
  filter: {index: number; strength: number},
  publish: (path: string) => Promise<Receipt>,
  recordExport: (photoId: string) => Promise<void>,
  removeOutput: (path: string) => void,
  preview?: (path: string) => Promise<void>,
) {
  const film = selectPhotoFilter(filter.index, filter.strength);
  const retouch = {faces: [], healSpots: [], brushStrokes: [], warpStrokes: [], feather: 1};
  const output = film ? await saveEditedPhoto(source, identity, initialGeometry, retouch,
    {film, quality: 100, maxDimension: null}) : source;
  try {
    const {photoId, addedToAlbum} = await publish(output);
    const recorded = await recordExport(photoId).then(() => true, () => false);
    // A thumbnail failure must never cause the saved photo to be written again.
    if (preview) {
      try { await preview(output); } catch { /* album write already succeeded */ }
    }
    return {addedToAlbum, recorded};
  } finally {
    if (output !== source) removeOutput(output);
  }
}
