import type {GroupPoseArtwork} from '../utils/referencePoseMatch';

export function isGroupReferencePose(pose: string) {
  return Boolean(groupReferenceJoints[pose] || /^(couple|group|family)-/.test(pose));
}

// Two people annotated separately in the same coordinate space as each guide.
export const groupReferenceJoints: Readonly<Partial<Record<string, GroupPoseArtwork>>> = {
  'ref-mixed-12': {width: 232, height: 339, people: [
    [
      ['nose', 83, 43], ['leftShoulder', 99, 79], ['rightShoulder', 33, 80],
      ['leftElbow', 108, 130], ['rightElbow', 28, 131],
      ['leftWrist', 110, 173], ['rightWrist', 39, 158],
      ['leftHip', 88, 168], ['rightHip', 47, 169],
      ['leftKnee', 83, 226], ['rightKnee', 51, 231],
      ['leftAnkle', 84, 270], ['rightAnkle', 61, 298],
    ],
    [
      ['nose', 153, 57], ['leftShoulder', 178, 90], ['rightShoulder', 128, 87],
      ['leftElbow', 184, 144], ['rightElbow', 123, 137],
      ['leftWrist', 190, 190], ['rightWrist', 117, 176],
      ['leftHip', 172, 157], ['rightHip', 141, 156],
      ['leftKnee', 163, 223], ['rightKnee', 129, 224],
      ['leftAnkle', 159, 289],
    ],
  ]},
  'ref-couple-guide-05': {width: 271, height: 323, people: [
    [
      ['nose', 91, 53], ['leftShoulder', 121, 104], ['rightShoulder', 40, 110],
      ['leftElbow', 131, 176], ['rightElbow', 37, 180],
      ['leftWrist', 107, 216], ['rightWrist', 69, 232],
      ['leftHip', 108, 244], ['rightHip', 49, 246],
    ],
    [
      ['nose', 152, 89], ['leftShoulder', 210, 128], ['rightShoulder', 139, 130],
      ['leftElbow', 246, 165], ['leftWrist', 209, 201],
      ['leftHip', 204, 226], ['rightHip', 142, 219],
    ],
  ]},
  'ref-couple-guide-09': {width: 237, height: 325, people: [
    [
      ['nose', 102, 57], ['leftShoulder', 129, 108], ['rightShoulder', 40, 112],
      ['rightElbow', 30, 182], ['rightWrist', 41, 220],
      ['leftHip', 111, 220], ['rightHip', 62, 219],
    ],
    [
      ['nose', 148, 79], ['leftShoulder', 191, 121], ['rightShoulder', 130, 127],
      ['leftElbow', 209, 189], ['rightElbow', 122, 183],
      ['leftWrist', 212, 259], ['rightWrist', 121, 235],
      ['leftHip', 191, 231], ['rightHip', 136, 231],
    ],
  ]},
  'ref-couple-guide-15': {width: 283, height: 322, people: [
    [
      ['nose', 110, 52], ['leftShoulder', 39, 102], ['rightShoulder', 115, 108],
      ['leftElbow', 31, 182], ['rightElbow', 125, 185],
      ['rightWrist', 137, 236], ['leftHip', 54, 229], ['rightHip', 108, 233],
    ],
    [
      ['nose', 190, 82], ['leftShoulder', 241, 137], ['rightShoulder', 178, 133],
      ['leftElbow', 240, 198], ['rightElbow', 162, 184],
      ['rightWrist', 145, 228], ['leftHip', 221, 214], ['rightHip', 176, 214],
    ],
  ]},
  'ref-final-06': {width: 151, height: 303, people: [
    [
      ['nose', 60, 77], ['leftShoulder', 83, 109], ['rightShoulder', 34, 110],
      ['rightElbow', 24, 145], ['rightWrist', 38, 173],
      ['leftHip', 62, 178], ['rightHip', 40, 181],
      ['leftKnee', 57, 243], ['rightKnee', 34, 243],
    ],
    [
      ['nose', 90, 88], ['leftShoulder', 112, 110], ['rightShoulder', 83, 111],
      ['leftElbow', 126, 148], ['leftWrist', 102, 168],
      ['leftHip', 109, 189], ['rightHip', 81, 187], ['leftKnee', 77, 238],
    ],
  ]},
  'ref-final-21': {width: 170, height: 335, people: [
    [
      ['nose', 73, 88], ['leftShoulder', 95, 122], ['rightShoulder', 40, 129],
      ['rightElbow', 26, 170], ['rightWrist', 45, 213],
      ['leftHip', 89, 218], ['rightHip', 54, 219],
    ],
    [
      ['nose', 98, 105], ['leftShoulder', 112, 136], ['rightShoulder', 91, 137],
      ['leftElbow', 122, 180], ['leftWrist', 103, 208],
      ['leftHip', 118, 227], ['rightHip', 96, 228],
    ],
  ]},

  'ref-final-07': {width: 151, height: 303, people: [
    [
      ['nose', 57, 74], ['leftShoulder', 72, 102], ['rightShoulder', 33, 95],
      ['rightElbow', 32, 134], ['leftWrist', 75, 159], ['rightWrist', 44, 164],
      ['leftHip', 67, 174], ['rightHip', 35, 174],
    ],
    [
      ['nose', 84, 95], ['leftShoulder', 95, 121], ['rightShoulder', 67, 121],
      ['leftElbow', 92, 152], ['rightElbow', 65, 141], ['leftWrist', 79, 164],
      ['rightWrist', 54, 112], ['leftHip', 89, 184], ['rightHip', 70, 187],
    ],
  ]},
  'ref-final-08': {width: 161, height: 303, people: [
    [
      ['nose', 109, 109], ['leftShoulder', 136, 142], ['rightShoulder', 100, 142],
      ['leftElbow', 134, 184], ['rightElbow', 94, 176], ['leftWrist', 122, 204],
      ['rightWrist', 92, 204], ['leftHip', 122, 213], ['rightHip', 85, 213],
    ],
    [
      ['nose', 72, 124], ['leftShoulder', 85, 154], ['rightShoulder', 52, 149],
      ['leftElbow', 89, 177], ['rightElbow', 30, 174], ['leftWrist', 79, 209],
      ['leftHip', 80, 206], ['rightHip', 44, 208],
    ],
  ]},
  'ref-final-09': {width: 162, height: 301, people: [
    [
      ['nose', 52, 75], ['leftShoulder', 65, 101], ['rightShoulder', 40, 98],
      ['leftElbow', 72, 160], ['rightElbow', 42, 131], ['leftWrist', 90, 171],
      ['rightWrist', 63, 151], ['leftHip', 60, 185], ['rightHip', 40, 180],
    ],
    [
      ['nose', 90, 90], ['leftShoulder', 108, 116], ['rightShoulder', 76, 116],
      ['leftElbow', 96, 143], ['rightElbow', 70, 146], ['leftWrist', 88, 160],
      ['rightWrist', 63, 105], ['leftHip', 100, 191], ['rightHip', 78, 190],
    ],
  ]},
  'ref-final-13': {width: 166, height: 342, people: [
    [
      ['nose', 77, 91], ['leftShoulder', 94, 121], ['rightShoulder', 53, 123],
      ['leftElbow', 91, 159], ['rightElbow', 60, 159], ['leftWrist', 115, 170],
      ['rightWrist', 98, 189], ['leftHip', 98, 206], ['rightHip', 66, 208],
    ],
    [
      ['nose', 110, 89], ['leftShoulder', 127, 121], ['rightShoulder', 98, 111],
      ['leftElbow', 123, 144], ['rightElbow', 91, 128], ['leftWrist', 119, 161],
      ['rightWrist', 81, 110], ['leftHip', 113, 187], ['rightHip', 94, 187],
    ],
  ]},
  'ref-final-22': {width: 153, height: 335, people: [
    [
      ['nose', 63, 91], ['leftShoulder', 83, 128], ['rightShoulder', 33, 126],
      ['leftElbow', 72, 159], ['rightElbow', 39, 174], ['leftWrist', 93, 187],
      ['rightWrist', 89, 205], ['leftHip', 70, 231], ['rightHip', 33, 228],
    ],
    [
      ['nose', 98, 111], ['leftShoulder', 118, 141], ['rightShoulder', 89, 143],
      ['leftElbow', 117, 167], ['rightElbow', 85, 159], ['leftWrist', 102, 187],
      ['rightWrist', 78, 172], ['leftHip', 118, 224], ['rightHip', 89, 224],
    ],
  ]},
  'ref-final-23': {width: 152, height: 335, people: [
    [
      ['nose', 85, 154], ['leftShoulder', 111, 185], ['rightShoulder', 74, 187],
      ['leftElbow', 118, 218], ['rightElbow', 70, 215], ['leftWrist', 105, 237],
      ['rightWrist', 68, 242], ['leftHip', 107, 242], ['rightHip', 74, 241],
    ],
    [
      ['nose', 50, 168], ['leftShoulder', 67, 204], ['rightShoulder', 30, 200],
      ['leftElbow', 76, 222], ['rightElbow', 24, 226], ['leftWrist', 70, 237],
      ['rightWrist', 37, 244], ['leftHip', 67, 239], ['rightHip', 33, 239],
    ],
  ]},
  'ref-final-24': {width: 155, height: 335, people: [
    [
      ['nose', 59, 102], ['leftShoulder', 80, 128], ['rightShoulder', 50, 130],
      ['leftElbow', 93, 159], ['rightElbow', 57, 172], ['leftWrist', 109, 178],
      ['rightWrist', 107, 196], ['leftHip', 94, 213], ['rightHip', 57, 211],
    ],
    [
      ['nose', 98, 87], ['leftShoulder', 122, 117], ['rightShoulder', 93, 118],
      ['leftElbow', 120, 141], ['rightElbow', 93, 144], ['leftWrist', 118, 167],
      ['rightWrist', 78, 109], ['leftHip', 115, 191], ['rightHip', 94, 187],
    ],
  ]},
  'ref-final-29': {width: 199, height: 327, people: [
    [
      ['nose', 101, 94], ['leftShoulder', 110, 130], ['rightShoulder', 61, 132],
      ['leftElbow', 105, 186], ['rightElbow', 61, 188], ['leftWrist', 139, 210],
      ['rightWrist', 110, 213], ['leftHip', 90, 238], ['rightHip', 51, 237],
    ],
    [
      ['nose', 128, 99], ['leftShoulder', 159, 134], ['rightShoulder', 123, 132],
      ['leftElbow', 145, 181], ['rightElbow', 117, 182], ['leftWrist', 137, 206],
      ['rightWrist', 94, 123], ['leftHip', 145, 228], ['rightHip', 108, 228],
    ],
  ]},
  'ref-final-30': {width: 200, height: 327, people: [
    [
      ['nose', 110, 92], ['leftShoulder', 112, 121], ['rightShoulder', 54, 141],
      ['leftElbow', 107, 177], ['rightElbow', 52, 184], ['leftWrist', 128, 226],
      ['rightWrist', 119, 226], ['leftHip', 101, 248], ['rightHip', 56, 266],
    ],
    [
      ['nose', 135, 107], ['leftShoulder', 163, 148], ['rightShoulder', 103, 146],
      ['leftElbow', 172, 193], ['rightElbow', 92, 188], ['leftWrist', 130, 204],
      ['rightWrist', 128, 213], ['leftHip', 164, 242], ['rightHip', 108, 240],
    ],
  ]},
  'ref-final-31': {width: 206, height: 327, people: [
    [
      ['nose', 92, 94], ['leftShoulder', 107, 123], ['rightShoulder', 52, 143],
      ['leftElbow', 96, 197], ['rightElbow', 36, 190], ['leftWrist', 141, 229],
      ['rightWrist', 121, 222], ['leftHip', 89, 258], ['rightHip', 49, 260],
    ],
    [
      ['nose', 126, 108], ['leftShoulder', 157, 150], ['rightShoulder', 107, 141],
      ['leftElbow', 177, 190], ['rightElbow', 99, 182], ['leftWrist', 141, 204],
      ['rightWrist', 112, 202], ['leftHip', 161, 244], ['rightHip', 107, 235],
    ],
  ]},
  'ref-final-36': {width: 216, height: 478, people: [
    [
      ['nose', 174, 182], ['leftShoulder', 203, 224], ['rightShoulder', 158, 222],
      ['rightElbow', 174, 280], ['rightWrist', 206, 293], ['leftHip', 206, 312],
      ['rightHip', 153, 312],
    ],
    [
      ['nose', 137, 217], ['leftShoulder', 166, 243], ['rightShoulder', 95, 240],
      ['leftElbow', 161, 290], ['rightElbow', 74, 296], ['leftWrist', 182, 283],
      ['rightWrist', 127, 306], ['leftHip', 143, 312], ['rightHip', 90, 314],
    ],
  ]},
  'ref-final-37': {width: 219, height: 478, people: [
    [
      ['nose', 103, 108], ['leftShoulder', 127, 153], ['rightShoulder', 85, 151],
      ['leftElbow', 132, 201], ['rightElbow', 87, 203], ['leftWrist', 166, 211],
      ['rightWrist', 145, 230], ['leftHip', 135, 261], ['rightHip', 92, 269],
    ],
    [
      ['nose', 137, 85], ['leftShoulder', 166, 114], ['rightShoulder', 124, 116],
      ['leftElbow', 172, 156], ['rightElbow', 121, 140], ['leftWrist', 166, 172],
      ['rightWrist', 100, 116], ['leftHip', 164, 201], ['rightHip', 132, 201],
    ],
  ]},
  'ref-final-40': {width: 221, height: 489, people: [
    [
      ['nose', 116, 149], ['leftShoulder', 127, 178], ['rightShoulder', 35, 178],
      ['leftElbow', 108, 240], ['rightElbow', 51, 286], ['leftWrist', 159, 292],
      ['rightWrist', 97, 343], ['leftHip', 108, 346], ['rightHip', 27, 340],
    ],
    [
      ['nose', 146, 151], ['leftShoulder', 170, 200], ['rightShoulder', 119, 195],
      ['leftElbow', 168, 259], ['rightElbow', 105, 262], ['leftWrist', 184, 308],
      ['rightWrist', 86, 208], ['leftHip', 170, 327], ['rightHip', 116, 335],
    ],
  ]},
  'ref-couple-guide-01': {width: 216, height: 324, people: [
    [
      ['nose', 115, 57], ['leftShoulder', 149, 102], ['rightShoulder', 52, 115],
      ['leftElbow', 150, 170], ['rightElbow', 38, 192], ['leftWrist', 149, 227],
      ['rightWrist', 90, 227], ['leftHip', 116, 249], ['rightHip', 47, 249],
    ],
    [
      ['nose', 138, 98], ['leftShoulder', 168, 140], ['rightShoulder', 100, 134],
      ['leftElbow', 181, 195], ['rightElbow', 75, 190], ['leftWrist', 125, 231],
      ['rightWrist', 116, 236], ['leftHip', 165, 238], ['rightHip', 98, 236],
    ],
  ]},
  'ref-couple-guide-02': {width: 272, height: 320, people: [
    [
      ['nose', 163, 62], ['leftShoulder', 207, 117], ['rightShoulder', 143, 115],
      ['leftElbow', 240, 157], ['rightElbow', 136, 163], ['leftWrist', 235, 219],
      ['rightWrist', 196, 115], ['leftHip', 217, 239], ['rightHip', 129, 237],
    ],
    [
      ['nose', 113, 87], ['leftShoulder', 140, 129], ['rightShoulder', 81, 134],
      ['leftElbow', 166, 177], ['rightElbow', 71, 187], ['leftWrist', 198, 131],
      ['rightWrist', 95, 226], ['leftHip', 117, 230], ['rightHip', 67, 237],
    ],
  ]},
  'ref-couple-guide-03': {width: 212, height: 324, people: [
    [
      ['nose', 111, 54], ['leftShoulder', 97, 127], ['rightShoulder', 166, 107],
      ['leftElbow', 52, 186], ['rightElbow', 165, 202], ['leftWrist', 41, 224],
      ['rightWrist', 116, 222], ['leftHip', 107, 245], ['rightHip', 170, 251],
    ],
    [
      ['nose', 81, 81], ['leftShoulder', 95, 141], ['rightShoulder', 43, 125],
      ['leftElbow', 109, 190], ['rightElbow', 38, 192], ['leftWrist', 170, 224],
      ['rightWrist', 91, 213], ['leftHip', 104, 245], ['rightHip', 48, 249],
    ],
  ]},
  'ref-couple-guide-04': {width: 274, height: 325, people: [
    [
      ['nose', 142, 61], ['leftShoulder', 111, 122], ['rightShoulder', 212, 115],
      ['leftElbow', 77, 178], ['rightElbow', 228, 192], ['leftWrist', 65, 230],
      ['rightWrist', 201, 233], ['leftHip', 129, 248], ['rightHip', 203, 248],
    ],
    [
      ['nose', 101, 86], ['leftShoulder', 115, 145], ['rightShoulder', 66, 144],
      ['leftElbow', 106, 192], ['rightElbow', 50, 189], ['leftWrist', 147, 138],
      ['rightWrist', 66, 224], ['leftHip', 124, 239], ['rightHip', 61, 241],
    ],
  ]},
  'ref-couple-guide-06': {width: 268, height: 324, people: [
    [
      ['nose', 109, 48], ['leftShoulder', 156, 104], ['rightShoulder', 52, 100],
      ['leftElbow', 159, 179], ['rightElbow', 39, 183], ['leftWrist', 118, 238],
      ['rightWrist', 75, 236], ['leftHip', 140, 226], ['rightHip', 57, 222],
    ],
    [
      ['nose', 170, 77], ['leftShoulder', 220, 120], ['rightShoulder', 154, 120],
      ['leftElbow', 220, 184], ['rightElbow', 161, 165], ['leftWrist', 132, 234],
      ['rightWrist', 174, 122], ['leftHip', 222, 224], ['rightHip', 159, 227],
    ],
  ]},
  'ref-couple-guide-07': {width: 247, height: 321, people: [
    [
      ['nose', 96, 53], ['leftShoulder', 90, 114], ['rightShoulder', 41, 108],
      ['leftElbow', 92, 165], ['rightElbow', 43, 179], ['leftWrist', 161, 243],
      ['rightWrist', 71, 103], ['leftHip', 98, 232], ['rightHip', 41, 222],
    ],
    [
      ['nose', 151, 85], ['leftShoulder', 181, 135], ['rightShoulder', 137, 131],
      ['leftElbow', 168, 177], ['rightElbow', 128, 167], ['leftWrist', 115, 179],
      ['rightWrist', 67, 121], ['leftHip', 179, 223], ['rightHip', 122, 227],
    ],
  ]},
  'ref-couple-guide-08': {width: 246, height: 321, people: [
    [
      ['nose', 106, 48], ['leftShoulder', 122, 103], ['rightShoulder', 64, 90],
      ['leftElbow', 121, 174], ['rightElbow', 44, 177], ['leftWrist', 124, 243],
      ['rightWrist', 90, 255], ['leftHip', 137, 229], ['rightHip', 59, 234],
    ],
    [
      ['nose', 160, 71], ['leftShoulder', 188, 128], ['rightShoulder', 149, 121],
      ['leftElbow', 170, 161], ['rightElbow', 112, 129], ['leftWrist', 108, 239],
      ['rightWrist', 59, 67], ['leftHip', 167, 213], ['rightHip', 124, 223],
    ],
  ]},
  'ref-couple-guide-10': {width: 253, height: 322, people: [
    [
      ['nose', 112, 50], ['leftShoulder', 126, 100], ['rightShoulder', 44, 110],
      ['leftElbow', 128, 178], ['rightElbow', 32, 181], ['leftWrist', 178, 117],
      ['rightWrist', 34, 233], ['leftHip', 107, 217], ['rightHip', 43, 222],
    ],
    [
      ['nose', 160, 87], ['leftShoulder', 196, 126], ['rightShoulder', 142, 130],
      ['leftElbow', 201, 176], ['rightElbow', 126, 178], ['leftWrist', 194, 233],
      ['rightWrist', 185, 117], ['leftHip', 187, 229], ['rightHip', 137, 231],
    ],
  ]},
  'ref-couple-guide-11': {width: 214, height: 324, people: [
    [
      ['nose', 91, 57], ['leftShoulder', 95, 111], ['rightShoulder', 34, 102],
      ['leftElbow', 113, 184], ['rightElbow', 41, 177], ['leftWrist', 158, 234],
      ['rightWrist', 129, 224], ['leftHip', 88, 217], ['rightHip', 38, 220],
    ],
    [
      ['nose', 138, 79], ['leftShoulder', 165, 129], ['rightShoulder', 118, 132],
      ['leftElbow', 163, 174], ['rightElbow', 113, 188], ['leftWrist', 134, 224],
      ['rightWrist', 82, 113], ['leftHip', 152, 224], ['rightHip', 91, 222],
    ],
  ]},
  'ref-couple-guide-12': {width: 206, height: 323, people: [
    [
      ['nose', 75, 55], ['leftShoulder', 84, 109], ['rightShoulder', 37, 105],
      ['leftElbow', 73, 184], ['rightElbow', 45, 186], ['leftWrist', 89, 244],
      ['rightWrist', 50, 237], ['leftHip', 84, 227], ['rightHip', 37, 227],
    ],
    [
      ['nose', 128, 82], ['leftShoulder', 153, 127], ['rightShoulder', 105, 132],
      ['leftElbow', 148, 191], ['rightElbow', 104, 189], ['leftWrist', 96, 246],
      ['rightWrist', 84, 216], ['leftHip', 146, 227], ['rightHip', 107, 230],
    ],
  ]},
  'ref-couple-guide-13': {width: 264, height: 323, people: [
    [
      ['nose', 102, 54], ['leftShoulder', 143, 105], ['rightShoulder', 55, 109],
      ['leftElbow', 136, 177], ['rightElbow', 32, 187], ['leftWrist', 223, 166],
      ['rightWrist', 54, 259], ['leftHip', 127, 261], ['rightHip', 59, 259],
    ],
    [
      ['nose', 155, 105], ['leftShoulder', 211, 152], ['rightShoulder', 136, 153],
      ['leftElbow', 223, 207], ['rightElbow', 139, 207], ['leftWrist', 193, 255],
      ['rightWrist', 146, 255], ['leftHip', 211, 255], ['rightHip', 146, 257],
    ],
  ]},
  'ref-couple-guide-14': {width: 228, height: 322, people: [
    [
      ['nose', 91, 53], ['leftShoulder', 110, 121], ['rightShoulder', 34, 128],
      ['leftElbow', 103, 178], ['rightElbow', 41, 194], ['leftWrist', 169, 244],
      ['rightWrist', 141, 224], ['leftHip', 89, 222], ['rightHip', 37, 222],
    ],
    [
      ['nose', 126, 96], ['leftShoulder', 173, 142], ['rightShoulder', 98, 141],
      ['leftElbow', 190, 192], ['rightElbow', 98, 190], ['leftWrist', 181, 246],
      ['rightWrist', 155, 229], ['leftHip', 171, 226], ['rightHip', 109, 226],
    ],
  ]},
  'ref-couple-guide-16': {width: 304, height: 323, people: [
    [
      ['nose', 191, 68], ['leftShoulder', 246, 109], ['rightShoulder', 168, 120],
      ['leftElbow', 271, 168], ['rightElbow', 162, 187], ['leftWrist', 211, 111],
      ['rightWrist', 170, 225], ['leftHip', 253, 227], ['rightHip', 187, 230],
    ],
    [
      ['nose', 136, 100], ['leftShoulder', 143, 145], ['rightShoulder', 71, 132],
      ['leftElbow', 161, 198], ['rightElbow', 34, 196], ['leftWrist', 219, 120],
      ['rightWrist', 70, 237], ['leftHip', 132, 252], ['rightHip', 71, 250],
    ],
  ]},
  'ref-mixed-13': {width: 198, height: 339, people: [
    [
      ['nose', 94, 54], ['leftShoulder', 86, 99], ['rightShoulder', 36, 103],
      ['leftElbow', 92, 152], ['rightElbow', 34, 157], ['leftWrist', 127, 172],
      ['rightWrist', 77, 163], ['leftHip', 81, 172], ['rightHip', 47, 176],
      ['leftKnee', 81, 245], ['rightKnee', 49, 253], ['leftAnkle', 79, 288],
      ['rightAnkle', 56, 292],
    ],
    [
      ['nose', 109, 75], ['leftShoulder', 133, 111], ['rightShoulder', 101, 109],
      ['leftElbow', 133, 155], ['rightElbow', 107, 148], ['leftWrist', 140, 219],
      ['rightWrist', 71, 140], ['leftHip', 124, 185], ['rightHip', 92, 185],
      ['leftKnee', 92, 206], ['rightKnee', 118, 257], ['leftAnkle', 140, 245],
      ['rightAnkle', 105, 296],
    ],
  ]},
  'ref-four-02': {width: 297, height: 462, people: [
    [
      ['nose', 166, 77], ['leftShoulder', 189, 128], ['rightShoulder', 84, 115],
      ['leftElbow', 194, 204], ['rightElbow', 46, 204], ['leftWrist', 237, 179],
      ['rightWrist', 84, 278], ['leftHip', 156, 309], ['rightHip', 79, 317],
    ],
    [
      ['nose', 202, 120], ['leftShoulder', 237, 171], ['rightShoulder', 174, 168],
      ['leftElbow', 245, 225], ['rightElbow', 163, 214], ['leftWrist', 230, 260],
      ['rightWrist', 235, 217], ['leftHip', 248, 311], ['rightHip', 181, 309],
    ],
  ]},
  'ref-retry-02': {width: 440, height: 606, people: [
    [
      ['nose', 214, 114], ['leftShoulder', 254, 191], ['rightShoulder', 147, 184],
      ['leftElbow', 278, 288], ['rightElbow', 107, 295], ['leftWrist', 308, 325],
      ['rightWrist', 157, 395], ['leftHip', 221, 385], ['rightHip', 127, 395],
    ],
    [
      ['nose', 264, 167], ['leftShoulder', 321, 228], ['rightShoulder', 238, 234],
      ['leftElbow', 325, 295], ['rightElbow', 224, 311], ['leftWrist', 275, 335],
      ['rightWrist', 298, 264], ['leftHip', 315, 395], ['rightHip', 231, 395],
    ],
  ]},
  'ref-retry-08': {width: 432, height: 522, people: [
    [
      ['nose', 234, 98], ['leftShoulder', 326, 167], ['rightShoulder', 219, 179],
      ['leftElbow', 355, 317], ['rightElbow', 225, 286], ['leftWrist', 257, 369],
      ['rightWrist', 173, 363], ['leftHip', 314, 378], ['rightHip', 231, 384],
    ],
    [
      ['nose', 159, 124], ['leftShoulder', 245, 211], ['rightShoulder', 104, 219],
      ['leftElbow', 271, 323], ['rightElbow', 87, 335], ['leftWrist', 202, 213],
      ['rightWrist', 52, 421], ['leftHip', 202, 412], ['rightHip', 124, 407],
    ],
  ]},
};
