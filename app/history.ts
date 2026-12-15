import type { Track } from "./cosmos";
export const day = 86400;
export const iso = (s: number) => new Date(s * 1000).toISOString().slice(0, 10);
export const start = (s: string) => Date.parse(s + "T00:00:00Z") / 1000;
export type Span = [number, number];
export function period(t: number, unit: string): Span {
  const d = new Date(t * 1000),
    y = d.getUTCFullYear(),
    m = d.getUTCMonth(),
    a = Math.floor(t / day) * day;
  if (unit === "Day") return [a, a + day];
  if (unit === "Week") {
    const mon = a - ((d.getUTCDay() + 6) % 7) * day;
    return [mon, mon + 7 * day];
  }
  if (unit === "Year")
    return [Date.UTC(y, 0) / 1000, Date.UTC(y + 1, 0) / 1000];
  return [Date.UTC(y, m) / 1000, Date.UTC(y, m + 1) / 1000];
}
export const label = ([a, b]: Span) => iso(a) + " – " + iso(b - 1);
export const key = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
type Counts = Map<string, number>;
function inc(c: Counts, k: string, n = 1) {
  c.set(k, (c.get(k) || 0) + n);
}
export const rank = (m: Counts) =>
  [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
export type Item = {
  artist: string;
  title: string;
  genre: string;
  album: string;
  plays: number;
};
export type Frame = {
  span: Span;
  items: Item[];
  days: [string, number][];
  sources: [string, number][];
  ms: number;
  measured: number;
  newArtists: string[];
  discoveries: string[];
};
export function indexHistory(tracks: Track[]) {
  const events: { time: number; i: number }[] = [],
    first = new Map<string, number>(),
    initial: number[] = [],
    names = new Map<string, string>();
  const display = (v: string) => {
    if (!names.has(key(v))) names.set(key(v), v);
    return names.get(key(v))!;
  };
  const catalog = tracks.map((t, i) => {
    initial[i] = Infinity;
    for (const time of t.times)
      if (time > 0 && time < 253402300800) {
        events.push({ time, i });
        initial[i] = Math.min(initial[i], time);
      }
    const artist = display(t.artist);
    first.set(artist, Math.min(first.get(artist) ?? Infinity, initial[i]));
    return {
      artist,
      title: t.title,
      genre: display(t.genre || ""),
      album: t.album || "",
    };
  });
  events.sort((a, b) => a.time - b.time);
  const cache = new Map<string, Frame>();
  function find(n: number) {
    let l = 0,
      r = events.length;
    while (l < r) {
      const m = (l + r) >>> 1;
      if (events[m].time < n) l = m + 1;
      else r = m;
    }
    return l;
  }
  const windows = new Map<string, Span[]>();
  function spans(unit: string) {
    if (!windows.has(unit)) {
      const list: Span[] = [];
      for (const e of events)
        if (!list.length || list.at(-1)![1] <= e.time)
          list.push(period(e.time, unit));
      windows.set(unit, list);
    }
    return windows.get(unit)!;
  }
  function read(span: Span, undated = false): Frame {
    const id = span.join("/") + undated;
    if (cache.has(id)) return cache.get(id)!;
    const counts = new Map<number, number>(),
      dates: Counts = new Map(),
      sources: Counts = new Map();
    let ms = 0,
      measured = 0;
    for (let j = find(span[0]), end = find(span[1]); j < end; j++) {
      const { time, i } = events[j],
        t = tracks[i];
      counts.set(i, (counts.get(i) || 0) + 1);
      inc(dates, iso(time));
      const duration = t.durations?.get(time);
      if (duration) {
        ms += duration;
        measured++;
      }
      for (const [source, set] of t.sourceTimes)
        if (set.has(time)) inc(sources, source.split(" · ")[0]);
    }
    if (undated)
      tracks.forEach((t, i) => {
        if (!t.times.size) counts.set(i, 0);
      });
    const items = [...counts]
      .map(([i, plays]) => ({ ...catalog[i], plays }))
      .sort((x, y) => y.plays - x.plays);
    const newArtists = [...new Set(items.map((x) => x.artist))].filter(
      (a) => first.get(a)! >= span[0] && first.get(a)! < span[1],
    );
    const discoveries = [...counts.keys()]
      .filter((i) => initial[i] >= span[0] && initial[i] < span[1])
      .sort((a, b) => initial[b] - initial[a])
      .map((i) => catalog[i].title);
    const f = {
      span,
      items,
      days: [...dates],
      sources: rank(sources),
      ms,
      measured,
      newArtists,
      discoveries,
    };
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(id, f);
    return f;
  }
  return { spans, read, first: events[0]?.time, last: events.at(-1)?.time };
}
const summaries = new WeakMap<Frame, ReturnType<typeof compute>>();
export function summarize(f: Frame) {
  if (!summaries.has(f)) summaries.set(f, compute(f));
  return summaries.get(f)!;
}
function compute(f: Frame) {
  const artists: Counts = new Map(),
    genres: Counts = new Map(),
    albums: Counts = new Map();
  let total = 0,
    known = 0,
    streak = 0,
    run = 0,
    last = -Infinity;
  for (const t of f.items) {
    inc(artists, t.artist, t.plays);
    total += t.plays;
    if (t.genre && t.plays) {
      inc(genres, t.genre, t.plays);
      known += t.plays;
    }
    if (t.album && t.plays) inc(albums, t.album, t.plays);
  }
  for (const [d] of f.days) {
    const t = start(d);
    run = t - last === day ? run + 1 : 1;
    last = t;
    streak = Math.max(streak, run);
  }
  const entropy = known
    ? genres.size === 1
      ? 0
      : Math.round(
          (-100 *
            [...genres.values()].reduce(
              (s, n) => s + (n / known) * Math.log(n / known),
              0,
            )) /
            Math.log(genres.size),
        )
    : null;
  const a = rank(artists),
    g = rank(genres),
    song = total ? f.items[0] : undefined;
  const dominant =
    song && song.plays >= total * 0.6
      ? song.title
      : a[0]?.[1] >= total * 0.6
        ? a[0]?.[0]
        : "";
  const eclipse =
    total >= 20 && f.days.length >= 3 && dominant
      ? dominant +
        " · " +
        (song!.plays >= total * 0.6 ? song!.plays : a[0][1]) +
        " of " +
        total +
        " plays across " +
        f.days.length +
        " observed days"
      : "";
  const peak = rank(new Map(f.days))[0];
  let spike = 0,
    when = "";
  f.days.forEach(([d, n], i) => {
    const prev = f.days[i - 1];
    if (prev && start(d) - start(prev[0]) === day && n - prev[1] > spike) {
      spike = n - prev[1];
      when = d;
    }
  });
  const repeats = total - f.items.filter((t) => t.plays).length;
  return {
    total,
    known,
    entropy,
    streak,
    artists: a,
    genres: g,
    albums: rank(albums),
    artist: total ? a[0][0] : "",
    genre: g[0]?.[0],
    song,
    eclipse,
    peak,
    repeats,
    spike: when
      ? when + " · +" + spike + " recorded plays"
      : "No rise between adjacent observed days",
    galaxies: new Set(f.items.map((t) => t.genre)).size,
    systems: new Set(f.items.map((t) => JSON.stringify([t.genre, t.artist])))
      .size,
    personality:
      total < 10
        ? "At least 10 plays required"
        : a[0][1] >= total * 0.5
          ? "Stellar Loyalist · at least half your plays feature " + a[0][0]
          : repeats >= total * 0.5
            ? "Repeat Listener · at least half your plays revisit songs in this period"
            : genres.size >= 3 && entropy! >= 75
              ? "Genre Voyager · 3+ observed genres with diversity ≥75"
              : "Cosmic Collector · more than half your plays represent distinct songs",
  };
}
export type Snap = {
  version: 5;
  demo: boolean;
  name: string;
  created: number;
  frame: Frame;
};
export const safe = (s: unknown): s is string =>
  typeof s === "string" &&
  s.length <= 300 &&
  !/[@\x00-\x1f]|https?:|bearer\s|(?:token|secret|password)\s*[:=]|[a-z0-9_-]{40,}/i.test(
    s,
  );
export function validateSnap(x: Snap, demo: boolean) {
  function check(ok: unknown) {
    if (!ok)
      throw Error(
        "Invalid snapshot or different demo mode. Check the file and remove private text.",
      );
  }
  const shape = (o: object, fields: string) =>
    check(o && Object.keys(o).sort().join(" ") === fields);
  const num = (v: number) => Number.isSafeInteger(v) && v >= 0;
  shape(x, "created demo frame name version");
  check(
    x.version === 5 &&
      x.demo === demo &&
      safe(x.name) &&
      x.name.trim() &&
      num(x.created) &&
      x.created < 8640000000000000,
  );
  const f = x.frame;
  shape(f, "days discoveries items measured ms newArtists sources span");
  check(
    Array.isArray(f.span) &&
      f.span.length === 2 &&
      f.span.every(num) &&
      f.span[1] > f.span[0] &&
      f.span[1] <= 253402300800 &&
      num(f.ms) &&
      num(f.measured),
  );
  check(
    Array.isArray(f.items) && f.items.length > 0 && f.items.length <= 100000,
  );
  let total = 0;
  for (const t of f.items) {
    shape(t, "album artist genre plays title");
    check(
      [t.artist, t.title, t.genre, t.album].every(safe) &&
        t.artist &&
        t.title &&
        num(t.plays) &&
        t.plays <= 1e8,
    );
    total += t.plays;
  }
  check(f.items.every((t, i) => !i || f.items[i - 1].plays >= t.plays));
  for (const list of [f.days, f.sources])
    check(
      Array.isArray(list) &&
        list.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            safe(p[0]) &&
            num(p[1]) &&
            p[1] > 0,
        ),
    );
  check(
    f.days.every(
      ([d], i) =>
        /^\d{4}-\d\d-\d\d$/.test(d) &&
        start(d) >= f.span[0] &&
        start(d) < f.span[1] &&
        iso(start(d)) === d &&
        (!i || f.days[i - 1][0] < d),
    ) &&
      f.days.reduce((s, p) => s + p[1], 0) === total &&
      f.measured <= total &&
      f.ms <= f.measured * 86400000,
  );
  for (const list of [f.newArtists, f.discoveries])
    check(
      Array.isArray(list) && list.length <= f.items.length && list.every(safe),
    );
  const knownArtists = new Set(
    f.items.filter((t) => t.plays).map((t) => t.artist),
  );
  check(
    new Set(f.newArtists).size === f.newArtists.length &&
      f.newArtists.every((a) => knownArtists.has(a)),
  );
  return x;
}
