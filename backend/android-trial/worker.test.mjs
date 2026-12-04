import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import worker from './worker.mjs';

function fixture(t) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const testingCode = 'test-fixture-only-not-for-deployment';
  const env = {
    BFCAM_TEST_CODE: testingCode,
    TRIAL_DB: {
      prepare(sql) {
        const statement = database.prepare(sql);
        return {bind: (...args) => ({
          run: () => statement.run(...args),
          first: () => statement.get(...args),
        })};
      },
      batch(statements) {
        database.exec('BEGIN');
        try {
          const results = statements.map(statement => statement.run());
          database.exec('COMMIT');
          return results;
        } catch (error) {
          database.exec('ROLLBACK');
          throw error;
        }
      },
    },
  };
  const call = async (device, route, data) => {
    const response = await worker.fetch(new Request(`https://trial.example/v1/${route}`, {
      method: 'POST',
      headers: {'X-BFCam-Device': device},
      body: JSON.stringify(data),
    }), env);
    return {status: response.status, body: await response.json()};
  };
  return {database, call, testingCode};
}

const photo = id => id.toString(16).padStart(64, '0');

test('reinstall restores used quota, including after retries and capped imports', async t => {
  const {call} = fixture(t);
  const device = 'a'.repeat(64);
  const usage = async ids => (await call(device, 'usage', {photoIds: ids})).body;
  assert.deepEqual(await usage([]), {remaining: 20, unlimited: false});
  const initial = Array.from({length: 7}, (_, i) => photo(i));
  assert.equal((await usage(initial)).remaining, 13);
  assert.equal((await usage(initial)).remaining, 13);
  assert.equal((await usage([])).remaining, 13);
  assert.equal((await usage(Array.from({length: 20}, (_, i) => photo(i + 7)))).remaining, 0);
  assert.equal((await usage([photo(99)])).remaining, 0);
  assert.equal((await call('b'.repeat(64), 'usage', {photoIds: []})).body.remaining, 20);
});

test('test code unlocks unlimited use once per device and survives reinstall', async t => {
  const {call, database, testingCode} = fixture(t);
  const device = 'a'.repeat(64);
  assert.equal((await call(device, 'redeem', {code: 'invalid'})).status, 403);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await call(device, 'redeem', {code: testingCode})).body,
      {remaining: 20, unlimited: true});
  }
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM trial_unlocks').get().count, 1);
  assert.deepEqual((await call(device, 'usage', {photoIds: [photo(0)]})).body,
    {remaining: 20, unlimited: true});
  assert.deepEqual((await call(device, 'usage', {photoIds: []})).body,
    {remaining: 20, unlimited: true});
  assert.equal((await call('b'.repeat(64), 'redeem', {code: testingCode})).body.unlimited, true);
});
