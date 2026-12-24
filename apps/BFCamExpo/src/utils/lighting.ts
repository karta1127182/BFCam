// Native packet: scene, background, left and right cheek. Each region holds
// 64 histogram counts followed by dark count, highlight count and luma sum.
const size = 67;
type PortraitLight = 'lightLeft' | 'lightRight' | 'frontLight';
export type Lighting = PortraitLight | 'unknown' | 'bright' | 'dark' | 'backlight' | 'uneven' | 'group' | 'contrast' | 'good'
  | 'dim' | 'glare' | 'faceDark' | 'faceBright' | 'upperShadow' | 'lowerShadow' | 'unavailable';

export function histogram(data: number[], offset = 0) {
  let count = 0;
  for (let i = 0; i < 64; i++) count += data[offset + i];
  const quantile = (fraction: number) => {
    let total = 0;
    for (let i = 0; i < 64; i++) {
      total += data[offset + i];
      if (total >= fraction * count) return (i + .5) / 64;
    }
    return 0;
  };
  const divisor = Math.max(1, count);
  return {count, p10: quantile(.1), p50: quantile(.5), p90: quantile(.9), p95: quantile(.95),
    dark: data[offset + 64] / divisor, bright: data[offset + 65] / divisor, mean: data[offset + 66] / divisor};
}

export function classify(data: number[], previous: Lighting = 'unknown', quality = 1): Lighting {
  if (quality < .55 || data.length !== size * 4 || data.some(n => !Number.isFinite(n) || n < 0)) return 'unknown';
  const scene = histogram(data);
  if (scene.count < 300) return 'unknown';
  const dark = scene.p50 < (previous === 'dark' ? .30 : .25) && scene.dark > .25;
  const bright = scene.p50 > (previous === 'bright' ? .70 : .75) && scene.bright > .12;
  const left = histogram(data, size * 2);
  const right = histogram(data, size * 3);
  const portrait = left.count + right.count > 0;
  if (portrait) {
    if (Math.min(left.count, right.count) < 150) return 'unknown';
    const background = histogram(data, size);
    const face = histogram(data.slice(size * 2, size * 3).map((n,i) => n + data[size * 3 + i]));
    const loss = face.dark >= .10 || face.p10 <= .12;
    if (face.bright > .12 && face.p50 > .75) return 'faceBright';
    if (loss && background.count >= .15 * scene.count && background.p50 - face.p50 >= .23 &&
        (background.p90 >= .88 || background.bright >= .10)) return 'backlight';
    if (loss && dark) return 'faceDark';
    const delta = Math.abs(left.p50 - right.p50);
    const shadow = left.p50 < right.p50 ? left : right;
    if (delta >= .16 && delta >= .35 * Math.max(.15, (left.p50 + right.p50)/2) &&
        (shadow.p10 <= .18 || shadow.dark >= .12)) return 'uneven';
    if (loss && background.count >= .15 * scene.count && background.p50 >= .55 && background.p50 - face.p50 >= .15 &&
        face.dark >= .10 && face.p90 - face.p10 < .25) return 'faceDark';
    if (loss || face.bright > .12) return 'unknown';
  }
  if (scene.dark > .20 && scene.bright > .12) return 'contrast';
  if (!portrait && dark) return 'dark';
  if (!portrait && bright) return 'bright';
  // Offer a gentler suggestion when shadows or highlights dominate before clipping.
  if (!portrait && scene.p50 < (previous === 'dim' ? .32 : .27) && scene.p10 < .15 && scene.p90 < .55) return 'dim';
  if (!portrait && scene.p50 > (previous === 'glare' ? .68 : .73) && scene.p90 > .88 && scene.p10 > .45) return 'glare';
  // Some Android cameras omit the Y range. Confirm only when the central
  // 80% of samples are safely inside both full and limited ranges.
  const reliable = quality >= .75 || (quality >= .70 && scene.p10 > .15 && scene.p90 < .88);
  return reliable && scene.dark < .1 && scene.bright < .05 && scene.p50 > .25 && scene.p50 < .75
    ? 'good' : 'unknown';
}

