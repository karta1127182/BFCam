export const clampEditorZoom = (zoom: number, maxZoom = 5) => Math.max(1, Math.min(maxZoom, Number.isFinite(zoom) ? zoom : 1));

export function zoomFromPinch(startZoom: number, startDistance: number, currentDistance: number, maxZoom = 5) {
  if (!Number.isFinite(startDistance) || startDistance <= 0 || !Number.isFinite(currentDistance)) return clampEditorZoom(startZoom, maxZoom);
  return clampEditorZoom(startZoom * currentDistance / startDistance, maxZoom);
}

export function clampEditorPan(x: number, y: number, zoom: number, width: number, height: number, maxZoom = 5) {
  const safeZoom = clampEditorZoom(zoom, maxZoom);
  const maxX = Math.max(0, Number.isFinite(width) ? width : 0) * (safeZoom - 1) / 2;
  const maxY = Math.max(0, Number.isFinite(height) ? height : 0) * (safeZoom - 1) / 2;
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  return {x: Math.max(-maxX, Math.min(maxX, safeX)), y: Math.max(-maxY, Math.min(maxY, safeY))};
}

export function appendEditorHistory<T>(history: T[], entry: T, limit = 30) {
  const safeLimit = Math.max(1, Math.floor(Number.isFinite(limit) ? limit : 30));
  return [...history, entry].slice(-safeLimit);
}

export function centerEditorPoint(
  offset: {x: number; y: number},
  viewport: {width: number; height: number},
  zoom: number,
  rotation: number,
  mirrored: boolean,
  coverScale = 1,
  targetY = 0,
) {
  const angle = rotation * Math.PI / 180;
  const x = offset.x;
  const y = offset.y;
  const scale = zoom * coverScale;
  return clampEditorPan(
    -(x * Math.cos(angle) - y * Math.sin(angle)) * scale * (mirrored ? -1 : 1),
    targetY - (x * Math.sin(angle) + y * Math.cos(angle)) * scale,
    zoom, viewport.width, viewport.height, Math.max(5, zoom),
  );
}
