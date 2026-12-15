import type { Track } from "./cosmos";
import type { Song } from "./music";

export const clean = (x: string) =>
  x
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, " ");
export type PickSong = {
  artist: string;
  title: string;
  isrc?: string;
  recordingId?: string;
  genre?: string;
  album?: string;
};
export function compact(t: PickSong): Song {
  return {
    artist: t.artist,
    title: t.title,
    album: t.album || "",
    genre: t.genre || "",
    time: 0,
    isrc: t.isrc || "",
    recordingId: t.recordingId,
    source: "Playlist",
  };
}
export const pair = (t: PickSong) =>
  JSON.stringify([clean(t.artist), clean(t.title)]);
export function same(a: PickSong, b: PickSong) {
  if (a.isrc && b.isrc) return a.isrc === b.isrc;
  if (a.recordingId && b.recordingId) return a.recordingId === b.recordingId;
  return pair(a) === pair(b);
}
export function insert(list: Song[], item: PickSong) {
  return list.some((t) => same(t, item)) ? list : [...list, compact(item)];
}
export function move<T>(a: T[], from: number, to: number) {
  if (from < 0 || from >= a.length || to < 0 || to >= a.length) return a;
  const copy = a.slice();
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}
export type List = { name: string; items: Song[] };
export type Options = {
  artists: boolean;
  songs: boolean;
  genres: boolean;
  playlists: boolean;
  statistics: boolean;
  history: boolean;
};
export const defaults: Options = {
  artists: true,
  songs: true,
  genres: true,
  playlists: false,
  statistics: false,
  history: false,
};
type Entry = {
  title: string;
  artist?: string;
  genre?: string;
  plays?: number;
  history?: number[];
};
export type Profile = {
  format: "EchoSphere/1";
  demo: boolean;
  artists?: string[];
  songs?: Entry[];
  genres?: string[];
  playlists?: { name: string; items: Entry[] }[];
  statistics?: { plays: number };
  history?: number[];
};
const validText = (v: unknown): v is string =>
  typeof v === "string" &&
  v.trim().length > 0 &&
  v.length <= 300 &&
  !/[\u0000-\u001f]|@|https?:\/\/|bearer\s|(?:token|secret|password)\s*[:=]|[a-z0-9_-]{40,}/i.test(
    v,
  );
