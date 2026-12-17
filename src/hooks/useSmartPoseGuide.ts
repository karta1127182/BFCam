import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {poseCatalog, type SilhouetteCatalogItem} from '../silhouettes/catalog';
import {smartPoseTemplates} from '../silhouettes/smartPoseTemplates';
import {analysisNow, compositionResultTtl} from '../utils/compositionAnalysis';
import {compositionPlacementForPose} from '../utils/posePlacement';
import {
  classifyPose, comparePose, rankPoses,
  type ClassifiedPose, type PoseCandidate, type PoseMode, type PoseObservation,
  type PoseRecommendation, type PoseStyle,
} from '../utils/smartPoseRecommendation';

export const smartPoseRecommendationsEnabled = true;

type Id = SilhouetteCatalogItem['id'];
type Placement = {x: number; y: number; scale?: number};
type State = 'waiting' | 'empty' | 'group' | 'low' | 'paused' | 'ready';
type Reading = {state: State; pose: ClassifiedPose | null};
type Choice = PoseRecommendation<Id>;
const empty: Reading = {state: 'waiting', pose: null};
// Eligibility comes from the inspected template list; the manual picker keeps its own filters.
const byId = new Map(poseCatalog.filter(item => item.category === '人物').map(item => [item.id, item]));
const library = smartPoseTemplates.flatMap(template => {
  const pose = byId.get(template.id as Id);
  if (!pose) return [];
  const artwork = template.joints ? {
    width: template.width, height: template.height,
    landmarks: template.joints.map(([name, x, y]) => ({name, x, y, confidence: 1})),
  } : undefined;
  return [{...template, pose, artwork, required: template.required ?? [], mirrorAllowed: template.mirrorAllowed !== false}];
});

type Stable = {pose: ClassifiedPose; count: number; since: number};
function sameSubject(a: ClassifiedPose, b: ClassifiedPose) {
  return a.front === b.front && Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < .15 &&
    Math.max(a.span, b.span) / Math.min(a.span, b.span) < 1.55;
}

function useStableReading(active: boolean, session: string) {
  const [reading, setReading] = useState<Reading>(empty);
  const candidate = useRef<Stable | null>(null);
  const latestReading = useRef<Reading>(empty);
  const latestCapture = useRef(-Infinity);
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const display = useCallback((value: Reading) => {
    const previous = latestReading.current;
    if (previous.state === value.state && previous.pose === value.pose) return;
    latestReading.current = value;
    setReading(value);
  }, []);

  const reset = useCallback((state: State = 'waiting') => {
    clearTimeout(expiry.current);
    candidate.current = null;
    display({state, pose: null});
  }, [display]);

  useLayoutEffect(() => {
    latestCapture.current = -Infinity;
    reset();
    return () => clearTimeout(expiry.current);
  }, [active, reset, session]);

  const observe = useCallback((input: PoseObservation) => {
    if (!active || input.capturedAt <= latestCapture.current) return;
    const remaining = compositionResultTtl - (analysisNow() - input.capturedAt);
    if (!Number.isFinite(remaining) || remaining <= 0 || remaining > compositionResultTtl) return;
    latestCapture.current = input.capturedAt;
    if (input.people === 0 || (input.people ?? 0) > 1) {
      reset(input.people === 0 ? 'empty' : 'group');
      return;
    }
    const pose = classifyPose(input);
    if (!pose) {
      reset(input.landmarks.length || input.people === 1 ? 'low' : 'empty');
      return;
    }

    const accepted = candidate.current;
    const same = accepted && sameSubject(accepted.pose, pose) &&
      accepted.pose.poseClass === pose.poseClass && accepted.pose.framing === pose.framing &&
      input.capturedAt - accepted.pose.capturedAt <= 850;
    const gap = same ? input.capturedAt - accepted.pose.capturedAt : Infinity;
    const alpha = 1 - Math.exp(-gap / 200);
    const smoothed = same && gap <= compositionResultTtl ? {
      ...pose,
      landmarks: pose.landmarks.map(point => {
        const previous = accepted.pose.landmarks.find(joint => joint.name === point.name && joint.confidence >= .6);
        return previous ? {...point, x: previous.x + alpha * (point.x - previous.x), y: previous.y + alpha * (point.y - previous.y)} : point;
      }),
    } : pose;
    const next = same ? {pose: smoothed, count: accepted.count + 1, since: accepted.since}
      : {pose, count: 1, since: input.capturedAt};
    candidate.current = next;
    clearTimeout(expiry.current);
    expiry.current = setTimeout(() => {
      // Discard the displayed recommendations at TTL. A later sample will
      // restart classification if it missed the allowed interval.
      if (latestReading.current.state !== 'paused') display(empty);
    }, Math.ceil(remaining));
    if (next.count >= 3 && input.capturedAt - next.since >= 300) display({state: 'ready', pose: next.pose});
    else if (!same || latestReading.current.state !== 'ready') display(empty);
  }, [active, display, reset]);

  return {reading, observe, unavailable: reset};
}

