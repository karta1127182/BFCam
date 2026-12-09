export type VerticalStretch = {start: number; end: number; amount: number};
export type StretchEdges = [number, number, number, number];

export const defaultVerticalStretch: VerticalStretch = {start: .53, end: .9, amount: 0};
export const minimumStretchRange = .08;

export function stretchEdges(value?: VerticalStretch, pixelHeight?: number): StretchEdges {
  const candidate = value ?? defaultVerticalStretch;
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  const start = clamp(Number.isFinite(candidate.start) ? candidate.start : defaultVerticalStretch.start, 0, 1 - minimumStretchRange);
  const end = clamp(Number.isFinite(candidate.end) ? candidate.end : defaultVerticalStretch.end, start + minimumStretchRange, 1);
  const amount = clamp(Number.isFinite(candidate.amount) ? candidate.amount : 0, 0, 1);
  const length = end - start;
  const remaining = 1 - length;
  if (!amount || remaining < 1e-6) return [start, end, start, end];

  // Take the extra space from the outer margins while retaining their scale.
  const extra = Math.min(length * .16, remaining * .25, .06) * amount;
  const trimTop = extra * (start / remaining);
  const trimBottom = extra - trimTop;
  if (pixelHeight && Number.isFinite(pixelHeight)) {
    // Whole source rows keep linear sampling from softening the outer regions.
    const topRows = Math.floor(trimTop * pixelHeight);
    const bottomRows = Math.floor(trimBottom * pixelHeight);
    return [start, end, start - topRows / pixelHeight, end + bottomRows / pixelHeight];
  }
  return [start, end, start - trimTop, end + trimBottom];
}

export function previewStretchEdges(value: VerticalStretch, outputHeight: number | undefined, previewPixelHeight: number): StretchEdges {
  const edges = stretchEdges(value, outputHeight);
  if (!Number.isFinite(previewPixelHeight) || previewPixelHeight <= 0) return edges;

  // Move the rasterized preview by whole screen rows to preserve detail outside the guides.
  const [start, end, outputStart, outputEnd] = edges;
  const topRows = Math.min(Math.round((start - outputStart) * previewPixelHeight), Math.floor(start * previewPixelHeight));
  const bottomRows = Math.min(Math.round((outputEnd - end) * previewPixelHeight), Math.floor((1 - end) * previewPixelHeight));
  return [start, end, start - topRows / previewPixelHeight, end + bottomRows / previewPixelHeight];
}

export function hasVerticalStretch(edges: StretchEdges) {
  return edges[3] - edges[2] > edges[1] - edges[0] + 1e-6;
}

export function sourceStretchY(y: number, [start, end, outputStart, outputEnd]: StretchEdges): number {
  if (y < 0 || y > 1 || (start === outputStart && end === outputEnd)) return y;
  if (y <= outputStart) return y + (start - outputStart);
  if (y >= outputEnd) return y + (end - outputEnd);

  const t = (y - outputStart) / (outputEnd - outputStart);
  const blend = t * t * (3 - 2 * t);
  return y + (start - outputStart) - ((outputEnd - outputStart) - (end - start)) * blend;
}
