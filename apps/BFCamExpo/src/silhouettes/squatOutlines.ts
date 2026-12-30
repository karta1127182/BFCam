// Each transparent sheet is a 3 x 3 grid. Face boxes use local cell pixels.
const sheets = {
  male: require('../assets/poses/redrawn/squats-male.png'),
  female: require('../assets/poses/redrawn/squats-female.png'),
};

const squat = <T extends string>(subject: keyof typeof sheets, cell: number, id: T,
  name: string, hint: string, faceX: number, faceY: number, faceWidth: number, faceHeight: number) => ({
  id, name, subject, cell, source: sheets[subject], hint,
  target: {width: 418, height: 418, faceX, faceY, faceWidth, faceHeight, y: .52},
});

export const squatOutlines = [
  squat('male', 0, 'ref-squat-male-clasp', '男生正面交握', '雙手交握放在膝蓋之間，正面看鏡頭。', 211, 78, 68, 78),
  squat('male', 1, 'ref-squat-male-cap', '男生側蹲扶帽', '身體側向右方，指尖輕扶帽簷。', 249, 90, 62, 74),
  squat('male', 2, 'ref-squat-male-chin', '男生蹲姿托腮', '一手托腮，另一手自然垂在膝邊。', 155, 75, 66, 74),
  squat('male', 3, 'ref-squat-male-turn', '男生側背回望', '側背朝向鏡頭，轉頭看向肩後。', 235, 75, 60, 72),
  squat('male', 4, 'ref-squat-male-ground', '男生單手觸地', '膝蓋分開，身體前傾，指尖輕觸地面。', 209, 86, 71, 81),
  squat('male', 5, 'ref-squat-male-collar', '男生蹲姿拉領', '一手輕拉衣領，抬頭望向遠方。', 241, 72, 65, 75),
  squat('male', 6, 'ref-squat-male-side', '男生高低膝側望', '兩膝一高一低，轉頭看向側面。', 204, 73, 62, 74),
  squat('female', 0, 'ref-squat-female-cheeks', '女生雙手托臉', '雙肘靠膝，手心輕托兩側臉頰。', 217, 86, 69, 78),
  squat('female', 1, 'ref-squat-female-hug', '女生側蹲抱膝', '側身環抱膝蓋，微微抬頭。', 176, 69, 69, 78),
  squat('female', 2, 'ref-squat-female-hair', '女生蹲姿撥髮', '一手撥頭髮，臉轉向另一側。', 202, 67, 67, 80),
  squat('female', 3, 'ref-squat-female-turn', '女生回眸側蹲', '背對鏡頭蹲下，從肩膀上方回望。', 212, 68, 65, 73),
  squat('female', 4, 'ref-squat-female-wave', '女生蹲姿招手', '一手抬到臉旁向鏡頭揮手。', 202, 79, 69, 80),
  squat('female', 5, 'ref-squat-female-cap', '女生低蹲扶帽', '手指捏住帽簷一側，微微歪頭。', 201, 88, 67, 72),
  squat('female', 6, 'ref-squat-female-ground', '女生觸地仰望', '雙手伸向地面，抬頭望向斜上方。', 222, 66, 70, 77),
  squat('female', 7, 'ref-squat-female-rest', '女生抱膝枕臂', '雙臂疊放膝上，側臉輕靠手臂。', 231, 109, 65, 69),
  squat('female', 8, 'ref-squat-female-peace', '女生蹲姿比耶', '一手在眼睛旁比耶，另一手自然下垂。', 202, 84, 70, 80),
] as const;

const byId = new Map<string, typeof squatOutlines[number]>(squatOutlines.map(item => [item.id, item]));
export const squatOutline = (id: string) => byId.get(id);
