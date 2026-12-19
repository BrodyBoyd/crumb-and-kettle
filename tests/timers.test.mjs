import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAll, fixture } from './helpers.mjs';

const E = loadAll(fixture()).engine;
const cases = [
  // step, [label, seconds, maxSeconds]...
  ['Bake for 1 hour 30 minutes.', ['1 hour 30 minutes', 5400, 5400]],
  ['Bake for 1 hour and 30 minutes.', ['1 hour and 30 minutes', 5400, 5400]],
  ['Fry 10-12 mins', ['10-12 mins', 600, 720]],
  ['Fry 10 – 12 minutes', ['10 – 12 minutes', 600, 720]],
  ['Simmer for half an hour', ['half an hour', 1800, 1800]],
  ['Rest for a half hour', ['a half hour', 1800, 1800]],
  ['Leave an hour and a half', ['an hour and a half', 5400, 5400]],
  ['Chill one and a half hours', ['one and a half hours', 5400, 5400]],
  ['Chill 1 1/2 hours', ['1 1/2 hours', 5400, 5400]],
  ['Chill 1½ hrs', ['1½ hrs', 5400, 5400]],
  ['Chill 1 to 1 1/2 hours', ['1 to 1 1/2 hours', 3600, 5400]],
  ['Stand three quarters of an hour', ['three quarters of an hour', 2700, 2700]],
  ['Stand a quarter of an hour', ['a quarter of an hour', 900, 900]],
  ['Roast 1h30', ['1h30', 5400, 5400]],
  ['Boil twenty-five minutes', ['twenty-five minutes', 1500, 1500]],
  ['Boil three to four minutes', ['three to four minutes', 180, 240]],
  ['Cook between 5 and 7 minutes', ['5 and 7 minutes', 300, 420]],
  ['Bake 45 minutes to 1 hour', ['45 minutes to 1 hour', 2700, 3600]],
  ['Bake 1 hour or 30 minutes', ['1 hour', 3600, 3600], ['30 minutes', 1800, 1800]],
  ['Sear 30 secs, then bake at 180C for 20mins', ['30 secs', 30, 30], ['20mins', 1200, 1200]],
  ['A 20-minute rest', ['20-minute', 1200, 1200]],
  ['Whisk for a minute', ['a minute', 60, 60]],
  ['Cook 2-3 more minutes', ['2-3 more minutes', 120, 180]],
  ['Rest 2 and a half hours', ['2 and a half hours', 9000, 9000]],
  ['Stir a couple of minutes', ['a couple of minutes', 120, 120]],
  ['Cook another hour', ['another hour', 3600, 3600]],
  ['Add 2 eggs and 3 hams at 350 degrees'], ['Wait 0 minutes'], ['Wait a second'], ['Wait a few minutes'], [''], ['Brine 10000 hours']
];
for (const [step, ...want] of cases) {
  test(`timers: ${step || '(empty)'}`, () => {
    const got = E.timersIn(step);
    assert.deepEqual(got.map((t) => [t.label, t.seconds, t.maxSeconds]), want);
    for (const t of got) assert.equal(step.slice(t.start, t.end), t.label);
  });
}
test('timers: not a string, and awkward long text stays quick', () => {
  assert.deepEqual(E.timersIn(null), []);
  const t0 = performance.now();
  for (const s of ['1 1 1 1/1 and a half '.repeat(300), '9'.repeat(3000), '1' + ' '.repeat(3000) + 'x', '1-'.repeat(2000)]) E.timersIn(s);
  const ms = performance.now() - t0;
  assert.ok(ms < 2000, `${ms} ms`);
});
