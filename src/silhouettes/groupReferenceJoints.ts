import {coupleHalf} from './coupleHalf';

const groupPoses = new Set([
  'ref-couple-guide-01',
  'ref-couple-guide-02',
  'ref-couple-guide-03',
  'ref-couple-guide-04',
  'ref-couple-guide-05',
  'ref-couple-guide-06',
  'ref-couple-guide-07',
  'ref-couple-guide-08',
  'ref-couple-guide-09',
  'ref-couple-guide-10',
  'ref-couple-guide-11',
  'ref-couple-guide-12',
  'ref-couple-guide-13',
  'ref-couple-guide-14',
  'ref-couple-guide-15',
  'ref-couple-guide-16',
  'ref-final-06',
  'ref-final-07',
  'ref-final-08',
  'ref-final-09',
  'ref-final-13',
  'ref-final-21',
  'ref-final-22',
  'ref-final-23',
  'ref-final-24',
  'ref-final-29',
  'ref-final-30',
  'ref-final-31',
  'ref-final-36',
  'ref-final-37',
  'ref-final-40',
  'ref-four-02',
  'ref-mixed-12',
  'ref-mixed-13',
  'ref-retry-02',
  'ref-retry-08',
]);

export function isGroupReferencePose(pose: string) {
  return !!coupleHalf(pose) || groupPoses.has(pose) || /^(couple|group|family)-/.test(pose);
}
