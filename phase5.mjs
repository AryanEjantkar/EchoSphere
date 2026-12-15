import { test } from "node:test";
import assert from "node:assert/strict";
import { group, parse } from "./app/music.ts";
import {
  indexHistory,
  summarize,
  validateSnap,
  start,
  day,
  period,
  label,
} from "./app/history.ts";
const jan = start("2025-01-01"),
  feb = start("2025-02-01"),
  mar = start("2025-03-01");
const row = (i, time, genre = "Rock") => ({
  artist: "Test " + i,
  title: "Song " + i,
  genre,
  album: "",
  source: "Local · hidden",
  isrc: "",
  time: time * 1000,
});
const tracks = group([
  row(1, jan),
  row(1, jan),
  row(1, jan + day),
  row(2, feb, "Pop"),
  row(2, feb + day, "Pop"),
  row(3, 0),
]);
const index = indexHistory(tracks);
test("UTC observed windows, cumulative and deduplicated totals", () => {
  assert.equal(label(period(jan, "Week")), "2024-12-30 – 2025-01-05");
  assert.equal(index.spans("Day").length, 4);
  assert.equal(index.spans("Year").length, 1);
  assert.equal(index.spans("Month").length, 2);
  const f = index.read([jan, feb]);
  assert.equal(index.read([jan, feb]), f);
  assert.equal(summarize(f).total, 2);
  assert.equal(summarize(f).entropy, 0);
  assert.equal(summarize(index.read([jan, mar])).entropy, 100);
  assert.equal(summarize(index.read([feb, mar])).genre, "Pop");
  assert.equal(summarize(index.read([mar, mar + day])).entropy, null);
  assert.equal(index.read([jan, mar], true).items.length, 3);
  assert.equal(indexHistory(group([row(1, 0)])).spans("Day").length, 0);
});
test("only explicit observed playback milliseconds contribute once", () => {
  const entries = parse(
    JSON.stringify([
      { artist: "X", title: "Y", timestamp: jan, ms_played: 8700 },
      { artist: "X", title: "Z", timestamp: jan, duration: 100 },
    ]),
    "test.json",
    "JSON",
  );
  const data = indexHistory(group([...entries, ...entries])).read([jan, feb]);
  assert.equal(data.ms, 8700);
  assert.equal(data.measured, 1);
});
test("eclipse boundaries, sparse coverage, streaks and gaps", () => {
  const calc = (n, k, d) =>
    summarize(
      indexHistory(
        group(
          Array.from({ length: n }, (_, i) =>
            row(i < k ? 0 : i, jan + (i % d) * day + i),
          ),
        ),
      ).read([jan, feb]),
    );
  assert.ok(calc(20, 12, 3).eclipse);
  assert.equal(calc(20, 11, 3).eclipse, "");
  assert.equal(calc(19, 18, 3).eclipse, "");
  assert.equal(calc(20, 20, 2).eclipse, "");
  assert.equal(summarize(index.read([jan, mar])).streak, 2);
});
test("snapshot rejects credentials, malformed counts and cross-mode imports", () => {
  const snap = {
    name: "A",
    version: 5,
    demo: true,
    created: 1,
    frame: index.read([jan, feb]),
  };
  assert.equal(validateSnap(snap, true), snap);
  assert.ok(!JSON.stringify(snap).includes("hidden"));
  assert.throws(() => validateSnap({ ...snap, token: "x" }, true));
  assert.throws(() => validateSnap({ ...snap, name: "a@b" }, true));
  assert.throws(() =>
    validateSnap({ ...snap, frame: { ...snap.frame, days: [] } }, true),
  );
  assert.throws(() => validateSnap(snap, false));
});
test("synthetic historical index and cold/warm time changes", () => {
  for (const n of [100, 2000, 20000]) {
    const rows = Array.from({ length: n }, (_, i) => ({
      ...row(
        i % 80,
        Date.UTC(2025, i % 12, 1 + (i % 27)) / 1000,
        "Tag " + (i % 5),
      ),
      title: "Test " + i,
    }));
    let mem = process.memoryUsage().heapUsed,
      t = performance.now();
    const h = indexHistory(group(rows)),
      w = h.spans("Month")[4],
      t1 = performance.now(),
      f = h.read(w);
    summarize(f);
    const t2 = performance.now();
    assert.equal(h.read(w), f);
    console.log(
      n,
      "index ms",
      Math.round(t1 - t),
      "cold ms",
      (t2 - t1).toFixed(2),
      "cached ms",
      (performance.now() - t2).toFixed(3),
      "heap MiB",
      ((process.memoryUsage().heapUsed - mem) / 1048576).toFixed(2),
      "frame bytes",
      Buffer.byteLength(JSON.stringify(f)),
    );
  }
});
import { trend } from "./app/trend.ts";
test("monthly leaders use observed UTC months only", () => {
  const a = {
    artist: "Alpha",
    title: "One",
    genre: "Rock",
    times: [jan, jan + day, mar],
  };
  const b = {
    artist: "Beta",
    title: "Two",
    genre: "Pop",
    times: [mar + 1, mar + 2],
  };
  assert.deepEqual(
    trend([a, b], jan, mar + day).map((r) => [
      r.month,
      r.genre,
      r.artist,
      r.plays,
    ]),
    [
      ["2025-01", "Rock", "Alpha", 2],
      ["2025-03", "Pop", "Beta", 3],
    ],
  );
});
