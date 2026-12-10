import type {CompositionTemplate, Guide} from '../types/composition';

function mirrorGuide(guide: Guide): Guide {
  switch (guide.type) {
    case 'line': return {...guide, startX: 1 - guide.startX, endX: 1 - guide.endX};
    case 'rect': return {...guide, x: 1 - guide.x - guide.width};
    case 'path': return {...guide, startX: 1 - guide.startX, curves: guide.curves.map(curve => ({
      ...curve, control1X: 1 - curve.control1X, control2X: 1 - curve.control2X, endX: 1 - curve.endX,
    }))};
  }
}

export function orientComposition(template: CompositionTemplate, mirrored = false): CompositionTemplate {
  if (!mirrored) return template;
  const {silhouette} = template;
  return {
    ...template,
    guides: template.guides.map(mirrorGuide),
    description: template.id === 'negative-space' ? '半身人物靠右，左側保留環境與視線空間。'
      : template.id === 'gaze-space' ? '人物放在右側並朝左看，在視線或前進方向保留空間。' : template.id === 'wide-scene-person'
        ? '人物縮小放在左下方，保留山海、街景或建築的完整尺度。' : template.description,
    silhouette: {...silhouette, x: 1 - silhouette.x,
      ...(silhouette.rotation === undefined ? {} : {rotation: -silhouette.rotation})},
  };
}
