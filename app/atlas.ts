import type { Track } from "./cosmos";
import type { Song } from "./music";
const key = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, " ");
export const identity = (s: Song) =>
  s.isrc || s.recordingId || JSON.stringify([key(s.artist), key(s.title)]);
export function hue(s: string) {
  let n = 0;
  for (const ch of key(s)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return "hsl(" + (n % 360) + ",82%,72%)";
}
export type EventItem = {
  type: string;
  name: string;
  i: number;
  detail: string;
};
type Counts = Map<
  string,
  {
    label: string;
    count: number;
    i: number;
    first: number;
    prev: number;
    now: number;
  }
>;
export function atlas(tracks: Track[], playlist: Song[]) {
  const artists: Counts = new Map(),
    genres: Counts = new Map(),
    platforms: Counts = new Map();
  const lists = new Map<string, number[]>(),
    moons = new Map<number, number[]>(),
    links = new Map<number, { to: number; song: number }[]>();
  const lookup = new Map<string, number>(),
    ids = new Map<string, number>();
  const events: EventItem[] = [],
    firsts: number[] = [];
  let total = 0,
    last = 0,
    first = Infinity;
  tracks.forEach((t, i) => {
    ids.set(identity(t), i);
    for (const s of [t.isrc, t.recordingId])
      if (s) {
        const k = s.toLowerCase();
        lookup.set(k, lookup.has(k) ? -1 : i);
      }
    for (const time of t.times) {
      last = Math.max(time, last);
      first = Math.min(time, first);
    }
    for (const name of t.memberships) {
      const label = "Playlist · " + name;
      if (!lists.has(label)) lists.set(label, []);
      lists.get(label)!.push(i);
    }
  });
  for (const ids of lists.values())
    ids.sort((a, b) => tracks[a].ordinal - tracks[b].ordinal);
  const session = playlist
    .map((t) => ids.get(identity(t)))
    .filter((i): i is number => i !== undefined);
  if (session.length) lists.set("My playlist", session);
  const week = 604800,
    history = last - first >= 14 * 86400;
  function count(map: Counts, label: string, i: number, times: Set<number>) {
    const k = key(label);
    if (!map.has(k))
      map.set(k, { label, count: 0, i, first: Infinity, prev: 0, now: 0 });
    const item = map.get(k)!;
    for (const time of times) {
      item.first = Math.min(item.first, time);
      item.count++;
      if (time > last - week) item.now++;
      else if (time > last - week * 2) item.prev++;
    }
  }
  tracks.forEach((t, i) => {
    total += t.times.size;
    count(artists, t.artist, i, t.times);
    if (t.genre) count(genres, t.genre, i, t.times);
    for (const [source, times] of t.sourceTimes)
      count(platforms, source, i, times);
    let firstSeen = Infinity;
    for (const time of t.times) firstSeen = Math.min(firstSeen, time);
    firsts.push(firstSeen);
    const parent = lookup.get(t.versionOf || "");
    if (
      parent != null &&
      parent >= 0 &&
      parent !== i &&
      /^(acoustic|live|remix|alternate)$/.test(t.versionType || "") &&
      (t.isrc || t.recordingId)
    ) {
      if (!moons.has(parent)) moons.set(parent, []);
      moons.get(parent)!.push(i);
    }
  });
  function pair(a: number, b: number, song: number) {
    if (!links.has(a)) links.set(a, []);
    if (!links.get(a)!.some((l) => l.to === b && l.song === song))
      links.get(a)!.push({ to: b, song });
  }
  tracks.forEach((t, i) => {
    const a = artists.get(key(t.artist))!.i;
    for (const credit of t.credits) {
      const b = artists.get(key(credit))?.i;
      if (b !== undefined && a !== b) {
        pair(a, b, i);
        pair(b, a, i);
      }
    }
  });
  if (history) {
    const discover = (type: string, name: string, i: number, time: number) => {
      if (Number.isFinite(time) && time > last - week)
        events.push({
          type,
          name,
          i,
          detail:
            "First recorded " +
            new Date(time * 1000).toISOString().slice(0, 10),
        });
    };
    for (const a of artists.values()) {
      discover("Shooting star", a.label, a.i, a.first);
      const detail = a.prev + " → " + a.now + " plays per week";
      if (a.prev >= 3 && a.now >= a.prev * 3)
        events.push({ type: "Supernova", name: a.label, i: a.i, detail });
      if (a.prev >= 8 && a.now <= a.prev * 0.25)
        events.push({ type: "Black hole", name: a.label, i: a.i, detail });
    }
    for (const g of genres.values()) {
      discover("Galaxy formation", g.label, g.i, g.first);
      if (g.prev >= 1 && g.now >= Math.max(5, g.prev * 2))
        events.push({
          type: "Nebula",
          name: g.label,
          i: g.i,
          detail: g.prev + " → " + g.now + " plays per week",
        });
    }
    firsts.forEach((f, i) => discover("Comet", tracks[i].title, i, f));
  }
  const rank = (m: Counts) =>
    [...m.values()].filter((a) => a.count).sort((a, b) => b.count - a.count);
  return {
    lists,
    links,
    moons,
    events,
    total,
    history,
    last,
    artists: rank(artists),
    genres: rank(genres),
    platforms: rank(platforms),
    recent: firsts
      .map((time, i) => ({ time, i }))
      .filter((a) => Number.isFinite(a.time))
      .sort((a, b) => b.time - a.time)
      .slice(0, 5),
  };
}
export type Atlas = ReturnType<typeof atlas>;
