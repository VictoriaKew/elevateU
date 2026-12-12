// Run with node --test tests/roadmap.mjs (Node 22.18+).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stages, metadata, mergeIntervals, playbackInterval } from "../app/roadmap/learning.ts";

test("forward and reverse seeks never bridge unwatched gaps", () => {
  const sample = (time, wall, rate=1) =>
    playbackInterval({time:1000,wall:0},{time,wall},rate);
  assert.deepEqual(sample(1250,250),[1000,1250]);
  assert.deepEqual(sample(1500,250,2),[1000,1500]);
  assert.equal(sample(8000,250),null);
  assert.equal(sample(100,250),null);
  assert.equal(sample(4000,3000),null);
  assert.equal(sample(1000,250),null);
});

test("overlap, replay and out-of-order sessions count only once", () => {
  assert.deepEqual(mergeIntervals([[8000,10000],[3000,6000],[0,4000],[0,4000]]),
    [[0,6000],[8000,10000]]);
  assert.deepEqual(mergeIntervals([[0,6000],[8000,10000],[6000,8000]]),[[0,10000]]);
});

test("all seeded careers have three stages and distinct playable IDs", () => {
  const sql = readFileSync(new URL("../supabase/seed.sql",import.meta.url),"utf8");
  const careers = new Map();
  for (const [,career,title,resource_type,url,order] of sql.matchAll(
    /^\s*\('([^']+)', '([^']+)', '([^']+)', .*?, '(https:[^']+)', (\d+)\)/gm
  )) {
    if (!careers.has(career)) careers.set(career,[]);
    careers.get(career).push({title,resource_type,url,sort_order:Number(order)});
  }
  assert.equal(careers.size,6);
  const ids = new Set();
  for (const [career,resources] of careers) {
    const groups = stages(career,resources);
    assert.ok(groups.every(group => group.length));
    assert.equal(new Set(groups.flat()).size,resources.length);
    for (const resource of resources) {
      const info = metadata(resource);
      if (/YouTube/.test(resource.resource_type)) {
        assert.equal(info.videoId.length,11,resource.title);
        assert.ok(!ids.has(info.videoId),resource.title);
        ids.add(info.videoId);
      }
    }
  }
  assert.equal(ids.size,18);
});
