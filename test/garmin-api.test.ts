import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGarminApi } from '../src/garmin/api.ts';
import type { GarminClient } from '../src/garmin/client.ts';
import { activities } from './fixtures.ts';

const PAGE = Array.from({ length: 100 }, (_, i) => ({ ...activities[0]!, activityId: i + 1 }));
const FROM = '2026-11-29';
const TO = '2026-12-05';

function pages(...responses: unknown[][]) {
  const calls: { path: string; fresh: boolean | undefined }[] = [];
  const client: GarminClient = {
    async get<T>(path: string, options?: { fresh?: boolean }): Promise<T | null> {
      calls.push({ path, fresh: options?.fresh });
      return (responses[calls.length - 1] ?? []) as T;
    },
  };
  return { client, calls };
}

test('date-range activities paginate and deduplicate, preserving fresh-read intent', async () => {
  const { client, calls } = pages(PAGE, [PAGE[99]!, { ...PAGE[99]!, activityId: 101 }]);
  const workouts = await createGarminApi(client, true).activitiesBetween(FROM, TO);
  assert.equal(workouts.length, 101);
  assert.match(calls[0]!.path, /start=0&limit=100/);
  assert.match(calls[1]!.path, /start=100&limit=100/);
  assert.ok(calls.every((call) => call.fresh === true));
});

test('a repeated full page fails rather than presenting a misleading partial total', async () => {
  const { client, calls } = pages(PAGE, PAGE);
  await assert.rejects(createGarminApi(client).activitiesBetween(FROM, TO), /could not be fully loaded/);
  assert.equal(calls.length, 2);
});