export function createGuide() {
  let last = -Infinity;
  let start = 0;
  let changed = -Infinity;
  let since = 0;
  let streak = 0;
  let stable: Lighting = 'unknown';
  let candidate: Lighting = 'unknown';
  let average: number[] = [];
  let centerX = 0;
  let centerY = 0;
  return (bins: number[], now: number, quality = 1, x = 0, y = 0, conflict = false, localShadow?: VerticalShadow, direction?: PortraitLight): Lighting => {
    const dt = now - last;
    if (dt <= 0) return stable;
    const moved = Math.hypot(x - centerX, y - centerY) > .15;
    centerX = x;
    centerY = y;
    if (dt > 700 || bins.length !== 268 || moved) {
      start = now;
      changed = -Infinity;
      stable = candidate = 'unknown';
      streak = 0;
      average = [];
    }
    if (bins.length !== 268) return 'unknown';
    last = now;
    const alpha = 1 - Math.exp(-dt / 220);
    // Never blend cheek statistics into a scene after the person leaves.
    const hasFace = (values: number[]) => values.slice(134,198).some(n => n > 0);
    if (average.length && hasFace(average) !== hasFace(bins)) {
      average = [];
      stable = candidate = 'unknown';
      streak = 0;
    }
    average = average.length ? bins.map((n,i) => average[i] + alpha * (n - average[i])) : bins;
    let next = classify(average, stable, quality);
    // Require current patch evidence as well as the smoothed exposure check.
    if (direction && (next === 'good' || (next === 'uneven' && direction !== 'frontLight'))) next = direction;
    if (quality >= .55 && localShadow && next !== 'backlight' && next !== 'faceBright' && next !== 'faceDark') {
      next = localShadow;
    }
    if (quality >= .55 && conflict) next = 'group';
    // Drop old directional instructions immediately while a new reading settles.
    if ((stable === 'lightLeft' || stable === 'lightRight' || stable === 'frontLight') && stable !== next) {
      stable = 'unknown';
    }
    if (next !== candidate || !streak) {
      since = now;
      candidate = next;
      streak = 0;
    }
    streak++;
    if (now - start >= 400 && candidate !== stable && streak >= 3 && now - since >= (candidate === 'unknown' ? 600 : 400) &&
        (candidate === 'unknown' || now - changed >= 600)) {
      stable = candidate;
      if (stable !== 'unknown') changed = now;
    }
    return stable;
  };
}

export type MeterPoint = {x: number; y: number};
type VerticalShadow = 'upperShadow' | 'lowerShadow';
type Candidate = MeterPoint & {width: number; height: number; cheeks: number[]; direction?: PortraitLight; localShadow?: VerticalShadow};

// Each native region contains 22 triples of unsigned 16-bit counts and the luma sum.
function unpack(packet: number[], offset: number) {
  const bins: number[] = [];
  for (let i = offset; i < offset + 22; i++) {
    const packed = packet[i];
    bins.push(packed % 65536, Math.floor(packed / 65536) % 65536, Math.floor(packed / 4294967296));
  }
  bins.push(packet[offset + 22]);
  return bins;
}

