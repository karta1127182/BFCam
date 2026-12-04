const LIMIT = 20;
const digestPattern = /^[a-f0-9]{64}$/;

function matchesCode(expected, received) {
  if (typeof expected !== 'string' || expected.length < 24 ||
      typeof received !== 'string' || expected.length !== received.length) return false;
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  }
  return difference === 0;
}

function json(data, status = 200) {
  return Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});
}

export default {
  async fetch(request, env) {
    const route = new URL(request.url).pathname;
    if (request.method !== 'POST' || !['/v1/usage', '/v1/redeem'].includes(route)) {
      return json({error: 'not_found'}, 404);
    }
    const device = request.headers.get('X-BFCam-Device');
    if (!digestPattern.test(device ?? '')) return json({error: 'invalid_device'}, 400);

    let body;
    try {
      if (!request.body) return json({error: 'invalid_request'}, 400);
      const reader = request.body.getReader();
      const bytes = new Uint8Array(2500);
      let length = 0;
      try {
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          if (length + value.length > bytes.length) {
            await reader.cancel();
            return json({error: 'request_too_large'}, 413);
          }
          bytes.set(value, length);
          length += value.length;
        }
      } finally {
        reader.releaseLock();
      }
      body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
    } catch {
      return json({error: 'invalid_request'}, 400);
    }

    const db = env.TRIAL_DB;
    try {
      if (route === '/v1/redeem') {
        if (!matchesCode(env.BFCAM_TEST_CODE, body?.code)) return json({error: 'invalid_code'}, 403);
        await db.prepare('INSERT OR IGNORE INTO trial_unlocks (device_id) VALUES (?)').bind(device).run();
      } else {
        const ids = body?.photoIds;
        if (!Array.isArray(ids) || ids.length > LIMIT ||
            ids.some(id => typeof id !== 'string' || !digestPattern.test(id))) {
          return json({error: 'invalid_photos'}, 400);
        }
        if (ids.length) {
          await db.batch([...new Set(ids)].map(id => db.prepare(
            'INSERT OR IGNORE INTO trial_exports (device_id, photo_id) SELECT ?, ? ' +
            'WHERE (SELECT COUNT(*) FROM trial_exports WHERE device_id = ?) < ? ' +
            'AND NOT EXISTS (SELECT 1 FROM trial_unlocks WHERE device_id = ?)',
          ).bind(device, id, device, LIMIT, device)));
        }
      }
      const state = await db.prepare(
        'SELECT (SELECT COUNT(*) FROM trial_exports WHERE device_id = ?) AS used, ' +
        'EXISTS (SELECT 1 FROM trial_unlocks WHERE device_id = ?) AS unlocked',
      ).bind(device, device).first();
      return json({remaining: LIMIT - state.used, unlimited: Boolean(state.unlocked)});
    } catch {
      return json({error: 'service_unavailable'}, 503);
    }
  },
};
