const test = require('node:test');
const assert = require('node:assert/strict');
const { liveNow, readSchedule } = require('../routes/alertRoutes');

test('liveNow: active alerts with an open or current window', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  assert.deepEqual(liveNow(now), {
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
    ],
  });
});

test('readSchedule: parses dates to the second and clears with empty values', () => {
  const { value } = readSchedule({ startsAt: '2027-01-01T03:15:30.000Z', endsAt: '' });
  assert.equal(value.startsAt.toISOString(), '2027-01-01T03:15:30.000Z');
  assert.equal(value.endsAt, null);
  assert.deepEqual(readSchedule({}).value, {});
});

test('readSchedule: rejects bad dates and an end before the start', () => {
  assert.match(readSchedule({ startsAt: 'nope' }).error, /Start time/);
  assert.match(readSchedule({ startsAt: '2027-01-02T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }).error, /after the start/);
  assert.match(readSchedule({ startsAt: '2027-01-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }).error, /after the start/);
  // Checked against the saved start when only the end is sent.
  assert.match(readSchedule({ endsAt: '2027-01-01T00:00:00Z' }, { startsAt: new Date('2027-02-01T00:00:00Z') }).error, /after the start/);
  assert.equal(readSchedule({ endsAt: '2027-03-01T00:00:00Z' }, { startsAt: new Date('2027-02-01T00:00:00Z') }).error, undefined);
});
