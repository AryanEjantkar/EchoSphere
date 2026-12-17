import test from "node:test";
import assert from "node:assert/strict";
import { activity, classify } from "./app/youtube/model.ts";
test("Only Music metadata qualifies automatically, even for Topic labels", () => {
  for (const [id, value] of Object.entries({
    10: "Music",
    20: "Gaming",
    24: "Entertainment",
    27: "Education",
    17: "Sports",
    28: "Technology",
    22: "Other",
    "": "Uncertain",
  }))
    assert.equal(
      classify({ categoryId: id, channel: "Example - Topic" }),
      value,
    );
});
test("Watch timestamps preserved, duplicate rows, searches and ads excluded", () => {
  const a = {
    titleUrl: "https://music.youtube.com/watch?v=abcdefghijk",
    time: "2025-01-01T01:01:01Z",
  };
  const b = { ...a, time: "2025-01-01T01:01:02Z" };
  const result = activity([
    a,
    a,
    b,
    { ...b, titleUrl: "https://www.youtube.com/results?search_query=music" },
    { ...a, time: null },
    {
      ...a,
      time: "2025-01-01T01:01:04Z",
      details: [{ name: "From Google Ads" }],
    },
  ]);
  assert.deepEqual(
    [...result.values()].map((x) => x.time),
    [a.time, b.time],
  );
});
import { registerHooks } from "node:module";
test("Library scenes retain source identity across galaxies without inventing plays", async () => {
  const hook = registerHooks({
    resolve(name, context, next) {
      return next(name === "./music" ? "./music.ts" : name, context);
    },
  });
  try {
    const { buildScene } = await import("./app/libraryScene.ts");
    const song = {
      id: "id",
      artist: "Example",
      title: "Example",
      system: "channel",
    };
    const scene = buildScene("YouTube", [
      { id: "", entries: [song, song, { ...song, id: "alt", genre: "Rock" }] },
      { id: "p", name: "Mix", playlist: true, entries: [song] },
      { id: "q", name: "Empty", playlist: true, entries: [] },
    ]);
    assert.deepEqual(
      scene.galaxies.map((g) => g.name),
      ["Unclassified", "Rock", "Mix", "Empty"],
    );
    assert.equal(scene.tracks.length, 3);
    assert.equal(scene.tracks[0].uid, scene.tracks[2].uid);
    assert.notEqual(scene.tracks[0].uid, scene.tracks[1].uid);
    assert(scene.tracks.every((t) => !t.times.size));
    assert.equal(scene.galaxies[3].artists.size, 0);
    const credits = {
      artists: [
        { name: "Artist A" },
        { name: "Artist B" },
        { name: "Artist C" },
      ],
    };
    const shared = buildScene("YouTube", [{ id: "", entries: [song] }], {
      id: credits,
    });
    assert.equal(shared.galaxies[0].artists.size, 3);
    assert.equal(new Set(shared.tracks.map((t) => t.uid)).size, 1);
    assert.deepEqual(
      shared.links.get(0).map((l) => l.to),
      [1, 2],
    );
    assert.equal(shared.links.get(2).length, 2);
    assert.equal(scene.links.size, 0);
  } finally {
    hook.deregister();
  }
});
import { rankHome } from "./app/home.ts";
test("independent period rankings use observed listens only", () => {
  const now = Date.UTC(2026, 11, 17);
  const track = (uid, artist, days) => ({
    uid,
    artist,
    times: new Set(days.map((d) => now / 1000 - d * 86400)),
  });
  const rows = [
    track("earth", "A", [1, 2, 3]),
    track("x", "B", [4, 5]),
    track("y", "B", [6, 7]),
    track("z", "C", [40, 50, 60, 70, 80, 90]),
    track("old", "D", [210, 215, 220, 225, 230, 235, 240]),
    track("saved", "E", []),
  ];
  const month = rankHome(rows, 0, now);
  assert.equal(month.earth, "earth");
  assert.equal(month.sun, "b");
  assert.equal(rankHome(rows, 1, now).sun, "c");
  assert.equal(rankHome(rows, 2, now).earth, "old");
  assert.equal(rankHome(rows, 2, now).partial, true);
  assert.equal(rankHome(rows, 3, now).count, 20);
  assert.equal(rankHome([rows[5]], 3, now).sun, undefined);
  assert.equal(rankHome([rows[1], rows[2]], 3, now).earth, undefined);
});
for (const count of [10, 50, 100, 500, 1000])
  test(
    count +
      " independent one-song systems survive repeated playlist rows and same-name channels",
    async () => {
      const hook = registerHooks({
        resolve(name, ctx, next) {
          return next(name === "./music" ? "./music.ts" : name, ctx);
        },
      });
      try {
        const { buildScene } = await import("./app/libraryScene.ts");
        const entries = Array.from({ length: count }, (_, i) => ({
          id: "video" + i,
          system: "channel" + i,
          artist: "Shared label",
          title: "Same title",
        }));
        const { galaxies, tracks } = buildScene("YouTube", [
          {
            id: "p",
            name: "Pop",
            playlist: true,
            entries: entries.concat(entries),
          },
        ]);
        assert.equal(tracks.length, count);
        assert.equal(galaxies[0].artists.size, count);
        for (const [i, e] of entries.entries())
          assert.deepEqual(galaxies[0].artists.get(e.system), [i]);
      } finally {
        hook.deregister();
      }
    },
  );
test("Phase 6.2 credits, distinct editions, aliases and explicit remixes", async () => {
  const hook = registerHooks({
    resolve(name, ctx, next) {
      return next(name === "./music" ? "./music.ts" : name, ctx);
    },
  });
  try {
    const { candidate, buildScene } = await import("./app/libraryScene.ts");
    for (const join of ["ft.", "feat.", "featuring", "&", "x", "and"])
      assert(candidate("A " + join + " B - Song"));
    assert(!candidate("A - Rock and Roll"));
    const entries = ["audio", "video", "live", "remix"].map((id) => ({
      id,
      title: "Same",
      system: "ch",
      artist: "Channel",
    }));
    const artists = [
      { name: "A", role: "Primary" },
      { name: "B", role: "Featured" },
      { name: "R", role: "Remixer" },
    ];
    const original = { artists, mbid: "one", remixes: ["two"] };
    const {
      tracks,
      galaxies,
      links,
      moons,
      entries: rows,
    } = buildScene("YouTube", [{ entries, id: "" }], {
      audio: original,
      video: original,
      remix: { artists, mbid: "two" },
    });
    assert.deepEqual(rows[0].aliases, ["audio", "video"]);
    assert.equal(galaxies[0].artists.size, 3);
    assert.equal(new Set(tracks.map((t) => t.uid)).size, 3);
    assert.equal(links.get(0).length, 2);
    assert.equal(new Set(links.get(0).map((l) => l.to)).size, 1);
    assert.deepEqual(
      moons.get(0).map((i) => tracks[i].uid),
      ["YouTube:two"],
    );
  } finally {
    hook.deregister();
  }
});
