import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, group, merge } from "./app/music.ts";
import { atlas, hue } from "./app/atlas.ts";
const prepare = (rows) =>
  group(merge([], parse(JSON.stringify(rows), "a.json", "JSON")));
const original = {
  artist: "North",
  title: "Signal",
  genre: "Pop",
  album: "Moon",
  isrc: "USABC2300001",
  playlist: "Travel",
  saved: true,
  collaborators: ["South"],
};
const other = {
  artist: "South",
  title: "Signal Live",
  genre: "Rock",
  isrc: "USABC2300002",
  playlist: "Travel",
  version_type: "live",
  version_of: original.isrc,
};
test("canonical cross-genre membership, albums, explicit likes, versions and credits", () => {
  const tracks = prepare([original, other, { ...original, playlist: "Sky" }]);
  const a = atlas(tracks, [original, other]);
  assert.equal(tracks.length, 2);
  assert.equal(tracks[0].saved, true);
  assert.equal(tracks[1].saved, false);
  assert.deepEqual(a.lists.get("Playlist · Travel"), [0, 1]);
  assert.deepEqual(a.lists.get("My playlist"), [0, 1]);
  assert.deepEqual(a.moons.get(0), [1]);
  assert.deepEqual(a.links.get(1), [{ to: 0, song: 0 }]);
  assert.equal(hue("Moon"), hue("moon"));
  assert.equal(a.total, 0);
  assert.equal(a.events.length, 0);
});
test("no inferred versions or collaborations and no events from a short window", () => {
  const a = atlas(
    prepare([
      { ...original, collaborators: [], timestamp: 1700000000 },
      { ...other, version_of: "", timestamp: 1700000001 },
    ]),
    [],
  );
  assert.equal(a.moons.size + a.links.size + a.events.length, 0);
});
test("six event rules and source-specific counts", () => {
  const rows = [],
    end = 1750000000;
  function add(artist, genre, n, days) {
    for (let j = 0; j < n; j++)
      rows.push({
        artist,
        genre,
        title: artist,
        timestamp: end - days * 86400 - j * 300,
      });
  }
  add("Old", "Dance", 1, 19);
  add("Rising", "Rock", 3, 9);
  add("Rising", "Rock", 9, 1);
  add("Fading", "Dance", 8, 8);
  add("New", "Indie", 1, 0);
  const a = atlas(prepare(rows), []);
  assert.equal(new Set(a.events.map((e) => e.type)).size, 6);
  assert.equal(a.total, 22);
  assert.equal(a.platforms[0].count, 22);
});
test("M3U names become independent playlist memberships", () => {
  const t = group(parse("Artist - Example.mp3", "Road.m3u8", "M3U"));
  assert.deepEqual([...t[0].memberships], ["Road"]);
});
test("conflicting version evidence suppresses the moon", () => {
  const data = prepare([original, other, { ...other, version_type: "remix" }]);
  assert.equal(atlas(data, []).moons.size, 0);
});
test("station counts shared plays once globally and once per reporting source", () => {
  const tracks = group(
    ["One", "Two"].flatMap((source) =>
      parse(
        JSON.stringify([{ ...original, timestamp: 1700000000 }]),
        "history.json",
        source,
      ),
    ),
  );
  const station = atlas(tracks, []);
  assert.equal(station.total, 1);
  assert.deepEqual(
    station.platforms.map((p) => p.count),
    [1, 1],
  );
  assert.equal(station.artists[0].count, 1);
  assert.equal(station.genres[0].count, 1);
});
test("all four declared version types navigate by stable recording IDs", () => {
  for (const version_type of ["live", "remix", "alternate", "acoustic"]) {
    const data = prepare([original, { ...other, version_type }]);
    assert.deepEqual(atlas(data, []).moons.get(0), [1]);
  }
});