function useSteadyOrder(next: Choice[], filter: string) {
  const [shown, setShown] = useState<{filter: string; choices: Choice[]}>({filter, choices: []});
  const switchAt = useRef(-Infinity);
  const pending = useRef<{id: string; since: number} | undefined>(undefined);
  useEffect(() => {
    const now = analysisNow();
    const current = shown.choices[0];
    const incoming = next[0];
    const currentRank = current && next.find(item => item.id === current.id && item.mirror === current.mirror);
    const assign = (choices: Choice[]) => {
      pending.current = undefined;
      switchAt.current = now;
      setShown({filter, choices});
    };
    if (filter !== shown.filter || !currentRank || !incoming) {
      if (next.length || shown.choices.length || filter !== shown.filter) assign(next);
      return;
    }
    if (incoming.id === currentRank.id && incoming.mirror === currentRank.mirror) {
      pending.current = undefined;
      const sameOrder = shown.choices.length === next.length && shown.choices.every((item, index) =>
        item.id === next[index].id && item.mirror === next[index].mirror && item.mode === next[index].mode);
      if (!sameOrder) setShown({filter, choices: next});
      return;
    }
    const challenger = `${incoming.id}:${incoming.mirror}`;
    if (incoming.score - currentRank.score < 8) {
      pending.current = undefined;
      return;
    }
    if (pending.current?.id !== challenger) pending.current = {id: challenger, since: now};
    if (now - pending.current.since >= 500 && now - switchAt.current >= 1500) assign(next);
  }, [filter, next, shown]);

  if (!next.length || shown.filter !== filter || shown.choices.length === 0) return next;
  const eligible = new Map(next.map(item => [`${item.id}:${item.mirror}`, item]));
  const stable = shown.choices.flatMap(item => {
    const value = eligible.get(`${item.id}:${item.mirror}`);
    if (!value) return [];
    eligible.delete(`${item.id}:${item.mirror}`);
    return [value];
  });
  return [...stable, ...eligible.values()];
}

export function useSmartPoseGuide({
  available, session, target, style, setStyle,
}: {
  available: boolean; session: string; target: Placement; style: PoseStyle; setStyle: (value: PoseStyle) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<PoseMode>('auto');
  const [mirrorScene, setMirrorScene] = useState(false);
  const [batch, setBatch] = useState(0);
  const active = smartPoseRecommendationsEnabled && available && expanded;
  useEffect(() => {
    if (!available) setExpanded(false);
  }, [available]);
  const {reading, observe, unavailable} = useStableReading(active, session);
  const {x, y, scale = 1} = target;
  const candidates = useMemo(() => library.map(({pose, ...entry}): PoseCandidate<Id> => {
    const sized = {...pose, width: pose.width * scale, height: pose.height * scale};
    const anchor = compositionPlacementForPose(pose, {x, y});
    return {...entry, id: pose.id, placement: {...anchor, width: sized.width, height: sized.height}};
  }), [scale, x, y]);
  const current = active ? reading.pose : null;
  const ranked = useMemo(() => current ? rankPoses(current, candidates, {
    style, mode, mirrorScene, target: {x, y},
  }) : [], [candidates, current, mirrorScene, mode, style, x, y]);
  const filter = `${session}/${style}/${mode}/${mirrorScene}/${x}/${y}/${scale}/${current?.framing}/${current?.poseClass}`;
  const choices = useSteadyOrder(ranked, filter);
  useEffect(() => setBatch(0), [filter]);
  const page = Math.min(batch, Math.max(0, Math.ceil(choices.length / 3) - 1));

  return {
    active, expanded, setExpanded, style, setStyle, mode, setMode, mirrorScene, setMirrorScene,
    observe, unavailable, state: reading.state,
    choices: choices.slice(page * 3, page * 3 + 3).flatMap(choice => {
      const pose = byId.get(choice.id);
      return pose ? [{...choice, label: pose.name}] : [];
    }),
    canAdvance: (page + 1) * 3 < choices.length,
    nextBatch: () => setBatch(page + 1),
  };
}

export type SmartPoseGuide = ReturnType<typeof useSmartPoseGuide>;

export function useSelectedSmartPoseMatch(id: Id | null, session: string, mirror: boolean, rotation: number) {
  const template = library.find(entry => entry.pose.id === id);
  const [aligned, setAligned] = useState(false);
  const latest = useRef<{capturedAt: number; since: number; aligned: boolean} | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reset = useCallback(() => {
    clearTimeout(timer.current);
    latest.current = null;
    setAligned(false);
  }, []);
  useLayoutEffect(() => {
    reset();
    return () => clearTimeout(timer.current);
  }, [id, mirror, reset, rotation, session]);
  const observe = useCallback((input: PoseObservation) => {
    if (!template?.artwork || input.capturedAt <= (latest.current?.capturedAt ?? -Infinity)) return;
    const remaining = compositionResultTtl - (analysisNow() - input.capturedAt);
    const live = classifyPose(input);
    const match = live && template.framing.includes(live.framing)
      ? comparePose(live, template.artwork, live.framing, template.required, mirror, rotation) : null;
    const previous = latest.current;
    if (!match || !Number.isFinite(remaining) || remaining <= 0 || remaining > compositionResultTtl ||
      match.similarity < (previous?.aligned ? 78 : 85)) {
      reset();
      return;
    }
    const continuous = previous && input.capturedAt - previous.capturedAt <= compositionResultTtl;
    const since = continuous ? previous.since : input.capturedAt;
    const next = input.capturedAt - since >= 400;
    latest.current = {capturedAt: input.capturedAt, since, aligned: next};
    setAligned(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(reset, Math.ceil(remaining));
  }, [mirror, reset, rotation, template]);
  return {canMeasure: Boolean(template?.artwork), aligned: Boolean(id && aligned), observe, reset};
}