export function decodeLighting(packet: number[], mirror: boolean) {
  if (packet.length < 51 || packet.length > 375 || (packet.length - 51) % 54 !== 0 ||
      packet.some(value => !Number.isFinite(value))) return null;
  const [quality, heat, duration, age, timestamp] = packet;
  if (quality < 0 || quality > 1 || age < 0 || age > 700 || duration < 0) return null;
  const scene = [...unpack(packet, 5), ...unpack(packet, 28)];
  const background = histogram(scene, size);
  const faces: Candidate[] = [];
  for (let i = 51; i < packet.length; i += 54) {
    const x = mirror ? 1 - packet[i] : packet[i];
    const y = packet[i+1];
    if (x < 0 || x > 1 || y < 0 || y > 1) continue;
    const cheeks = [...unpack(packet, i+4), ...unpack(packet, i+27)];
    const left = histogram(cheeks);
    const right = histogram(cheeks, size);
    // Suppress partial or strongly mixed regions, e.g. hair or a hand crossing one cheek.
    if ([left, right].some(side => side.count < 250 || side.p90 - side.p10 > .65)) continue;
    // Require the same shadow across adjacent patches on both cheeks.
    const [upperLeft, lowerLeft, upperRight, lowerRight] = packet.slice(i+50, i+54);
    const leftDelta = upperLeft - lowerLeft;
    const rightDelta = upperRight - lowerRight;
    const consistent = Math.sign(leftDelta) === Math.sign(rightDelta) &&
      Math.min(Math.abs(leftDelta), Math.abs(rightDelta)) >= .18 &&
      Math.min(upperLeft + upperRight, lowerLeft + lowerRight) / 2 <= .18;
    const localShadow = consistent ? (leftDelta < 0 ? 'upperShadow' : 'lowerShadow') : undefined;
    // These are preview coordinates. iOS mirrors the buffer natively, Android mirrors here.
    // Patch agreement reduces false turns from partial shadows or a face at an angle.
    const upper = upperLeft - upperRight;
    const lower = lowerLeft - lowerRight;
    const delta = left.p50 - right.p50;
    const patches = [upperLeft, lowerLeft, upperRight, lowerRight];
    let direction: PortraitLight | undefined;
    if (quality >= .70 && patches.every(v => v >= 0 && v <= 1) &&
        Math.max(left.bright, right.bright) < .08 && Math.max(left.dark, right.dark) < .10) {
      if (Math.abs(delta) >= .16 && Math.min(upper * Math.sign(delta), lower * Math.sign(delta)) >= .12) {
        direction = (delta > 0) !== mirror ? 'lightLeft' : 'lightRight';
      } else if (Math.abs(delta) <= .06 && Math.min(...patches) >= .32 && Math.max(...patches) <= .78 &&
          Math.max(...patches) - Math.min(...patches) <= .10 &&
          Math.min(left.p10, right.p10) > .18 && Math.max(left.p90, right.p90) < .90 &&
          background.count >= 150 && background.p50 <= Math.min(left.p50, right.p50) + .12) {
        direction = 'frontLight';
      }
    }
    faces.push({x, y, direction, width: packet[i+2], height: packet[i+3], cheeks, localShadow});
  }
  return {quality, heat, duration, age, timestamp, scene, faces};
}

