import {studioPeople} from './studioPoses';
import {coupleHalves} from './coupleHalf';
import {squatOutlines} from './squatOutlines';
import type {ImageSourcePropType} from 'react-native';
import type {PoseSceneId} from './poseScenes';
import {shootingReferencePoses} from './shootingReferencePoses';

export type ReferencePoseGroup = '對鏡拍' | '蹲姿' | '坐姿' | '站姿' | '趴姿' | '情侶' | '女女合照' | '男男合照' | '三人' | '四人' | '餐桌吃飯' | '背影'
  | '耳環' | '帽子' | '包包' | '眼鏡' | '項鍊' | '手錶' | '圍巾';
export type ReferencePoseSubject = 'male' | 'female' | 'couple' | 'group' | 'pet' | 'person';

export type ReferencePoseGuide = {
  manualCaptureOnly?: boolean;
  groupPosture?: '坐姿' | '站姿';
  width: number;
  height: number;
  centerInFrame?: boolean;
  scenes: readonly PoseSceneId[];
  steps: readonly [string, string, string];
};

const pose = <T extends string>(id: T, name: string, subject: ReferencePoseSubject, group: ReferencePoseGroup, source: ImageSourcePropType, mirrorSelfie = false, redOnly = false, guide?: ReferencePoseGuide) => ({id, name, subject, group, source, mirrorSelfie, redOnly, guide});

