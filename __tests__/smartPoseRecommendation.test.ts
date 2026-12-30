/// <reference types="node" />

import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {useSmartPoseGuide as useAndroidGuide} from '../src/hooks/useSmartPoseGuide';
import {useSmartPoseGuide as useIOSGuide} from '../apps/BFCamExpo/src/hooks/useSmartPoseGuide';
import {createTrackingDisplay as androidDisplay} from '../src/utils/trackingDisplay';
import {createTrackingDisplay as iosDisplay} from '../apps/BFCamExpo/src/utils/trackingDisplay';
import {alignmentFromFramingHint} from '../src/utils/compositionAlignment';
import {analysisNow} from '../src/utils/compositionAnalysis';

// The standalone Expo package installs its own React. Both hooks use the
// root renderer's React instance in this parity test.
jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
import * as android from '../src/utils/smartPoseRecommendation';
import * as ios from '../apps/BFCamExpo/src/utils/smartPoseRecommendation';
import {smartPoseTemplates} from '../src/silhouettes/smartPoseTemplates';
import {poseCatalog as androidCatalog} from '../src/silhouettes/catalog';
import {poseCatalog as iosCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import type {PoseCandidate, PoseJoint, PoseObservation} from '../src/utils/smartPoseRecommendation';

const joints = (values: readonly (readonly [PoseJoint, number, number])[]) =>
  values.map(([name, x, y]) => ({name, x, y, confidence: .95}));

const standing: PoseObservation = {
  width: 800, height: 1200, front: false, people: 1, capturedAt: 0,
  landmarks: joints([
    ['nose', .5, .16], ['leftShoulder', .65, .26], ['rightShoulder', .35, .26],
    ['leftElbow', .75, .35], ['rightElbow', .29, .36], ['leftWrist', .66, .32], ['rightWrist', .31, .48],
    ['leftHip', .58, .48], ['rightHip', .42, .48], ['leftKnee', .60, .68], ['rightKnee', .41, .68],
    ['leftAnkle', .60, .90], ['rightAnkle', .41, .90],
  ]),
};
const seated = {
  ...standing,
  landmarks: standing.landmarks.map(point => ({
    ...point,
    ...({
      leftKnee: {x: .79, y: .50}, rightKnee: {x: .21, y: .50},
      leftAnkle: {x: .80, y: .76}, rightAnkle: {x: .20, y: .76},
    } as Partial<Record<PoseJoint, {x: number; y: number}>>)[point.name],
  })),
};
const tallCandidate: PoseCandidate = {
  id: 'standing', style: 'masculine', poseClass: 'standing', framing: ['full'], scenes: ['portrait'],
  mirrorAllowed: true, required: ['nose', 'leftShoulder', 'rightShoulder'], artwork: standing,
  placement: {x: .5, y: .5, width: .4, height: .7},
};
const options = {style: 'any', mode: 'auto', mirrorScene: false, target: {x: .5, y: .5}} as const;

describe.each([['Android', android], ['iOS', ios]] as const)('%s smart pose', (_, engine) => {
  it('classifies supported standing and seated shapes with upright pixel proportions', () => {
    expect(engine.classifyPose(standing)).toMatchObject({framing: 'full', poseClass: 'standing'});
    expect(engine.classifyPose(seated)).toMatchObject({framing: 'full', poseClass: 'sitting'});
    const contradictory = {...standing, landmarks: standing.landmarks.map(point =>
      point.name.startsWith('left') ? seated.landmarks.find(candidate => candidate.name === point.name)! : point)};
    expect(engine.classifyPose(contradictory)?.poseClass).toBe('unknown');
  });

  it('handles partially cropped and invalid scenes without assigning a seated posture', () => {
    const half = standing.landmarks.filter(point => !/Knee|Ankle/.test(point.name));
    expect(engine.classifyPose({...standing, landmarks: half})).toMatchObject({framing: 'half', poseClass: 'unknown'});
    const close = half.filter(point => !/Hip/.test(point.name))
      .map(point => ({...point, x: (point.x - .5) * 1.35 + .5}));
    expect(engine.classifyPose({...standing, landmarks: close, front: true})).toMatchObject({framing: 'close', poseClass: 'unknown'});
    expect(engine.classifyPose({...standing, people: 0})).toBeNull();
    expect(engine.classifyPose({...standing, people: 2})).toBeNull();
    expect(engine.classifyPose({...standing, width: NaN})).toBeNull();
    expect(engine.jointAngle({x: 1, y: 1}, {x: 1, y: 1}, {x: 2, y: 2})).toBeNull();
  });

  it('preserves similarity under translation and uniform scaling and requires usable joints', () => {
    const moved = {...standing, landmarks: standing.landmarks.map(point => ({...point, x: .1 + .7 * point.x, y: .04 + .7 * point.y}))};
    expect(engine.comparePose(moved, standing, 'full', ['nose'])?.similarity).toBeCloseTo(100, 3);
    const corrupted = {...standing, landmarks: standing.landmarks.map(point => ({...point, confidence: NaN}))};
    expect(engine.comparePose(corrupted, standing, 'full', [])).toBeNull();
    expect(engine.comparePose(standing, {...standing, width: 0}, 'full', [])).toBeNull();
  });

  it('uses the scored mirror for the returned variant and respects artwork mirror restrictions', () => {
    const reflected = {...standing, landmarks: standing.landmarks.map(point => ({
      ...point, x: 1 - point.x,
      name: (point.name === 'nose' ? 'nose' : point.name.startsWith('left')
        ? point.name.replace('left', 'right') : point.name.replace('right', 'left')) as PoseJoint,
    }))};
    const current = engine.classifyPose(reflected)!;
    expect(engine.rankPoses(current, [tallCandidate], options)[0]).toMatchObject({id: 'standing', mirror: true, mode: 'geometry'});
    expect(engine.rankPoses(current, [{...tallCandidate, mirrorAllowed: false}], options)[0]?.mirror).toBe(false);
  });

  it('honors style, scene, posture override and crop before sorting candidate scores', () => {
    const current = engine.classifyPose(standing)!;
    const girl = {...tallCandidate, id: 'female', style: 'feminine'} as const;
    const sits = {...tallCandidate, id: 'sitting', poseClass: 'sitting'} as const;
    const mirror = {...tallCandidate, id: 'mirror', scenes: ['mirror']} as const;
    const cropped = {...tallCandidate, id: 'cropped', placement: {...tallCandidate.placement, x: .18}};
    const candidates = [tallCandidate, girl, sits, mirror, cropped];
    expect(engine.rankPoses(current, candidates, {...options, style: 'feminine'}).map(item => item.id)).toEqual(['female']);
    expect(engine.rankPoses(current, candidates, {...options, mode: 'sitting'}).map(item => item.id)).toEqual(['sitting']);
    expect(engine.rankPoses(current, candidates, {...options, mirrorScene: true}).map(item => item.id)).toEqual(['mirror']);
    expect(engine.rankPoses({...current, poseClass: 'unknown'}, candidates, options)).toHaveLength(0);
  });

  it('renormalizes missing geometry, removes duplicate families and sorts tied scores by ID', () => {
    const current = engine.classifyPose(standing)!;
    const variants = [
      {...tallCandidate, id: 'b', artwork: undefined, family: 'similar'},
      {...tallCandidate, id: 'a', artwork: undefined, family: 'similar'},
      {...tallCandidate, id: 'c', artwork: undefined},
      tallCandidate,
    ];
    const ranking = engine.rankPoses(current, variants, options);
    expect(ranking.map(item => item.id)).toEqual(['standing', 'a', 'c']);
    expect(ranking[1]).toMatchObject({mode: 'category', coverage: 0});
    expect(ranking.every(item => item.score >= 0 && item.score <= 100)).toBe(true);
    expect(engine.rankPoses(current, variants.slice().reverse(), options)).toEqual(ranking);
  });
});

describe('bundled smart pose templates', () => {
  for (const dir of ['src', 'apps/BFCamExpo/src']) {
    it(`resolves each template to the exact displayed PNG in ${dir}`, () => {
      const silhouetteDir = join(process.cwd(), dir, 'silhouettes');
      const refs = readFileSync(join(silhouetteDir, 'referencePoses.ts'), 'utf8');
      const art = readFileSync(join(silhouetteDir, 'redrawnPoseArtwork.ts'), 'utf8');
      const ids = new Set<string>();
      for (const template of smartPoseTemplates) {
        const id = template.id;
        expect(ids.has(id)).toBe(false);
        ids.add(id);
        const catalog = dir === 'src' ? androidCatalog : iosCatalog;
        expect(catalog.some(item => item.id === id && item.category === '人物')).toBe(true);
        const source = new RegExp(`'${id}': require\\('\\.\\./([^']+)'\\)`).exec(art)?.[1]
          ?? new RegExp(`pose\\('${id}',[^\\n]+?require\\('\\.\\./([^']+)'\\)`).exec(refs)?.[1];
        expect(source).toBeDefined();
        const png = readFileSync(join(process.cwd(), dir, source!));
        expect(png.toString('ascii', 12, 16)).toBe('IHDR');
        expect(createHash('sha256').update(png).digest('hex')).toBe(template.assetSha256);
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([template.width, template.height]);
        const names = template.joints?.map(([name]) => name) ?? [];
        expect(new Set(names).size).toBe(names.length);
        for (const [joint, x, y] of template.joints ?? []) {
          expect(android.poseJointNames).toContain(joint);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1);
        }
        expect((template.required ?? []).every(name => names.includes(name))).toBe(true);
      }
    });
  }

  it('keeps both standalone camera projects on the same templates and recommendation logic', () => {
    for (const path of ['silhouettes/smartPoseTemplates.ts', 'utils/smartPoseRecommendation.ts', 'hooks/useSmartPoseGuide.ts']) {
      expect(readFileSync(join(process.cwd(), 'src', path), 'utf8'))
        .toBe(readFileSync(join(process.cwd(), 'apps/BFCamExpo/src', path), 'utf8'));
    }
  });
});