function check(x: unknown): asserts x {
  if (!x)
    throw Error(
      "Invalid or unsafe EchoSphere profile. Check names, fields and sizes.",
    );
}
function shape(v: any, keys: string[]) {
  check(
    v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      Object.keys(v).every((k) => keys.includes(k)),
  );
}
function array(v: any) {
  check(Array.isArray(v) && v.length <= 100000);
}
function times(v: any) {
  array(v);
  check(
    v.every((x: any) => Number.isSafeInteger(x) && x > 0 && x < 8640000000000),
  );
}
function plays(v: any) {
  check(Number.isSafeInteger(v) && v >= 0 && v <= 1e9);
}
export function validate(raw: any): Profile {
  shape(raw, [
    "format",
    "demo",
    "artists",
    "songs",
    "genres",
    "playlists",
    "statistics",
    "history",
  ]);
  check(raw.format === "EchoSphere/1" && typeof raw.demo === "boolean");
  for (const field of ["artists", "genres"])
    if (field in raw) {
      array(raw[field]);
      check(raw[field].every(validText));
    }
  if ("songs" in raw) {
    array(raw.songs);
    for (const s of raw.songs) {
      shape(s, ["artist", "title", "genre", "plays", "history"]);
      check(validText(s.title));
      for (const k of ["artist", "genre"]) if (k in s) check(validText(s[k]));
      if ("plays" in s) plays(s.plays);
      if ("history" in s) times(s.history);
    }
  }
  if ("statistics" in raw) {
    shape(raw.statistics, ["plays"]);
    plays(raw.statistics.plays);
  }
  if ("history" in raw) times(raw.history);
  if ("playlists" in raw) {
    array(raw.playlists);
    for (const p of raw.playlists) {
      shape(p, ["name", "items"]);
      check(validText(p.name));
      array(p.items);
      for (const s of p.items) {
        shape(s, ["artist", "title"]);
        check(validText(s.title) && (!("artist" in s) || validText(s.artist)));
      }
    }
  }
  return raw;
}
export function profile(
  tracks: Track[],
  o: Options,
  demo: boolean,
  lists: List[] = [],
): Profile {
  const out: Profile = { format: "EchoSphere/1", demo };
  const names = (a: string[]) => [...new Set(a.filter(Boolean))];
  if (o.artists) out.artists = names(tracks.map((t) => t.artist));
  if (o.genres) out.genres = names(tracks.map((t) => t.genre || ""));
  function fields(t: PickSong): Entry {
    return { title: t.title, ...(o.artists ? { artist: t.artist } : {}) };
  }
  if (o.songs)
    out.songs = tracks.map((t) => ({
      ...fields(t),
      ...(o.genres && t.genre ? { genre: t.genre } : {}),
      ...(o.statistics && t.times.size ? { plays: t.times.size } : {}),
      ...(o.history && t.times.size ? { history: [...t.times] } : {}),
    }));
  if (o.statistics && tracks.some((t) => t.times.size))
    out.statistics = { plays: tracks.reduce((n, t) => n + t.times.size, 0) };
  if (o.history && !o.songs) out.history = tracks.flatMap((t) => [...t.times]);
  if (o.playlists)
    out.playlists = lists.map((l) => ({
      name: l.name,
      items: o.songs
        ? l.items.filter((s) => tracks.some((t) => same(s, t))).map(fields)
        : [],
    }));
  return validate(out);
}
export type Library = {
  artists: Map<string, string>;
  genres: Map<string, string>;
  songs: Map<string, PickSong>;
  counts: Map<string, number>;
};
export function library(p: Profile): Library {
  const artists = new Map((p.artists || []).map((s) => [clean(s), s])),
    genres = new Map((p.genres || []).map((s) => [clean(s), s])),
    songs = new Map<string, PickSong>(),
    counts = new Map<string, number>();
  for (const s of [
    ...(p.songs || []),
    ...(p.playlists || []).flatMap((l) => l.items),
  ]) {
    if (!s.artist) continue;
    const item = { artist: s.artist, title: s.title, genre: s.genre };
    const k = pair(item);
    artists.set(clean(item.artist), item.artist);
    if (item.genre) genres.set(clean(item.genre), item.genre);
    if (!songs.has(k)) songs.set(k, item);
    const n = s.plays ?? s.history?.length;
    if (n) counts.set(k, Math.max(n, counts.get(k) || 0));
  }
  return { artists, genres, songs, counts };
}
function overlap<T>(a: Map<string, T>, b: Map<string, T>) {
  const shared = [...a.keys()].filter((k) => b.has(k)),
    left = [...a.keys()].filter((k) => !b.has(k)),
    right = [...b.keys()].filter((k) => !a.has(k));
  const union = shared.length + left.length + right.length;
  return {
    shared,
    left,
    right,
    union,
    score: a.size && b.size ? shared.length / union : null,
  };
}
export function compare(a: Library, b: Library) {
  const artists = overlap(a.artists, b.artists),
    songs = overlap(a.songs, b.songs),
    genres = overlap(a.genres, b.genres);
  const parts = [artists, songs, genres].map((v, i) => ({
    ...v,
    weight: v.score === null ? 0 : [40, 35, 25][i],
  }));
  const total = parts.reduce((s, v) => s + v.weight, 0);
  const score = total
    ? parts.reduce((s, v) => s + v.weight * (v.score || 0), 0) / total
    : null;
  const sum = (x: Library) => [...x.counts.values()].reduce((s, n) => s + n, 0);
  const na = sum(a),
    nb = sum(b);
  let min = 0,
    max = 0;
  if (na && nb)
    for (const k of new Set([...a.counts.keys(), ...b.counts.keys()])) {
      const u = (a.counts.get(k) || 0) / na,
        v = (b.counts.get(k) || 0) / nb;
      min += Math.min(u, v);
      max += Math.max(u, v);
    }
  const common = (k: string) =>
    Math.min(
      (a.counts.get(k) || 0) / (na || 1),
      (b.counts.get(k) || 0) / (nb || 1),
    );
  songs.shared.sort((x, y) => common(y) - common(x) || x.localeCompare(y));
  const aggregate = (lib: Library) => {
    const weights = new Map<string, number>();
    for (const [k, t] of lib.songs) {
      const artist = clean(t.artist);
      weights.set(
        artist,
        (weights.get(artist) || 0) + (lib.counts.get(k) || 0),
      );
    }
    return weights;
  };
  const aa = aggregate(a),
    bb = aggregate(b);
  const affinity = (k: string) =>
    Math.min((aa.get(k) || 0) / (na || 1), (bb.get(k) || 0) / (nb || 1));
  artists.shared.sort(
    (x, y) => affinity(y) - affinity(x) || x.localeCompare(y),
  );
  return {
    a,
    b,
    artists,
    songs,
    genres,
    parts,
    total,
    score,
    distribution: max ? min / max : null,
    topArtist: affinity(artists.shared[0]) ? artists.shared[0] : null,
    topSong: common(songs.shared[0]) ? songs.shared[0] : null,
  };
}
export type Match = ReturnType<typeof compare>;