const distance = (a: MeterPoint, b: MeterPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const center = {x: .5, y: .5};

// Native metering already handles ordinary lighting. Correct only persistent
// extremes on the tracked face, one bounded step at a time.
export function createFaceExposure(publish: (steps: number) => void, limit = 3, lamp?: (level: 0 | 1 | 2 | 3) => void, target: 1 | 2 | 3 = 1) {
  let lit: 0 | 1 | 2 | 3 = 0;
  let blocked = false;
  let darkSince = Infinity;
  let settleUntil = -Infinity;
  let brightFrames = 0;
  function switchLamp(on: 0 | 1 | 2 | 3, time: number) {
    lit = on;
    lamp?.(on);
    if (steps) publish(0);
    steps = previous = brightFrames = 0;
    darkSince = Infinity;
    settleUntil = time + 800;
  }
  let steps = 0;
  let previous = 0;
  let lastChange = -Infinity;
  let lastFace = -Infinity;
  const reset = () => {
    if (steps) publish(0);
    blocked = false;
    if (lit) lamp?.(0);
    lit = 0;
    brightFrames = 0;
    darkSince = Infinity;
    settleUntil = -Infinity;
    steps = previous = 0;
    lastChange = lastFace = -Infinity;
  };
  function setLampLevel(level: 1 | 2 | 3) {
    if (target === level) return;
    target = level;
    // A user selection changes the live LED without restarting face tracking.
    // An unlit lamp still requires a reliably dark face.
    if (lit && lit !== level) switchLamp(level, lastFace);
  }
  function observe(cheeks: number[] | undefined, time: number, quality: number) {
    if (!cheeks || quality < .65) {
      previous = 0;
      darkSince = Infinity;
      brightFrames = 0;
      if (time - lastFace >= 700) reset();
      return;
    }
    if (time <= lastFace) return;
    if (time - lastFace > 700) reset();
    lastFace = time;
    const left = histogram(cheeks);
    const right = histogram(cheeks, size);
    const mid = (left.p50 + right.p50) / 2;
    const dark = mid < .33 && Math.max(left.p50, right.p50) < .46;
    const bright = mid > .72 || (mid > .62 && Math.max(left.bright, right.bright) > .15);
    if (time < settleUntil) return;
    // After clipping, suppress upward lamp changes for the rest of this face track.
    if (lamp) {
      if (!blocked && !lit && dark) {
        darkSince = Math.min(darkSince, time);
        if (time - darkSince >= 400) switchLamp(target, time);
        previous = 0;
        return;
      }
      darkSince = Infinity;
      brightFrames = lit && bright ? brightFrames + 1 : 0;
      if (brightFrames >= 2) {
        blocked = true;
        switchLamp(lit === 3 ? 2 : lit === 2 ? 1 : 0, time);
        return;
      }
      if (brightFrames) return;
    }
    const direction = bright ? -1 : dark ? 1 :
      steps > 0 && mid > .55 ? -1 : steps < 0 && mid < .46 ? 1 : 0;
    if (direction && previous === direction && time - lastChange >= 600) {
      const next = Math.max(-limit, Math.min(limit, steps + direction));
      if (next !== steps) publish(next);
      steps = next;
      lastChange = time;
      previous = 0;
    } else previous = direction;
  }
  return {observe, reset, setLampLevel};
}

export function createLightingTracker(tap?: MeterPoint, exposure?: ReturnType<typeof createFaceExposure>) {
  let guide = createGuide();
  let previous: Candidate | undefined;
  let pending: Candidate | undefined;
  let since = 0;
  let last = -Infinity;
  let pinned = tap;
  return (frame: NonNullable<ReturnType<typeof decodeLighting>>): Lighting => {
    const {timestamp, faces, scene, quality} = frame;
    if (timestamp <= last) return 'unknown';
    if (timestamp - last > 700) {
      previous = pending = undefined;
      guide = createGuide();
    }
    last = timestamp;
    const target = pinned ?? center;
    const hits = pinned ? faces.filter(face => Math.abs(face.x - target.x) <= face.width/2 &&
      Math.abs(face.y - target.y) <= face.height/2) : [];
    const rank = (face: Candidate) => hits.length ? -distance(face, target)
      : face.width * face.height * (1 - distance(face, center));
    const choices = hits.length ? hits : faces;
    let best = choices.reduce<Candidate | undefined>((a,b) => !a || rank(b) > rank(a) ? b : a, undefined);
    if (previous && best && distance(previous, best) > .15) {
      if (!pending || distance(pending, best) > .12) {
        pending = best;
        since = timestamp;
      }
      if (timestamp - since < 500) {
        const current = previous;
        best = faces.find(face => distance(current, face) < .12);
        if (!best) {
          exposure?.observe(undefined, timestamp, quality);
          return 'unknown';
        }
      } else {
        exposure?.reset();
        guide = createGuide();
        pending = undefined;
      }
    } else {
      pending = undefined;
    }
    exposure?.observe(best?.cheeks, timestamp, quality);
    previous = best;
    if (hits.length && best) pinned = best;
    if (!best) return guide([...scene, ...Array(134).fill(0)], timestamp, quality);
    const portraits = faces.map(face => classify([...scene, ...face.cheeks], 'unknown', quality));
    const conflict = portraits.some(status => status === 'backlight' || status === 'faceDark' || status === 'faceBright') &&
      portraits.some(status => status !== portraits[0]);
    return guide([...scene, ...best.cheeks], timestamp, quality, best.x, best.y, conflict, best.localShadow, best.direction);
  };
}

export function createLightingRate() {
  const delays = [200, 350, 1000];
  let level = 0;
  let windowStart = 0;
  let recovered = 0;
  let slow = 0;
  return (now: number, duration: number, heat: number) => {
    if (heat >= 4) return 0;
    if (heat >= 3) level = 2;
    if (duration > 100 || heat >= 3) {
      recovered = 0;
      slow++;
    } else if (!recovered) recovered = now;
    if (!windowStart) windowStart = now;
    if (now - windowStart >= 2000) {
      if (slow && level < 2) level++;
      windowStart = now;
      slow = 0;
    }
    if (level && recovered && now - recovered >= 5000) {
      level--;
      recovered = now;
    }
    return delays[level];
  };
}