describe.each([['Android', useAndroidGuide], ['iOS', useIOSGuide]] as const)('%s recommendation lifecycle', (_, useGuide) => {
  it('keeps cards through slow frames, one dropout and brief reclassification, then expires them', async () => {
    jest.useFakeTimers();
    (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
    let control!: ReturnType<typeof useGuide>;
    let tree: ReactTestRenderer | undefined;
    function Probe() {
      const [style, setStyle] = React.useState<'any' | 'masculine' | 'feminine'>('any');
      control = useGuide({available: true, session: 'camera', target: {x: .5, y: .55}, style, setStyle});
      return null;
    }
    try {
      await act(async () => { tree = create(React.createElement(Probe)); });
      expect(control.active).toBe(false);
      await act(async () => { control.setExpanded(true); });
      const capture = async (advance: number, observation: PoseObservation = standing, delay = 0) => {
        await act(async () => {
          jest.advanceTimersByTime(advance);
          control.observe({...observation, capturedAt: analysisNow() - delay});
        });
      };
      await capture(0);
      await capture(200);
      expect(control.choices).toHaveLength(0);
      await capture(200);
      expect(control.choices.length).toBeGreaterThan(0);
      expect(control.choices.length).toBeLessThanOrEqual(3);
      const cards = () => control.choices.map(choice => [choice.id, choice.mirror]);
      const initial = cards();
      // The next capture starts 400 ms later, then inference takes 220 ms.
      await act(async () => { jest.advanceTimersByTime(610); });
      expect(cards()).toEqual(initial);
      await capture(10, standing, 220);
      await capture(400, {...standing, people: 0, landmarks: []}, 220);
      expect(cards()).toEqual(initial);
      await capture(400, standing, 220);
      // Close-up screen recording: face still present, shoulders briefly lost.
      await capture(400, {...standing, landmarks: []}, 220);
      await capture(400, {...standing, landmarks: []}, 220);
      expect(cards()).toEqual(initial);
      await capture(400, standing, 220);
      await capture(400, seated, 220);
      expect(cards()).toEqual(initial);
      await capture(400, standing, 220);
      expect(cards()).toEqual(initial);
      await act(async () => { control.setStyle('feminine'); });
      expect(control.choices.every(choice => /^(ref-final-(11|14|25))$|^full-body$/.test(choice.id))).toBe(true);
      await capture(900, standing, 550); // stale frames cannot renew the display
      await act(async () => { jest.advanceTimersByTime(679); });
      expect(control.state).toBe('ready');
      await act(async () => { jest.advanceTimersByTime(1); });
      expect(control.choices).toHaveLength(0);
      expect(control.state).toBe('waiting');
      await capture(400);
      await capture(400);
      await capture(400);
      expect(control.state).toBe('ready');
      // A real change gets three samples without a blank row in between.
      for (let i = 0; i < 3; i++) {
        await capture(i === 0 ? 700 : 400, seated, 300);
        expect(control.state).toBe('ready');
      }
      await capture(400, {...standing, people: 0});
      await capture(400, {...standing, people: 0});
      expect(control.state).toBe('empty');
      expect(cards()).toHaveLength(0);
      await capture(400);
      await capture(400);
      await capture(400);
      await act(async () => { control.setExpanded(false); });
      expect(cards()).toHaveLength(0);
      expect(control.state).toBe('waiting');
    } finally {
      await act(async () => { tree?.unmount(); });
      jest.runAllTicks();
      const remainingTimers = jest.getTimerCount();
      jest.useRealTimers();
      expect(remainingTimers).toBe(0);
    }
  });
});

describe.each([['Android', androidDisplay], ['iOS', iosDisplay]] as const)('%s recommendation display', (_, createDisplay) => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('keeps green and the badge together across 400 ms sampling and delayed face results', () => {
    const publish = jest.fn();
    const display = createDisplay(publish);
    const score = {total: 87, hint: '構圖穩定，可以拍攝。', position: 39, size: 23, safety: 25};
    for (let i = 0; i < 20; ++i) {
      const capturedAt = analysisNow();
      jest.advanceTimersByTime(260);
      display.observe(i % 5 === 4 ? null : score, capturedAt);
      jest.advanceTimersByTime(140);
      expect(publish).not.toHaveBeenCalledWith(null);
      expect(alignmentFromFramingHint(publish.mock.lastCall![0].hint)?.direction).toBe('aligned');
    }
    jest.advanceTimersByTime(699);
    expect(publish).toHaveBeenLastCalledWith(score);
    jest.advanceTimersByTime(1);
    expect(publish).toHaveBeenLastCalledWith(null);
  });

  it('clears the score after two distinct consecutive missed frames', () => {
    const publish = jest.fn();
    const display = createDisplay(publish);
    const score = {total: 95, hint: '構圖穩定，可以拍攝。', position: 45, size: 25, safety: 25};
    display.observe(score, analysisNow());
    for (const frame of [null, score, null]) {
      jest.advanceTimersByTime(300);
      display.observe(frame, analysisNow());
      display.observe(frame, analysisNow());
      expect(publish).toHaveBeenLastCalledWith(score);
    }
    jest.advanceTimersByTime(300);
    display.observe(null, analysisNow());
    display.observe(score, analysisNow() - 100);
    expect(publish).toHaveBeenLastCalledWith(null);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('updates a real direction change immediately and discards history on reset', () => {
    const publish = jest.fn();
    const display = createDisplay(publish);
    const score = {total: 85, hint: '構圖穩定，可以拍攝。', position: 38, size: 22, safety: 25};
    display.observe(score, analysisNow());
    jest.advanceTimersByTime(400);
    display.observe({...score, hint: '再靠近人物一點。'}, analysisNow());
    expect(alignmentFromFramingHint(publish.mock.lastCall![0].hint)?.direction).toBe('closer');
    display.clear();
    expect(publish).toHaveBeenLastCalledWith(null);
    expect(jest.getTimerCount()).toBe(0);
  });
});