export const referencePoses = [
  pose('ref-squat-relaxed', '男生自然蹲姿', 'male', '蹲姿', require('../assets/poses/redrawn/squat-relaxed.png'), false, true, {
    width: .93, height: .79, centerInFrame: true,
    scenes: ['street', 'home'],
    steps: [
      '雙腳分開踩穩，側身蹲下。',
      '前臂自然靠在膝蓋上，手掌放鬆。',
      '臉轉向鏡頭，取景時保留頭頂和鞋底。',
    ],
  }),
  pose('ref-male-selfie-collar', '男生整理衣領自拍', 'male', '站姿', require('../assets/poses/redrawn/male-selfie-collar.png'), false, true, {
    width: .72, height: .59,
    centerInFrame: true,
    scenes: ['selfie'],
    steps: [
      '站著把肩膀斜向前鏡頭。',
      '空手輕捏衣領，手指留在下巴旁。',
      '手機約在胸口高度，微微向上拍。',
    ],
  }),
  pose('ref-male-selfie-window', '男生窗邊搭臂自拍', 'male', '坐姿', require('../assets/poses/redrawn/male-selfie-window.png'), false, true, {
    width: .76, height: .57,
    centerInFrame: true,
    scenes: ['selfie', 'home'],
    steps: [
      '側身坐在窗邊，一側前臂輕放窗臺。',
      '把臉轉向前鏡頭，肩膀維持放鬆。',
      '眼睛和手機放在差不多高度，把搭在窗臺的手拍進去。',
    ],
  }),
  pose('ref-female-selfie-sunglasses', '女生扶墨鏡自拍', 'female', '站姿', require('../assets/poses/redrawn/female-selfie-sunglasses.png'), false, true, {
    width: .7, height: .59,
    centerInFrame: true,
    scenes: ['selfie'],
    steps: [
      '肩膀微微轉開，讓兩側肩線錯開。',
      '空手扶住鏡框外側，讓墨鏡稍微往下滑。',
      '從鏡框上方看向前鏡頭，讓雙眼都入鏡。',
    ],
  }),
  pose('ref-female-selfie-prone', '女生趴姿托腮自拍', 'female', '趴姿', require('../assets/poses/redrawn/female-selfie-prone.png'), false, true, {
    width: .86, height: .44,
    centerInFrame: true,
    scenes: ['selfie', 'home'],
    steps: [
      '趴在沙發或床上，上半身斜向前鏡頭。',
      '一側手肘撐在靠墊上，用手掌輕托臉頰。',
      '另一手把手機伸到眼睛前方，留出臉頰和手肘的空間。',
    ],
  }),
  pose('ref-trio-selfie', '三人貼近自拍', 'group', '三人', require('../assets/poses/redrawn/trio-selfie.png'), false, true, {
    width: .88, height: .48,
    centerInFrame: true,
    scenes: ['street', 'home', 'selfie'],
    steps: [
      '中間的人伸手掌鏡，手機略高於眼睛。',
      '兩側靠近中間，讓三張臉錯開。',
      '確認三張臉都完整入鏡，再按快門。',
    ],
  }),
  pose('ref-male-back-rail', '男生背靠欄杆雙肘後撐', 'male', '站姿', require('../assets/poses/redrawn/male-back-rail.png'), false, true, {
    width: .62, height: .7,
    scenes: ['street'],
    steps: [
      '背向欄杆站穩，讓雙肘輕靠欄杆。',
      '打開肩線，一腳往前放半步。',
      '確認雙肘和雙腳都完整入鏡。',
    ],
  }),
  pose('ref-male-floor-legs-extended', '男生地面伸腿坐姿', 'male', '坐姿', require('../assets/poses/redrawn/male-floor-legs-extended.png'), false, true, {
    width: .8, height: .55,
    scenes: ['home', 'street'],
    steps: [
      '坐在地上，一腿斜伸，另一腿屈膝踩穩。',
      '一手在髖旁撐地，另一手自然搭在彎起的膝上。',
      '從身體斜前方取景，把兩隻腳都拍進去。',
    ],
  }),
  pose('ref-male-one-knee-mirror', '男生單膝跪地對鏡拍', 'male', '坐姿', require('../assets/poses/redrawn/male-one-knee-mirror.png'), true, true, {
    width: .6, height: .62,
    scenes: ['home', 'selfie'],
    steps: [
      '一膝跪地，另一腳踩在前方。',
      '空手靠在抬起的膝上，手機舉到臉側。',
      '手機直立朝鏡，保留前腳和跪地的膝。',
    ],
  }),
  pose('ref-female-skirt-turn', '女生旋身提裙', 'female', '站姿', require('../assets/poses/redrawn/female-skirt-turn.png'), false, true, {
    width: .63, height: .72,
    scenes: ['street', 'home'],
    steps: [
      '斜背向鏡頭，一腳站穩，另一腳腳跟輕抬。',
      '輕提裙側轉身，回頭讓臉部入鏡。',
      '在裙襬展開的一側留一點空間。',
    ],
  }),
  pose('ref-female-armchair-drape', '女生橫坐扶手椅', 'female', '坐姿', require('../assets/poses/redrawn/female-armchair-drape.png'), false, true, {
    width: .83, height: .57,
    scenes: ['home'],
    steps: [
      '橫坐在椅面，背輕靠一側扶手。',
      '雙腿搭過另一側扶手，腳踝自然放鬆。',
      '構圖保留兩側扶手，以及自然垂下的腳。',
    ],
  }),
  pose('ref-female-prone-reading', '女生平趴翻書', 'female', '趴姿', require('../assets/poses/redrawn/female-prone-reading.png'), false, true, {
    width: .88, height: .43,
    scenes: ['home'],
    steps: [
      '趴下並放低胸口，微彎一膝，讓小腿輕抬。',
      '一側手肘輕撐，另一手翻開前方的書。',
      '從斜側取景，保留書本和腳的位置。',
    ],
  }),
  pose('ref-female-mirror-step', '女生單腳踩階對鏡拍', 'female', '站姿', require('../assets/poses/redrawn/female-mirror-step.png'), true, true, {
    width: .56, height: .72,
    scenes: ['selfie', 'home'],
    steps: [
      '一腳踩上穩固矮階，另一腳留在地面。',
      '空手放在抬起的膝上，手機朝向鏡面。',
      '留出足夠距離，讓兩腳與矮階入鏡。',
    ],
  }),
  pose('ref-couple-back-to-back', '情侶背靠背抱臂', 'couple', '情侶', require('../assets/poses/redrawn/couple-back-to-back.png'), false, true, {
    width: .72, height: .72,
    scenes: ['street', 'date'],
    steps: [
      '兩人朝不同方向站，肩背輕貼。',
      '各自抱臂，外側腳往外踏半步。',
      '兩張臉各轉向鏡頭，留開頭部間距。',
    ],
  }),
  pose('ref-couple-bench-reading', '情侶長椅共讀', 'couple', '情侶', require('../assets/poses/redrawn/couple-bench-reading.png'), false, true, {
    width: .8, height: .62,
    scenes: ['street', 'date', 'home'],
    steps: [
      '並坐長椅，膝蓋朝前，肩膀自然靠近。',
      '一人攤開書，另一人側靠並指向頁面。',
      '保留兩張臉、書和雙方的腳。',
    ],
  }),
  pose('ref-couple-overhead-head-to-head', '情侶頭靠頭平躺俯拍', 'couple', '情侶', require('../assets/poses/redrawn/couple-overhead-head-to-head.png'), false, true, {
    width: .89, height: .48,
    centerInFrame: true,
    scenes: ['home', 'date'],
    steps: [
      '兩人仰躺，身體各朝相反方向。',
      '頭頂在畫面中央靠近，兩張臉都朝上。',
      '從正上方取景，讓兩張臉與肩線完整入鏡。',
    ],
  }),
  pose('ref-trio-shoulder-link', '三人並肩搭肩', 'group', '三人', require('../assets/poses/redrawn/trio-shoulder-link.png'), false, true, {
    groupPosture: '站姿',
    width: .85, height: .7,
    scenes: ['street', 'home'],
    steps: [
      '三人並排靠近，讓肩膀自然接觸。',
      '中間的人把雙臂搭在兩側肩上。',
      '兩側稍微朝中間轉肩，保留三張臉。',
    ],
  }),
  pose('ref-trio-stairs-staggered', '三人階梯錯層', 'group', '三人', require('../assets/poses/redrawn/trio-stairs-staggered.png'), false, true, {
    groupPosture: '坐姿',
    width: .78, height: .73,
    scenes: ['stairs', 'street'],
    steps: [
      '第一人坐前方低階，第二人坐後方另一側。',
      '第三人留在較高處，讓三張臉前後錯開。',
      '從階梯前方取景，保留前排的腳。',
    ],
  }),
  pose('ref-trio-low-crouch', '三人低蹲靠攏', 'group', '三人', require('../assets/poses/redrawn/trio-low-crouch.png'), false, true, {
    width: .87, height: .55,
    scenes: ['street'],
    steps: [
      '中間的人雙腳踩穩低蹲。',
      '一側蹲低，另一側採單膝跪姿。',
      '肩線朝中間靠攏，確認三張臉都看得見。',
    ],
  }),
  pose('ref-trio-linked-walk', '三人挽手走拍', 'group', '三人', require('../assets/poses/redrawn/trio-linked-walk.png'), false, true, {
    groupPosture: '站姿',
    width: .89, height: .73,
    scenes: ['street'],
    steps: [
      '中間的人挽住兩側的手臂。',
      '靠近彼此向前走，讓三人的腳步略微錯開。',
      '讓三人的全身入鏡，保留跨步的腳。',
    ],
  }),

  pose('ref-mirror-high-crossed', '男生舉高手機交叉腿', 'male', '站姿', require('../assets/poses/redrawn/mirror-high-crossed.png'), true, true),
  pose('ref-mirror-profile-extended', '男生側身伸手對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-profile-extended.png'), true, true),
  pose('ref-mirror-reverse-chair', '男生反坐椅子對鏡拍', 'male', '坐姿', require('../assets/poses/redrawn/mirror-reverse-chair.png'), true, true),
  pose('ref-mirror-hip-hand', '男生叉腰交叉腿對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-hip-hand.png'), true, true),
  pose('ref-mirror-back-turned', '男生側背舉手機對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-back-turned.png'), true, true),
  pose('ref-mirror-wide-stance', '男生開腿雙手對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-wide-stance.png'), true, true),
  pose('ref-mirror-low-crouch', '男生低蹲雙手對鏡拍', 'male', '坐姿', require('../assets/poses/redrawn/mirror-low-crouch.png'), true, true),
  pose('ref-mirror-pocket-face', '男生插袋遮臉對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-pocket-face.png'), true, true),
  pose('ref-mirror-denim-crossed', '男生連帽交叉腿對鏡拍', 'male', '站姿', require('../assets/poses/redrawn/mirror-denim-crossed.png'), true, true),
  pose('ref-couple-kiss-waist', '情侶側身摟腰親額頭', 'couple', '情侶', require('../assets/poses/redrawn/couple-kiss-waist.png'), false, true),
  pose('ref-couple-kiss-seated-embrace', '情侶環抱盤腿親額頭', 'couple', '情侶', require('../assets/poses/redrawn/couple-kiss-seated-embrace.png'), false, true),
  pose('ref-couple-kiss-standing-embrace', '情侶站姿環抱親額頭', 'couple', '情侶', require('../assets/poses/redrawn/couple-kiss-standing-embrace.png'), false, true),
  pose('ref-couple-kiss-floor-side', '情侶地面並坐親額頭', 'couple', '情侶', require('../assets/poses/redrawn/couple-kiss-floor-side.png'), false, true),
  pose('ref-guide-male-jacket-side', '男生夾克側身站姿', 'male', '站姿', require('../assets/poses/guide-male-jacket-side.png')),
  pose('ref-guide-male-bench-seated', '男生長椅前傾坐姿', 'male', '坐姿', require('../assets/poses/guide-male-bench-seated.png')),
  pose('ref-guide-male-collar-standing', '男生拉衣領站姿', 'male', '站姿', require('../assets/poses/guide-male-collar-standing.png')),
  pose('ref-guide-male-arms-crossed', '男生抱臂交叉腿站姿', 'male', '站姿', require('../assets/poses/guide-male-arms-crossed.png')),
  pose('ref-guide-male-stool-lean', '男生方凳托臉坐姿', 'male', '坐姿', require('../assets/poses/guide-male-stool-lean.png')),
  pose('ref-guide-male-athletic-stance', '男生連帽衫開腿站姿', 'male', '站姿', require('../assets/poses/guide-male-athletic-stance.png')),
  pose('ref-pet-dog-sit-together', '跪坐摸狗狗背', 'pet', '坐姿', require('../assets/poses/photo-pet-dog-sit-together.png'), false, true),
  pose('ref-pet-dog-treat', '單膝跪姿餵狗', 'pet', '坐姿', require('../assets/poses/photo-pet-dog-treat.png'), false, true),
  pose('ref-pet-dog-pet-hands', '摸摸狗狗特寫', 'pet', '站姿', require('../assets/poses/photo-pet-dog-pet-hands.png'), false, true),
  pose('ref-pet-cat-over-shoulder', '側身抱貓回眸', 'pet', '站姿', require('../assets/poses/photo-pet-cat-over-shoulder.png'), false, true),
  pose('ref-pet-rabbit-cuddle', '抱兔靠近臉頰', 'pet', '站姿', require('../assets/poses/photo-pet-rabbit-cuddle.png'), false, true),
  pose('ref-pet-cat-face-to-face', '坐姿與貓咪互看', 'pet', '坐姿', require('../assets/poses/photo-pet-cat-face-to-face.png'), false, true),
  pose('male-wall-shoulder', '男生側肩靠牆', 'male', '站姿', require('../assets/poses/photo-wall-folded-arms.png'), false, true),
  pose('female-wall-shoulder', '女生側肩靠牆', 'female', '站姿', require('../assets/poses/photo-wall-hand-on-head.png'), false, true),
  pose('ref-photo-wall-pockets', '男生插袋交叉腿靠牆', 'male', '站姿', require('../assets/poses/photo-wall-pockets.png'), false, true),
  pose('ref-photo-wall-folded-women', '女生抱臂靠牆', 'female', '站姿', require('../assets/poses/photo-wall-folded-women.png'), false, true),
  pose('ref-photo-wall-raised-palm', '女生側身撐手靠牆', 'female', '站姿', require('../assets/poses/photo-wall-raised-palm.png'), false, true),
  pose('ref-photo-wall-doorframe', '女生側看靠牆', 'female', '站姿', require('../assets/poses/photo-wall-doorframe.png'), false, true),
  pose('ref-photo-stairs-rail', '男生扶樓梯欄杆交叉腿', 'male', '站姿', require('../assets/poses/photo-stairs-rail.png'), false, true),
  pose('ref-photo-stairs-open', '男生樓梯開腿坐姿', 'male', '坐姿', require('../assets/poses/photo-stairs-open.png'), false, true),
  pose('ref-photo-stairs-raised-knee', '男生樓梯高低腳坐姿', 'male', '坐姿', require('../assets/poses/photo-stairs-raised-knee.png'), false, true),
  pose('ref-photo-stairs-chin', '男生樓梯托臉坐姿', 'male', '坐姿', require('../assets/poses/photo-stairs-chin.png'), false, true),
  pose('ref-photo-stairs-side', '女生樓梯側坐托臉', 'female', '坐姿', require('../assets/poses/photo-stairs-side.png'), false, true),
  pose('ref-photo-stairs-asymmetric', '女生樓梯錯落腿坐姿', 'female', '坐姿', require('../assets/poses/photo-stairs-asymmetric.png'), false, true),
  pose('ref-photo-stairs-together', '女生樓梯併腿坐姿', 'female', '坐姿', require('../assets/poses/photo-stairs-together.png'), false, true),
  pose('ref-photo-stairs-hand-on-head', '女生樓梯扶頭坐姿', 'female', '坐姿', require('../assets/poses/photo-stairs-hand-on-head.png'), false, true),
  pose('ref-photo-wall-seated', '男生靠牆屈膝坐姿', 'male', '坐姿', require('../assets/poses/photo-wall-seated.png'), false, true),
  pose('ref-photo-wall-crossed', '男生靠牆踝交叉', 'male', '站姿', require('../assets/poses/photo-wall-crossed.png'), false, true),
  pose('ref-photo-wall-polo', '男生靠牆插袋站姿', 'male', '站姿', require('../assets/poses/photo-wall-polo.png'), false, true),
  pose('ref-photo-street-look-back', '男生側身回頭站姿', 'male', '站姿', require('../assets/poses/photo-street-look-back.png'), false, true),
  pose('ref-photo-street-hand-neck', '男生扶頸插袋站姿', 'male', '站姿', require('../assets/poses/photo-street-hand-neck.png'), false, true),
  pose('ref-photo-street-rail', '男生扶欄屈膝站姿', 'male', '站姿', require('../assets/poses/photo-street-rail.png'), false, true),
  pose('ref-photo-street-walk', '男生插袋跨步', 'male', '站姿', require('../assets/poses/photo-street-walk.png'), false, true),
  pose('ref-photo-stairs-step', '男生張臂下樓梯', 'male', '站姿', require('../assets/poses/photo-stairs-step.png'), false, true),
  pose('ref-male-selfie-01', '男生高角度自拍', 'male', '站姿', require('../assets/poses/male-selfie-01.png')),
  pose('ref-male-selfie-02', '男生撥髮自拍', 'male', '站姿', require('../assets/poses/male-selfie-02.png')),
  pose('ref-male-selfie-03', '男生坐姿托臉自拍', 'male', '坐姿', require('../assets/poses/male-selfie-03.png')),
  pose('ref-male-selfie-04', '男生拿飲料自拍', 'male', '站姿', require('../assets/poses/male-selfie-04.png')),
  pose('ref-male-selfie-05', '男生俯身比耶自拍', 'male', '站姿', require('../assets/poses/male-selfie-05.png')),
  pose('ref-male-selfie-06', '男生插袋對鏡拍', 'male', '站姿', require('../assets/poses/male-selfie-06.png'), true),
  pose('ref-male-selfie-07', '男生側身對鏡拍', 'male', '站姿', require('../assets/poses/male-selfie-07.png'), true),
  pose('ref-male-selfie-08', '男生坐姿對鏡拍', 'male', '坐姿', require('../assets/poses/male-selfie-08.png'), true),
  pose('ref-male-selfie-09', '男生叉腰對鏡拍', 'male', '站姿', require('../assets/poses/male-selfie-09.png'), true),
  pose('ref-male-selfie-10', '男生扶頸對鏡拍', 'male', '站姿', require('../assets/poses/male-selfie-10.png'), true),
  pose('ref-single-guide-01', '女生長裙側身扶腰', 'female', '站姿', require('../assets/poses/single-guide-01.png')),
  pose('ref-single-guide-02', '女生水中側身跪坐', 'female', '坐姿', require('../assets/poses/single-guide-02.png')),
  pose('ref-single-guide-03', '女生躺椅抬手', 'female', '坐姿', require('../assets/poses/single-guide-03.png')),
  pose('ref-single-guide-04', '女生抬膝舉手', 'female', '站姿', require('../assets/poses/single-guide-04.png')),
  pose('ref-single-guide-05', '女生側身撥髮回眸', 'female', '站姿', require('../assets/poses/single-guide-05.png')),
  pose('ref-single-guide-06', '女生水中撐肘趴姿', 'female', '趴姿', require('../assets/poses/single-guide-06.png')),
  pose('ref-single-guide-07', '女生地面屈膝後撐', 'female', '坐姿', require('../assets/poses/single-guide-07.png')),
  pose('ref-single-guide-08', '女生泳裝交叉腿站姿', 'female', '站姿', require('../assets/poses/single-guide-08.png')),
  pose('ref-single-guide-09', '女生側身跪坐挺背', 'female', '坐姿', require('../assets/poses/single-guide-09.png')),
  pose('ref-single-guide-10', '女生短裙舉手站姿', 'female', '站姿', require('../assets/poses/single-guide-10.png')),
  pose('ref-single-guide-11', '男生抱臂重心偏移', 'male', '站姿', require('../assets/poses/single-guide-11.png')),
  pose('ref-single-guide-12', '男生看手機交叉腿', 'male', '站姿', require('../assets/poses/single-guide-12.png')),
  pose('ref-single-guide-13', '男生扶後腦交叉腿', 'male', '站姿', require('../assets/poses/single-guide-13.png')),
  pose('ref-single-guide-14', '男生摸頸插袋站姿', 'male', '站姿', require('../assets/poses/single-guide-14.png')),
  pose('ref-single-guide-15', '男生提包交叉腿', 'male', '站姿', require('../assets/poses/single-guide-15.png')),
  pose('ref-single-guide-16', '男生俯身整理鞋子', 'male', '站姿', require('../assets/poses/single-guide-16.png')),
  pose('ref-single-guide-17', '男生抱臂開腿站姿', 'male', '站姿', require('../assets/poses/single-guide-17.png')),
  pose('ref-single-guide-18', '男生辦公椅放鬆坐姿', 'male', '坐姿', require('../assets/poses/single-guide-18.png')),
  pose('ref-single-guide-19', '女生椅上抬膝坐姿', 'female', '坐姿', require('../assets/poses/single-guide-19.png')),
  pose('ref-single-guide-20', '男生椅上抬膝坐姿', 'male', '坐姿', require('../assets/poses/single-guide-20.png')),
  pose('ref-final-01', '男生雙手交疊站姿', 'male', '站姿', require('../assets/poses/final-01.png')),
  pose('ref-final-02', '男生思考插袋站姿', 'male', '站姿', require('../assets/poses/final-02.png')),
  pose('ref-final-03', '男生西裝交叉腿', 'male', '站姿', require('../assets/poses/final-03.png')),
  pose('ref-final-04', '男生西裝扶頷站姿', 'male', '站姿', require('../assets/poses/final-04.png')),
  pose('ref-final-05', '男生正面交疊手勢', 'male', '站姿', require('../assets/poses/final-05.png')),
  pose('ref-final-06', '情侶並肩靠近', 'couple', '情侶', require('../assets/poses/final-06.png')),
  pose('ref-final-07', '情侶相擁抬腿', 'couple', '情侶', require('../assets/poses/final-07.png')),
  pose('ref-final-08', '情侶床邊依偎', 'couple', '情侶', require('../assets/poses/final-08.png')),
  pose('ref-final-09', '情侶正面相擁', 'couple', '情侶', require('../assets/poses/final-09.png')),
  pose('ref-final-10', '女生側身腰線', 'female', '站姿', require('../assets/poses/final-10.png')),
  pose('ref-final-11', '女生回身叉腰', 'female', '站姿', require('../assets/poses/final-11.png')),
  pose('ref-final-12', '女生側身手臂線', 'female', '站姿', require('../assets/poses/final-12.png')),
  pose('ref-final-13', '情侶抱起姿勢', 'couple', '情侶', require('../assets/poses/final-13.png')),
  pose('ref-final-14', '女生自然交叉腿', 'female', '站姿', require('../assets/poses/final-14.png')),
  pose('ref-final-15', '女生椅上翹腿', 'female', '坐姿', require('../assets/poses/final-15.png')),
  pose('ref-final-16', '女生地面屈膝坐姿', 'female', '坐姿', require('../assets/poses/final-16.png')),
  pose('ref-final-17', '男生交叉腿正面', 'male', '站姿', require('../assets/poses/final-17.png')),
  pose('ref-final-18', '男生側身插袋', 'male', '站姿', require('../assets/poses/final-18.png')),
  pose('ref-final-19', '男生西裝扶頷', 'male', '站姿', require('../assets/poses/final-19.png')),
  pose('ref-final-20', '男生正面抱臂', 'male', '站姿', require('../assets/poses/final-20.png')),
  pose('ref-final-21', '情侶側身並肩', 'couple', '情侶', require('../assets/poses/final-21.png')),
  pose('ref-final-22', '情侶正面擁抱', 'couple', '情侶', require('../assets/poses/final-22.png')),
  pose('ref-final-23', '情侶床上依靠', 'couple', '情侶', require('../assets/poses/final-23.png')),
  pose('ref-final-24', '情侶抱起親吻', 'couple', '情侶', require('../assets/poses/final-24.png')),
  pose('ref-final-25', '女生正面肩線', 'female', '站姿', require('../assets/poses/final-25.png')),
  pose('ref-final-26', '女生側背叉腰', 'female', '站姿', require('../assets/poses/final-26.png')),
  pose('ref-final-27', '女生正面交疊手勢', 'female', '站姿', require('../assets/poses/final-27.png')),
  pose('ref-final-28', '女生側身手臂曲線', 'female', '站姿', require('../assets/poses/final-28.png')),
  pose('ref-final-29', '情侶側身親吻', 'couple', '情侶', require('../assets/poses/final-29.png')),
  pose('ref-final-30', '情侶背後環抱', 'couple', '情侶', require('../assets/poses/final-30.png')),
  pose('ref-final-31', '情侶並肩環抱', 'couple', '情侶', require('../assets/poses/final-31.png')),
  pose('ref-final-32', '男生思考交叉腿', 'male', '站姿', require('../assets/poses/final-32.png')),
  pose('ref-final-33', '男生側身扶頷', 'male', '站姿', require('../assets/poses/final-33.png')),
  pose('ref-final-34', '男生正面抱臂全身', 'male', '站姿', require('../assets/poses/final-34.png')),
  pose('ref-final-35', '男生插袋交叉腿', 'male', '站姿', require('../assets/poses/final-35.png')),
  pose('ref-final-36', '情侶床邊靠肩', 'couple', '情侶', require('../assets/poses/final-36.png')),
  pose('ref-final-37', '情侶站立抱起', 'couple', '情侶', require('../assets/poses/final-37.png')),
  pose('ref-final-38', '女生側背曲線', 'female', '站姿', require('../assets/poses/final-38.png')),
  pose('ref-final-39', '女生側背叉腰曲線', 'female', '站姿', require('../assets/poses/final-39.png')),
  pose('ref-final-40', '情侶側身靠近', 'couple', '情侶', require('../assets/poses/final-40.png')),
  pose('ref-final-41', '女生舉手長裙站姿', 'female', '站姿', require('../assets/poses/final-41.png')),
  pose('ref-final-42', '女生單手抱頭自拍', 'female', '站姿', require('../assets/poses/final-42.png')),
  pose('ref-final-43', '女生草帽側身站姿', 'female', '站姿', require('../assets/poses/final-43.png')),
  pose('ref-final-44', '女生水邊手肘趴姿', 'female', '趴姿', require('../assets/poses/final-44.png')),
  pose('ref-final-45', '女生扶髮側身站姿', 'female', '站姿', require('../assets/poses/final-45.png')),
  pose('ref-final-46', '女生泳裝側坐', 'female', '坐姿', require('../assets/poses/final-46.png')),
  pose('ref-final-47', '女生圓椅交叉腿', 'female', '坐姿', require('../assets/poses/final-47.png')),
  pose('ref-final-48', '女生地面盤腿自拍', 'female', '坐姿', require('../assets/poses/final-48.png')),
  pose('ref-final-49', '女生扶手椅翹腿', 'female', '坐姿', require('../assets/poses/final-49.png')),

  pose('ref-couple-guide-01', '情侶背後環抱雙手交疊', 'couple', '情侶', require('../assets/poses/couple-01.png')),
  pose('ref-couple-guide-02', '情侶側靠搭肩', 'couple', '情侶', require('../assets/poses/couple-02.png')),
  pose('ref-couple-guide-03', '情侶面對面環腰', 'couple', '情侶', require('../assets/poses/couple-03.png')),
  pose('ref-couple-guide-04', '情侶並肩靠近胸前手勢', 'couple', '情侶', require('../assets/poses/couple-04.png')),
  pose('ref-couple-guide-05', '情侶並肩手放身前', 'couple', '情侶', require('../assets/poses/couple-05.png')),
  pose('ref-couple-guide-06', '情侶肩靠肩雙手交疊', 'couple', '情侶', require('../assets/poses/couple-06.png')),
  pose('ref-couple-guide-07', '情侶面對面腰肩手勢', 'couple', '情侶', require('../assets/poses/couple-07.png')),
  pose('ref-couple-guide-08', '情侶抱起面對面', 'couple', '情侶', require('../assets/poses/couple-08.png')),
  pose('ref-couple-guide-09', '情侶並肩牽手', 'couple', '情侶', require('../assets/poses/couple-09.png')),
  pose('ref-couple-guide-10', '情侶靠肩手搭上臂', 'couple', '情侶', require('../assets/poses/couple-10.png')),
  pose('ref-couple-guide-11', '情侶側身環腰靠近', 'couple', '情侶', require('../assets/poses/couple-11.png')),
  pose('ref-couple-guide-12', '情侶面對面低位牽手', 'couple', '情侶', require('../assets/poses/couple-12.png')),
  pose('ref-couple-guide-13', '情侶並肩手捧花', 'couple', '情侶', require('../assets/poses/couple-13.png')),
  pose('ref-couple-guide-14', '情侶親吻雙手環腰', 'couple', '情侶', require('../assets/poses/couple-14.png')),
  pose('ref-couple-guide-15', '情侶背向牽手', 'couple', '情侶', require('../assets/poses/couple-15.png')),
  pose('ref-couple-guide-16', '情侶側靠肩胸前手勢', 'couple', '情侶', require('../assets/poses/couple-16.png')),

  pose('ref-mixed-01', '女生單腿彎曲站姿', 'female', '站姿', require('../assets/poses/mixed-guide-01.png')),
  pose('ref-mixed-02', '女生側身抱臂站姿', 'female', '站姿', require('../assets/poses/mixed-guide-02.png')),
  pose('ref-mixed-03', '女生抬手機側腿站姿', 'female', '站姿', require('../assets/poses/mixed-guide-03.png')),
  pose('ref-mixed-04', '女生側背自拍站姿', 'female', '站姿', require('../assets/poses/mixed-guide-04.png')),
  pose('ref-mixed-05', '女生桌邊側坐', 'female', '坐姿', require('../assets/poses/mixed-guide-05.png')),
  pose('ref-mixed-06', '男生抱胸站姿', 'male', '站姿', require('../assets/poses/mixed-guide-06.png')),
  pose('ref-mixed-07', '男生方椅張腿坐姿', 'male', '坐姿', require('../assets/poses/mixed-guide-07.png')),
  pose('ref-mixed-08', '女生地面屈膝側坐', 'female', '坐姿', require('../assets/poses/mixed-guide-08.png')),
  pose('ref-mixed-09', '女生地面盤腿坐姿', 'female', '坐姿', require('../assets/poses/mixed-guide-09.png')),
  pose('ref-mixed-10', '女生反坐椅背姿勢', 'female', '坐姿', require('../assets/poses/mixed-guide-10.png')),
  pose('ref-mixed-11', '女生靠牆舉手站姿', 'female', '站姿', require('../assets/poses/mixed-guide-11.png')),
  pose('ref-mixed-12', '情侶並肩牽手走姿', 'couple', '情侶', require('../assets/poses/mixed-guide-12.png')),
  pose('ref-mixed-13', '情侶側身抬腿相擁', 'couple', '情侶', require('../assets/poses/mixed-guide-13.png')),
  pose('ref-mixed-14', '女生椅上盤腿自拍', 'female', '坐姿', require('../assets/poses/mixed-guide-14.png')),
  pose('ref-mixed-15', '女生椅上屈膝自拍', 'female', '坐姿', require('../assets/poses/mixed-guide-15.png')),

  pose('ref-four-01', '女生地面抬膝側坐', 'female', '坐姿', require('../assets/poses/four-guide-01.png')),
  pose('ref-four-02', '情侶站立貼近環腰', 'couple', '情侶', require('../assets/poses/four-guide-02.png')),
  pose('ref-four-03', '男生方椅前傾坐姿', 'male', '坐姿', require('../assets/poses/four-guide-03.png')),
  pose('ref-four-04', '女生地面交叉腿坐姿', 'female', '坐姿', require('../assets/poses/four-guide-04.png')),
  pose('ref-four-05', '女生交叉腿垂手站姿', 'female', '站姿', require('../assets/poses/four-guide-05.png')),
  pose('ref-four-06', '男生扶頷張腿坐姿', 'male', '坐姿', require('../assets/poses/four-guide-06.png')),
  pose('ref-four-07', '女生草帽地面坐姿', 'female', '坐姿', require('../assets/poses/four-guide-07.png')),
  pose('ref-four-08', '女生方椅交叉腿坐姿', 'female', '坐姿', require('../assets/poses/four-guide-08.png')),

  pose('ref-six-01', '女生長裙曲線站姿', 'female', '站姿', require('../assets/poses/six-standing-01.png')),
  pose('ref-six-02', '女生雙手框身站姿', 'female', '站姿', require('../assets/poses/six-standing-02.png')),
  pose('ref-six-03', '女生斜伸腿站姿', 'female', '站姿', require('../assets/poses/six-standing-03.png')),
  pose('ref-six-04', '女生扶牆交叉腿站姿', 'female', '站姿', require('../assets/poses/six-standing-04.png')),
  pose('ref-six-05', '女生轉身交叉腿站姿', 'female', '站姿', require('../assets/poses/six-standing-05.png')),
  pose('ref-six-06', '女生側身曲線站姿', 'female', '站姿', require('../assets/poses/six-standing-06.png')),

  pose('ref-retry-01', '女生靠牆交叉腿站姿', 'female', '站姿', require('../assets/poses/retry-grid-01.png')),
  pose('ref-retry-02', '情侶側身貼近自拍姿勢', 'couple', '情侶', require('../assets/poses/retry-grid-02.png')),
  pose('ref-retry-03', '男生扶頷張腿坐姿變化', 'male', '坐姿', require('../assets/poses/retry-grid-03.png')),
  pose('ref-retry-04', '女生方椅伸腿坐姿', 'female', '坐姿', require('../assets/poses/retry-grid-04.png')),
  pose('ref-retry-05', '女生草帽低蹲姿勢', 'female', '坐姿', require('../assets/poses/retry-grid-05.png')),
  pose('ref-retry-06', '女生草帽地面屈膝坐姿', 'female', '坐姿', require('../assets/poses/retry-grid-06.png')),
  pose('ref-retry-07', '女生沙發交叉腿坐姿', 'female', '坐姿', require('../assets/poses/retry-grid-07.png')),
  pose('ref-retry-08', '情侶手機親吻自拍', 'couple', '情侶', require('../assets/poses/retry-grid-08.png')),

  pose('ref-female-a-01', '女生桌邊交叉腿坐姿', 'female', '坐姿', require('../assets/poses/female-guide-a-01.png')),
  pose('ref-female-a-02', '女生側身抱臂站姿', 'female', '站姿', require('../assets/poses/female-guide-a-02.png')),
  pose('ref-female-a-03', '女生地面托臉屈膝坐姿', 'female', '坐姿', require('../assets/poses/female-guide-a-03.png')),
  pose('ref-female-a-04', '女生地面側身抬膝坐姿', 'female', '坐姿', require('../assets/poses/female-guide-a-04.png')),
  pose('ref-female-a-05', '女生地面抱膝坐姿', 'female', '坐姿', require('../assets/poses/female-guide-a-05.png')),
  pose('ref-female-a-06', '女生地面抬腿趴姿', 'female', '趴姿', require('../assets/poses/female-guide-a-06.png')),
  pose('ref-female-a-07', '女生側躺托臉趴姿', 'female', '趴姿', require('../assets/poses/female-guide-a-07.png')),
  pose('ref-female-b-01', '女生提包交叉腿站姿', 'female', '站姿', require('../assets/poses/female-guide-b-01.png')),
  pose('ref-female-b-02', '女生方椅托臉坐姿', 'female', '坐姿', require('../assets/poses/female-guide-b-02.png')),
  pose('ref-female-b-03', '女生側背交手站姿', 'female', '站姿', require('../assets/poses/female-guide-b-03.png')),
  pose('ref-female-b-04', '女生自然跨步站姿', 'female', '站姿', require('../assets/poses/female-guide-b-04.png')),
  pose('ref-female-b-05', '女生跪坐側身姿勢', 'female', '坐姿', require('../assets/poses/female-guide-b-05.png')),
  pose('ref-female-b-06', '女生抬手側背站姿', 'female', '站姿', require('../assets/poses/female-guide-b-06.png')),
  pose('ref-female-b-07', '女生方台抱膝坐姿', 'female', '坐姿', require('../assets/poses/female-guide-b-07.png')),
  pose('ref-female-b-08', '女生地面側躺姿勢', 'female', '趴姿', require('../assets/poses/female-guide-b-08.png')),
  pose('ref-female-b-09', '女生方台伸腿坐姿', 'female', '坐姿', require('../assets/poses/female-guide-b-09.png')),
  pose('ref-female-c-01', '女生提包交叉腿站姿變化', 'female', '站姿', require('../assets/poses/female-guide-c-01.png')),
  pose('ref-female-c-02', '女生側身提包站姿', 'female', '站姿', require('../assets/poses/female-guide-c-02.png')),
  pose('ref-female-c-03', '女生方台托臉坐姿', 'female', '坐姿', require('../assets/poses/female-guide-c-03.png')),
  pose('ref-female-c-04', '女生提包跨步站姿', 'female', '站姿', require('../assets/poses/female-guide-c-04.png')),
  pose('ref-female-c-05', '女生盤腿提包坐姿', 'female', '坐姿', require('../assets/poses/female-guide-c-05.png')),
  pose('ref-female-c-06', '女生跪坐提包姿勢', 'female', '坐姿', require('../assets/poses/female-guide-c-06.png')),
  pose('ref-female-c-07', '女生靠牆提包站姿', 'female', '站姿', require('../assets/poses/female-guide-c-07.png')),
  pose('ref-female-c-08', '女生方台提包坐姿', 'female', '坐姿', require('../assets/poses/female-guide-c-08.png')),
  pose('ref-female-c-09', '女生側躺提包趴姿', 'female', '趴姿', require('../assets/poses/female-guide-c-09.png')),
  pose('ref-female-d-01', '女生正面提包自拍站姿', 'female', '站姿', require('../assets/poses/female-guide-d-01.png'), true),
  pose('ref-female-d-02', '女生側身提包自拍站姿', 'female', '站姿', require('../assets/poses/female-guide-d-02.png'), true),
  pose('ref-female-d-03', '女生桌邊提包自拍站姿', 'female', '站姿', require('../assets/poses/female-guide-d-03.png'), true),
  pose('ref-female-d-04', '女生方台提包自拍坐姿', 'female', '坐姿', require('../assets/poses/female-guide-d-04.png'), true),
  pose('ref-female-d-05', '女生地面提包自拍坐姿', 'female', '坐姿', require('../assets/poses/female-guide-d-05.png'), true),
  pose('ref-female-d-06', '女生跪坐提包自拍姿勢', 'female', '坐姿', require('../assets/poses/female-guide-d-06.png'), true),
  pose('ref-female-d-07', '女生側躺舉手機趴姿', 'female', '趴姿', require('../assets/poses/female-guide-d-07.png')),
  pose('ref-female-d-08', '女生抬手提包自拍站姿', 'female', '站姿', require('../assets/poses/female-guide-d-08.png'), true),
  pose('ref-female-d-09', '女生提包跨步自拍站姿', 'female', '站姿', require('../assets/poses/female-guide-d-09.png'), true),
  pose('ref-male-a-01', '男生提包交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-a-01.png')),
  pose('ref-male-a-02', '男生提包跨步站姿', 'male', '站姿', require('../assets/poses/male-guide-a-02.png')),
  pose('ref-male-a-03', '男生肩背包站姿', 'male', '站姿', require('../assets/poses/male-guide-a-03.png')),
  pose('ref-male-a-04', '男生靠牆單腿站姿', 'male', '站姿', require('../assets/poses/male-guide-a-04.png')),
  pose('ref-male-a-05', '男生提包方台坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-05.png')),
  pose('ref-male-a-06', '男生提包翹腿坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-06.png')),
  pose('ref-male-a-07', '男生托臉提包坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-07.png')),
  pose('ref-male-a-08', '男生地面屈膝坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-08.png')),
  pose('ref-male-a-09', '男生肩背包仰身站姿', 'male', '站姿', require('../assets/poses/male-guide-a-09.png')),
  pose('ref-male-a-10', '男生提包行走站姿', 'male', '站姿', require('../assets/poses/male-guide-a-10.png')),
  pose('ref-male-a-11', '男生肩背包正面站姿', 'male', '站姿', require('../assets/poses/male-guide-a-11.png')),
  pose('ref-male-a-12', '男生靠台交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-a-12.png')),
  pose('ref-male-a-13', '男生側背包站姿', 'male', '站姿', require('../assets/poses/male-guide-a-13.png')),
  pose('ref-male-a-14', '男生低位提包坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-14.png')),
  pose('ref-male-a-15', '男生方台翹腿坐姿', 'male', '坐姿', require('../assets/poses/male-guide-a-15.png')),
  pose('ref-male-a-16', '男生肩背包交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-a-16.png')),
  pose('ref-male-a-17', '男生雙手抱頭站姿', 'male', '站姿', require('../assets/poses/male-guide-a-17.png')),
  pose('ref-male-a-18', '男生側背包跨步站姿', 'male', '站姿', require('../assets/poses/male-guide-a-18.png')),
  pose('ref-male-b-01', '男生插袋交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-b-01.png')),
  pose('ref-male-b-02', '男生仰頭插袋站姿', 'male', '站姿', require('../assets/poses/male-guide-b-02.png')),
  pose('ref-male-b-03', '男生扶頸交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-b-03.png')),
  pose('ref-male-b-04', '男生抱臂交叉腿站姿', 'male', '站姿', require('../assets/poses/male-guide-b-04.png')),
  pose('ref-male-b-05', '男生方台前傾坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-05.png')),
  pose('ref-male-b-06', '男生方台抬膝坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-06.png')),
  pose('ref-male-b-07', '男生靠牆單腿站姿變化', 'male', '站姿', require('../assets/poses/male-guide-b-07.png')),
  pose('ref-male-b-08', '男生自然跨步站姿', 'male', '站姿', require('../assets/poses/male-guide-b-08.png')),
  pose('ref-male-b-09', '男生地面單膝坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-09.png')),
  pose('ref-male-b-10', '男生地面後撐坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-10.png')),
  pose('ref-male-b-11', '男生方台托臉坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-11.png')),
  pose('ref-male-b-12', '男生扶額插袋站姿', 'male', '站姿', require('../assets/poses/male-guide-b-12.png')),
  pose('ref-male-b-13', '男生肩背外套站姿', 'male', '站姿', require('../assets/poses/male-guide-b-13.png')),
  pose('ref-male-b-14', '男生雙手抱頭寬腿站姿', 'male', '站姿', require('../assets/poses/male-guide-b-14.png')),
  pose('ref-male-b-15', '男生低蹲坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-15.png')),
  pose('ref-male-b-16', '男生方台側坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-16.png')),
  pose('ref-male-b-17', '男生回身插袋站姿', 'male', '站姿', require('../assets/poses/male-guide-b-17.png')),
  pose('ref-male-b-18', '男生方台抬膝側坐姿', 'male', '坐姿', require('../assets/poses/male-guide-b-18.png')),
  ...coupleHalves.map(item => pose(item.id, item.name, 'couple', '情侶', item.source, false, true, {
    width: .91, height: .86, centerInFrame: true, manualCaptureOnly: true,
    scenes: ['date', 'home', 'street'], steps: item.steps,
  })),
  pose('ref-travel-shade', '女生回眸遮陽', 'female', '站姿', require('../assets/poses/shooting/travel-shade.png'), false, true, {
    width: .92, height: .96, centerInFrame: true, manualCaptureOnly: true,
    scenes: ['street', 'beach'],
    steps: ['背側朝向鏡頭，取景到大腿。', '屈肘抬高手臂，手背輕靠髮際。', '回頭微仰，眼睛看向手肘上方。'],
  }),
  pose('ref-travel-wind', '女生迎風撥髮', 'female', '站姿', require('../assets/poses/shooting/travel-wind.png'), false, true, {
    width: .92, height: .96, centerInFrame: true, manualCaptureOnly: true,
    scenes: ['street', 'beach'],
    steps: ['側身站好，畫面收到腰下。', '一手從額角撥髮，手肘朝身前。', '另一手輕貼腰側，轉臉看鏡頭。'],
  }),
  pose('ref-travel-wave', '女生街拍輕招手', 'female', '站姿', require('../assets/poses/shooting/travel-wave.png'), false, true, {
    width: .92, height: .89, centerInFrame: true, manualCaptureOnly: true,
    scenes: ['street', 'date'],
    steps: ['在步行區站穩，正面朝鏡頭。', '一手抬到臉側輕招，另一手放鬆。', '重心留在直腿，另一腳往側前方點地。'],
  }),
  pose('ref-back-hood-turn', '女生扶帽回眸', 'female', '背影', require('../assets/poses/shooting/back-hood-turn.png'), false, true, {
    width: .92, height: .89, centerInFrame: true, manualCaptureOnly: true,
    scenes: ['street', 'date'],
    steps: ['左腳在前踩穩，右腳在後，腳尖朝前、腳跟微抬。', '手指輕勾肩旁的帽沿，手肘自然垂下。', '肩膀微轉，從肩上回望鏡頭。'],
  }),
  ...shootingReferencePoses,
  ...studioPeople,
  ...squatOutlines.map(item => pose(item.id, item.name, item.subject, '蹲姿', item.source, false, true, {
    width: .86, height: .82, centerInFrame: true, scenes: ['street', 'home'],
    steps: ['雙腳分開踩穩，慢慢蹲下。', item.hint, '讓頭頂和鞋底都留在畫面內。'],
  })),
] as const;

