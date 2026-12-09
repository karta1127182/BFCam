import type {ImageSourcePropType} from 'react-native';

// Keep the existing variants so saved selections and recommendations continue to resolve.
const artwork: Readonly<Partial<Record<string, ImageSourcePropType>>> = {
  'arms-crossed': require('../assets/poses/redrawn/arms-crossed.png'),
  'bust': require('../assets/poses/redrawn/bust.png'),
  'cat': require('../assets/poses/redrawn/cat.png'),
  'couple-facing': require('../assets/poses/redrawn/couple-facing.png'),
  'couple-holding-hands': require('../assets/poses/redrawn/couple-holding-hands.png'),
  'couple-side-by-side': require('../assets/poses/redrawn/couple-side-by-side.png'),
  'couple-sit-stand': require('../assets/poses/redrawn/couple-sit-stand.png'),
  'couple-staggered': require('../assets/poses/redrawn/couple-staggered.png'),
  'dog': require('../assets/poses/redrawn/dog.png'),
  'family-three': require('../assets/poses/redrawn/family-three.png'),
  'female-cross-leg': require('../assets/poses/redrawn/female-cross-leg.png'),
  'female-dress': require('../assets/poses/redrawn/female-dress.png'),
  'female-handbag': require('../assets/poses/redrawn/female-handbag.png'),
  'female-prone': require('../assets/poses/redrawn/female-prone.png'),
  'female-seated': require('../assets/poses/redrawn/female-seated.png'),
  'female-street-side': require('../assets/poses/redrawn/female-street-side.png'),
  'female-umbrella': require('../assets/poses/redrawn/female-umbrella.png'),
  'full-body': require('../assets/poses/redrawn/full-body.png'),
  'group-three': require('../assets/poses/redrawn/group-three.png'),
  'half-body': require('../assets/poses/redrawn/half-body.png'),
  'hand-on-hip': require('../assets/poses/redrawn/hand-on-hip.png'),
  'headshot': require('../assets/poses/redrawn/headshot.png'),
  'kneeling': require('../assets/poses/redrawn/kneeling.png'),
  'looking-back': require('../assets/poses/redrawn/looking-back.png'),
  'male-backpack': require('../assets/poses/redrawn/male-backpack.png'),
  'male-lean': require('../assets/poses/redrawn/male-lean.png'),
  'male-long-coat': require('../assets/poses/redrawn/male-long-coat.png'),
  'male-pocket': require('../assets/poses/redrawn/male-pocket.png'),
  'male-seated': require('../assets/poses/redrawn/male-seated.png'),
  'male-suit': require('../assets/poses/redrawn/male-suit.png'),
  'person-with-cat': require('../assets/poses/redrawn/person-with-cat.png'),
  'person-with-dog': require('../assets/poses/redrawn/person-with-dog.png'),
  'selfie': require('../assets/poses/redrawn/selfie.png'),
  'side': require('../assets/poses/redrawn/side.png'),
  'sitting': require('../assets/poses/redrawn/sitting.png'),
  'street-coat': require('../assets/poses/redrawn/street-coat.png'),
  'walking': require('../assets/poses/redrawn/walking.png'),
  'waving': require('../assets/poses/redrawn/waving.png'),
};

export function redrawnPoseArtwork(variant: string): ImageSourcePropType | undefined {
  return artwork[variant];
}
