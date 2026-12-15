import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clean,
  compact,
  defaults,
  profile,
  validate,
  library,
  compare,
  discover,
  advance,
  empty,
  insert,
  move,
  exportList,
} from "./app/social.ts";
import { group, parse, demo } from "./app/music.ts";
const tracks = group(demo);
const full = profile(tracks, { ...defaults, statistics: true }, true);
const make = (extra) =>
  library(validate({ format: "EchoSphere/1", demo: true, ...extra }));
test("comparison ignores missing genres and empty dimensions", () => {
  const a = make({ artists: ["One", "Two"] }),
    b = make({ artists: ["One"] });
  assert.equal(compare(a, b).score, 0.5);
  assert.equal(compare(a, make({})).score, null);
  assert.equal(compare(a, b).distribution, null);
  assert.equal(compare(a, b).topArtist, null);
});
test("weighted compatibility and independent normalized play overlap", () => {
  const s = { artist: "A", title: "Track", plays: 2, genre: "Pop" };
  const a = make({ songs: [s, { ...s, title: "B", genre: "Rock" }] }),
    b = make({ songs: [s] });
  const m = compare(a, b);
  assert.equal(m.score, 0.7);
  assert.equal(m.distribution, 1 / 3);
  assert.equal(m.topArtist, "a");
  assert.equal(compare(b, a).score, m.score);
  assert.equal(compare(library(full), library(full)).score, 1);
});
test("profiles are opt-in and reject private data or malformed shapes", () => {
  const p = profile(tracks, defaults, true);
  assert(
    !JSON.stringify(p).match(
      /timestamp|source|isrc|plays|history|email|recordingId/,
    ),
  );
  for (const bad of [
    { token: "x" },
    { artists: ["person@example.com"] },
    { songs: [{ title: "X", history: [-1] }] },
    { songs: [{ title: "X", plays: 1.5 }] },
  ])
    assert.throws(() => validate({ ...p, ...bad }));
  assert.deepEqual(
    profile(
      tracks,
      { ...defaults, artists: false, songs: false, genres: false },
      true,
    ),
    { format: "EchoSphere/1", demo: true },
  );
  assert(
    profile(tracks, { ...defaults, history: true }, true).songs[0].history
      .length > 0,
  );
});
test("constellations deduplicate, reorder and export without history", () => {
  const arr = insert(insert(insert([], tracks[0]), tracks[0]), tracks[1]);
  assert.equal(arr.length, 2);
  assert.equal(move(arr, 0, 1)[0].title, arr[1].title);
  for (const type of ["csv", "json", "m3u"]) {
    const decoded = parse(
      exportList({ name: "Set", items: arr }, type),
      "set." + type,
      "local",
    );
    assert.equal(decoded.length, 2);
    assert(decoded.every((r) => !r.time));
  }
});
test("recommendations require evidence and exclude heard recordings", () => {
  const suggestions = discover(tracks, [
    {
      artist: "Other",
      title: "Fresh",
      genre: tracks[0].genre,
      origin: "Fixture",
    },
    { artist: "No", title: "No", origin: "Fixture" },
    { ...tracks[0], origin: "Fixture" },
  ]);
  assert(suggestions.some((t) => t.kind === "song" && t.title === "Fresh"));
  assert(
    suggestions.every(
      (t) => t.reason && t.title !== "No" && t.title !== tracks[0].title,
    ),
  );
  assert.equal(discover([], []).length, 0);
});
test("milestones are opt-in and bounded", () => {
  assert.equal(advance(empty, 0).done.length, 0);
  let p = { ...empty, enabled: true };
  for (let j = 0; j < 100; j++) {
    p = advance(p, 0);
    p = advance(p, 1, String(j % 5));
  }
  assert.deepEqual(p.done.sort(), [0, 1, 9]);
});
test("small, medium, large deterministic libraries", () => {
  for (const n of [24, 2000, 20000]) {
    const rows = Array.from({ length: n }, (_, i) => ({
      ...compact({
        title: "T" + i,
        artist: "A" + (i % 700),
        genre: "G" + (i % 20),
      }),
      time: 1700000000000 + i * 1000,
    }));
    const before = process.memoryUsage().heapUsed,
      t = performance.now();
    const a = library(
      profile(group(rows), { ...defaults, statistics: true }, true),
    );
    assert.equal(compare(a, a).songs.shared.length, n);
    console.log(
      n,
      Math.round(performance.now() - t) + " ms",
      ((process.memoryUsage().heapUsed - before) / 1048576).toFixed(1) +
        " MiB heap delta",
    );
  }
});
test("MusicBrainz requests coalesce, cache, validate IDs and respect outages", async (t) => {
  const { GET } = await import("./app/api/recording/route.ts");
  const id = "5a8f7959-6906-4672-ac64-f994e98976ae";
  const lookup = (query = "id=" + id) =>
    GET(new Request("http://localhost/api/recording?" + query));
  let now = 100000,
    calls = 0;
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls > 1)
      return new Response(null, {
        status: 503,
        headers: { "Retry-After": "120" },
      });
    return Response.json({ id, title: "Test recording" });
  });
  assert.equal((await lookup("id=invalid")).status, 400);
  const pair = await Promise.all([lookup(), lookup()]);
  assert.deepEqual(
    pair.map((r) => r.status),
    [200, 200],
  );
  assert.equal((await (await lookup()).json()).cached, true);
  assert.equal(calls, 1);
  now += 3600001;
  assert.equal((await lookup()).status, 503);
  now += 61000;
  const limited = await lookup("artist=" + id);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "59");
  assert.equal(calls, 2);
});