export type Suggestion = PickSong & {
  reason: string;
  score: number;
  kind: "artist" | "song";
  origin: string;
  mbid?: string;
};
export type Candidate = PickSong & {
  origin: string;
  credits?: string[];
  mbid?: string;
};
export function discover(tracks: Track[], catalog: Candidate[]) {
  const genres = new Map<string, Set<string>>(),
    known = new Set<string>(),
    heard = new Set<string>(),
    links = new Map<string, string>(),
    pool = catalog.slice();
  const examples = new Map<string, string>();
  for (const t of tracks) {
    const k = clean(t.artist);
    if (t.times.size) {
      heard.add(pair(t));
      known.add(k);
    }
    if (t.genre && (t.times.size || t.saved)) {
      const tag = clean(t.genre);
      if (!genres.has(k)) genres.set(k, new Set());
      genres.get(k)!.add(tag);
      examples.set(tag, t.artist);
    }
    if (t.times.size || t.saved)
      for (const name of t.credits) {
        links.set(clean(name), t.artist + " on " + t.title);
        pool.push({ artist: name, title: "", origin: "Imported credit" });
      }
    if (!t.times.size)
      pool.push({
        ...compact(t),
        origin: "Unplayed library entry",
        credits: [...t.credits],
      });
  }
  const similar = new Map<string, Set<string>>();
  for (const c of pool)
    if (c.genre) {
      const k = clean(c.artist);
      if (!similar.has(k)) similar.set(k, new Set());
      similar.get(k)!.add(clean(c.genre));
    }
  const peers = new Map<string, { name: string; score: number }>();
  for (const [k, tags] of similar) {
    for (const tag of tags) {
      const name = examples.get(tag);
      if (!name || clean(name) === k) continue;
      const other = genres.get(clean(name))!;
      const common = [...tags].filter((t) => other.has(t)).length;
      const score = common / (tags.size + other.size - common);
      if ((peers.get(k)?.score || 0) < score) peers.set(k, { name, score });
    }
  }
  const found = new Map<string, Suggestion>();
  for (const c of pool) {
    const k = clean(c.artist),
      tag = clean(c.genre || ""),
      credit = Array.from(c.credits || []).find((s) => known.has(clean(s)));
    const reasons: string[] = [];
    let score = 0;
    if (links.has(k)) {
      reasons.push("Credited with " + links.get(k));
      score += 5;
    }
    if (credit && clean(credit) !== k) {
      reasons.push("Co-credited with " + credit);
      score += 5;
    }
    if (tag && examples.has(tag)) {
      reasons.push("Shares " + c.genre + " with " + examples.get(tag));
      score += 3;
    }
    const peer = peers.get(k);
    if (peer) {
      score += 2 * peer.score;
      reasons.push(
        "Artist genre overlap with " +
          peer.name +
          " " +
          Math.round(peer.score * 100) +
          "%",
      );
    }
    if (known.has(k)) {
      reasons.push("You have dated plays by " + c.artist);
      score += 2;
    }
    if (!score) continue;
    for (const kind of ["artist", "song"] as const) {
      if (kind === "artist" ? known.has(k) : !c.title || heard.has(pair(c)))
        continue;
      const id = kind === "artist" ? k : pair(c);
      if ((found.get(id)?.score || 0) >= score) continue;
      found.set(id, {
        ...c,
        kind,
        title: kind === "artist" ? "" : c.title,
        reason: reasons.join(". "),
        score,
      });
    }
  }
  return [...found.values()].sort(
    (a, b) => b.score - a.score || a.artist.localeCompare(b.artist),
  );
}
export const milestones = [
  "Visit Earth",
  "Visit five distinct artist systems",
  "Visit all available genre galaxies",
  "Travel through a wormhole",
  "Create a playlist constellation",
  "Explore Discovery Nebula",
  "Compare two universes",
  "Visit the space station",
  "Enter free flight",
  "Revisit an artist system",
];
export const titles = [
  "Space Cadet",
  "Cosmic Wanderer",
  "Galaxy Explorer",
  "Stellar Navigator",
  "Nebula Pioneer",
  "Universe Architect",
];
export type Progress = {
  enabled: boolean;
  done: number[];
  artists: string[];
  genres: string[];
};
export const empty: Progress = {
  enabled: false,
  done: [],
  artists: [],
  genres: [],
};
export function advance(
  p: Progress,
  id: number,
  value = "",
  all: string[] = [],
) {
  if (!p.enabled) return p;
  const result = { ...p, done: [...p.done] };
  function earn(i: number) {
    if (!result.done.includes(i)) result.done.push(i);
  }
  if (id === 1 && value) {
    if (p.artists.includes(value)) earn(9);
    else result.artists = [...p.artists, value];
    if (result.artists.length >= 5) earn(1);
  } else if (id === 2 && value) {
    result.genres = [...new Set([...p.genres, value])];
    if (all.length && all.every((g) => result.genres.includes(g))) earn(2);
  } else if (id >= 0 && id < 9 && id !== 1 && id !== 2) earn(id);
  return result;
}
export function exportList(l: List, type: string) {
  const escape = (s: string) =>
    '"' + s.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';
  const text = (s: string) => s.replace(/[\r\n]/g, " ");
  if (type === "csv")
    return (
      "artist,title,album,isrc\n" +
      l.items
        .map((t) => [t.artist, t.title, t.album, t.isrc].map(escape).join(","))
        .join("\n")
    );
  if (type === "m3u")
    return (
      "#EXTM3U\n" +
      l.items
        .map(
          (t) =>
            "#EXTINF:-1," +
            text(t.artist) +
            " - " +
            text(t.title) +
            "\nhttps://music.youtube.com/search?q=" +
            encodeURIComponent(t.artist + " " + t.title),
        )
        .join("\n")
    );
  return JSON.stringify(
    l.items.map((t) => ({
      artist: t.artist,
      title: t.title,
      genre: t.genre,
      album: t.album,
      isrc: t.isrc,
      recording_mbid: t.recordingId,
      playlist: l.name,
    })),
    null,
    2,
  );
}