export type ReferencePoseId = typeof referencePoses[number]['id'];
const poseById = new Map(referencePoses.map(item => [item.id, item]));

export function getReferencePose(id: string) {
  return poseById.get(id as ReferencePoseId);
}

export function isReferencePose(id: string): id is ReferencePoseId {
  return poseById.has(id as ReferencePoseId);
}

export function isManualCaptureReference(id: string) {
  return getReferencePose(id)?.guide?.manualCaptureOnly === true;
}

// Keep saved choices readable, but retire redundant artwork from browsing and suggestions.
export const retiredPoseIds = new Set([
  'ref-final-36', // 情侶床邊靠肩
  'ref-final-37', // 情侶站立抱起
  'ref-couple-guide-16', // 情侶側靠肩胸前手勢
  'ref-mixed-13', // 情侶側身抬腿相擁
  'ref-single-guide-07', // 女生地面屈膝後撐
  'ref-female-b-05', // 女生跪坐側身姿勢
  'ref-final-27', // 女生正面交疊手勢
  'ref-mixed-04', // 女生側背自拍站姿
  'ref-six-02', // 女生雙手框身站姿
  'ref-female-a-07', // 女生側躺托臉趴姿
  'ref-female-b-08', // 女生地面側躺姿勢
  'ref-four-03', // 男生方椅前傾坐姿
  'ref-male-b-05', // 男生方台前傾坐姿
  'ref-male-b-06', // 男生方台抬膝坐姿
  'ref-mixed-06', // 男生抱胸站姿
  'ref-male-a-09', // 男生肩背包仰身站姿
  'ref-male-b-02', // 男生仰頭插袋站姿
  'ref-male-b-04', // 男生抱臂交叉腿站姿
]);
