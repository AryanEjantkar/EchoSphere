import Papa from "papaparse";
export const platforms = [
  "Spotify",
  "Apple Music",
  "YouTube Music",
  "Amazon Music",
  "SoundCloud",
  "Deezer",
  "TIDAL",
  "Pandora",
  "Qobuz",
  "Audiomack",
  "Bandcamp",
  "Napster",
  "JioSaavn",
  "Gaana",
  "Hungama Music",
  "Last.fm",
  "ListenBrainz",
  "Local music library",
  "JSON listening-history import",
  "CSV listening-history import",
  "M3U/M3U8 playlist import",
  "Manual playlist creation",
];
function playback(v: unknown) {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 && n <= 86400000 ? n : undefined;
}
export type Song = {
  genre?: string;
  artist: string;
  title: string;
  album: string;
  isrc: string;
  time: number;
  playedMs?: number;
  source: string;
  recordingId?: string;
  artistId?: string;
  playlist?: string;
  saved?: boolean;
  collaborators?: string[];
  versionOf?: string;
  versionType?: string;
};
export const norm = (s: string) =>
  s
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—]/g, "-")
    .replace(/\s+/g, " ");
const str = (x: any) => (typeof x === "string" ? x.trim() : "");
const mbid = (x: any) =>
  /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(str(x))
    ? str(x).toLowerCase()
    : undefined;
export function song(r: any, source: string): Song[] {
  if (!r || typeof r !== "object" || r["@attr"]?.nowplaying === "true")
    return [];
  const m = r.track_metadata ?? r;
  const ids = m.mbid_mapping ?? m.additional_info ?? {};
  const artist = str(
    m.artist?.["#text"] ||
      m.artist?.name ||
      m.artist ||
      m.artist_name ||
      m.artistName ||
      m.master_metadata_album_artist_name ||
      m["Artist Name"] ||
      m["Artist(s)"],
  );
  const title = str(
    m.title ||
      m.track ||
      m.track_name ||
      m.trackName ||
      m.master_metadata_track_name ||
      m["Song Name"] ||
      m["Track Name"] ||
      m["Track Description"] ||
      m["Song Title"] ||
      (r.date?.uts && m.name),
  );
  const t =
    r.listened_at ||
    r.timestamp ||
    r.ts ||
    r.endTime ||
    r.date?.uts ||
    r["Event Start Timestamp"] ||
    r["Play Date UTC"] ||
    r["Played At"] ||
    r["Date Played"];
  const time = !t
    ? 0
    : /^\d+$/.test(String(t))
      ? Number(t) * (Number(t) < 1e11 ? 1000 : 1)
      : Date.parse(
          r.endTime && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t)
            ? t.replace(" ", "T") + "Z"
            : String(t),
        );
  const code = str(m.isrc || m.ISRC || m.additional_info?.isrc)
    .replace(/-/g, "")
    .toUpperCase();
  const recordingId = mbid(m.recording_mbid || ids.recording_mbid);
  const artistId = mbid(
    m.artist_mbid ||
      (ids.artist_mbids?.length === 1 ? ids.artist_mbids[0] : undefined),
  );
  return artist && title && Number.isFinite(new Date(time).getTime())
    ? [
        {
          artist,
          title,
          genre: str(m.genre || m.additional_info?.genre),
          time,
          playedMs: playback(r.ms_played ?? r.msPlayed ?? r.played_ms),
          album: str(
            m.album?.["#text"] ||
              m.album ||
              m.release_name ||
              m.master_metadata_album_album_name ||
              m["Album Name"],
          ),
          isrc: /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code) ? code : "",
          source,
          playlist:
            str(m.playlist) ||
            (source === "Manual playlist creation" ? "Manual playlist" : ""),
          saved: /^(true|1|yes)$/i.test(
            String(m.saved ?? m.liked ?? m.loved ?? ""),
          ),
          collaborators: (Array.isArray(m.collaborators)
            ? m.collaborators
            : str(m.collaborators).split("|")
          )
            .map(str)
            .filter(Boolean),
          versionOf: str(m.version_of).toLowerCase(),
          versionType: str(m.version_type).toLowerCase(),
          recordingId,
          artistId,
        },
      ]
    : [];
}
function adapt(r: any, source: string) {
  if (!r || typeof r !== "object") return [];
  if (r.header && r.titleUrl && r.time) {
    if (
      r.header !== "YouTube Music" &&
      !/^https:\/\/music\.youtube\.com\//.test(r.titleUrl)
    )
      return [];
    const credit = str(r.subtitles?.[0]?.name);
    if (!/ - Topic$/i.test(credit) || !/^Watched /i.test(str(r.title)))
      return [];
    return song(
      {
        artist: credit.replace(/ - Topic$/i, ""),
        title: r.title.replace(/^Watched /i, ""),
        timestamp: r.time,
      },
      source,
    );
  }
  if (
    r["Event Type"] &&
    !/^(play|playback|stream)$/i.test(str(r["Event Type"]))
  )
    return [];
  if (r.ms_played === 0 || r.msPlayed === 0) return [];
  return song(r, source);
}
export function parse(input: string, name: string, source: string) {
  let rows: any[];
  if (/\.json$/i.test(name)) {
    const j = JSON.parse(input.replace(/^\uFEFF/, ""));
    rows =
      j?.payload?.listens ??
      j?.listens ??
      j?.recenttracks?.track ??
      j?.tracks ??
      j;
  } else if (/\.csv$/i.test(name))
    rows = Papa.parse(input, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) =>
        /^(genre|artist|title|track|album|timestamp|isrc)$/i.test(h.trim())
          ? h.trim().toLowerCase()
          : h.trim(),
    }).data;
  else if (/\.m3u8?$/i.test(name)) {
    rows = [];
    let tag = "";
    for (let l of input.split(/\r?\n/).map((l) => l.trim())) {
      if (l.startsWith("#EXTINF:")) tag = l.slice(l.indexOf(",") + 1);
      else if (l && !l.startsWith("#")) {
        const [artist, ...rest] = (
          tag ||
          l
            .split(/[\\/]/)
            .pop()!
            .replace(/\.\w+$/, "")
        ).split(" - ");
        rows.push({
          playlist: name.replace(/\.m3u8?$/i, ""),
          artist: rest.length ? artist : "Unknown artist",
          title: rest.length ? rest.join(" - ") : artist,
        });
        tag = "";
      }
    }
  } else throw Error("Select JSON, CSV, M3U or M3U8.");
  if (!Array.isArray(rows)) throw Error("Expected a JSON array of tracks.");
  return rows.flatMap((r) => adapt(r, source));
}
export async function publicListens(username: string, verified = false) {
  const user = username.trim();
  if (!user || user.length > 128 || /^[.]+$|[\/\\\x00-\x1f]/.test(user))
    throw Error("Enter a valid ListenBrainz username.");
  const res = await fetch(
    "https://api.listenbrainz.org/1/user/" +
      encodeURIComponent(user) +
      "/listens?count=100",
    {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!res.ok)
    throw Error(
      res.status === 404
        ? "Profile not found."
        : res.status === 429
          ? "ListenBrainz rate limit reached. Please try later."
          : "ListenBrainz unavailable. Try again later.",
    );
  const payload = (await res.json()).payload;
  if (!Array.isArray(payload?.listens))
    throw Error("Unexpected ListenBrainz response.");
  const source =
    "ListenBrainz · " +
    (verified ? "Signed in · " : "") +
    (str(payload.user_id) || user);
  return payload.listens
    .flatMap((r: any) => song(r, source))
    .filter((r: Song) => r.time > 0);
}
export function merge(rows: Song[], incoming: Song[]) {
  const observations = new Map<string, Song>();
  for (const r of [...rows, ...incoming]) {
    const key = JSON.stringify([
      r.source,
      r.time,
      norm(r.artist),
      norm(r.title),
      norm(r.album),
      r.isrc,
      r.recordingId,
      r.artistId,
      r.playlist,
      r.saved,
      r.collaborators,
      r.versionOf,
      r.versionType,
    ]);
    const prior = observations.get(key);
    if (!prior || (!prior.genre && r.genre)) observations.set(key, r);
  }
  return [...observations.values()];
}
export function group(rows: Song[]) {
  // Only bridge missing identifiers if the match has a single candidate.
  const codes = new Map<string, Set<string>>(),
    aliases = new Map<string, string>(),
    links = new Map<string, Set<string>>();
  function put(map: Map<string, Set<string>>, key: string, id: string) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key)!.add(id);
  }
  function unique(set?: Set<string>) {
    return set?.size === 1 ? set.values().next().value : undefined;
  }
  for (const r of rows) {
    if (r.artistId && !aliases.has(r.artistId))
      aliases.set(r.artistId, r.artist);
    if (r.recordingId && r.isrc) put(links, r.recordingId, r.isrc);
  }
  const artist = (r: Song) =>
    r.artistId ? aliases.get(r.artistId)! : r.artist;
  const key = (r: Song) => JSON.stringify([norm(artist(r)), norm(r.title)]);
  const stable = (r: Song) =>
    r.isrc ||
    (r.recordingId && (unique(links.get(r.recordingId)) || r.recordingId));
  for (const r of rows) {
    const id = stable(r);
    if (id) put(codes, key(r), id);
  }
  const groups = new Map<
    string,
    Song & {
      versionConflict?: boolean;
      ordinal: number;
      uid: string;
      memberships: Set<string>;
      credits: Set<string>;
      durations: Map<number, number>;
      sourceTimes: Map<string, Set<number>>;
      sources: Set<string>;
      times: Set<number>;
      albums: Map<string, string>;
    }
  >();
  for (const r of rows) {
    const k = key(r),
      id = stable(r) || unique(codes.get(k)) || k;
    if (!groups.has(id))
      groups.set(id, {
        ...r,
        artist: artist(r),
        ordinal: groups.size,
        uid: id,
        memberships: new Set(),
        credits: new Set(),
        durations: new Map(),
        sourceTimes: new Map(),
        sources: new Set(),
        times: new Set(),
        albums: new Map(),
      });
    const g = groups.get(id)!;
    if (!g.genre && r.genre) g.genre = r.genre;
    if (!g.isrc && r.isrc) g.isrc = r.isrc;
    g.sources.add(r.source);
    if (!g.recordingId) g.recordingId = r.recordingId;
    if (r.saved) g.saved = true;
    if (r.playlist) g.memberships.add(r.playlist);
    for (const credit of r.collaborators || []) g.credits.add(credit);
    if (
      r.versionOf &&
      r.versionType &&
      g.versionOf &&
      (g.versionOf !== r.versionOf || g.versionType !== r.versionType)
    ) {
      g.versionConflict = true;
      delete g.versionOf;
      delete g.versionType;
    }
    if (r.versionOf && r.versionType && !g.versionOf && !g.versionConflict) {
      g.versionOf = r.versionOf;
      g.versionType = r.versionType;
    }
    if (r.time) {
      if (r.playedMs) {
        const sec = Math.floor(r.time / 1000);
        if (!g.durations.has(sec)) g.durations.set(sec, r.playedMs);
      }
      if (!g.sourceTimes.has(r.source)) g.sourceTimes.set(r.source, new Set());
      g.sourceTimes.get(r.source)!.add(Math.floor(r.time / 1000));
    }
    if (r.time) g.times.add(Math.floor(r.time / 1000));
    if (r.album) g.albums.set(norm(r.album), r.album);
  }
  return [...groups.values()].sort((a, b) => b.times.size - a.times.size);
}
export const demo = [
  "Beach House|Space Song|Depression Cherry",
  "Beach House|Myth|Bloom",
  "M83|Midnight City|Hurry Up, We’re Dreaming",
  "M83|Wait|Hurry Up, We’re Dreaming",
  "ODESZA|A Moment Apart|A Moment Apart",
  "Daft Punk|Voyager|Discovery",
  "Daft Punk|Veridis Quo|Discovery",
  "The Weeknd|Starboy|Starboy",
  "SZA|Saturn|Saturn",
  "Coldplay|Yellow|Parachutes",
  "Coldplay|Sparks|Parachutes",
  "Tame Impala|Borderline|The Slow Rush",
  "Frank Ocean|Pink + White|Blonde",
  "Lorde|Ribs|Pure Heroine",
  "Arctic Monkeys|505|Favourite Worst Nightmare",
  "Kavinsky|Nightcall|OutRun",
].flatMap((s, i) => {
  const [artist, title, album] = s.split("|");
  return Array.from(
    { length: 25 - i },
    (_, j) =>
      song(
        {
          artist,
          title,
          album,
          genre: [
            "Dream Pop",
            "Dream Pop",
            "Electronic",
            "Electronic",
            "Electronic",
            "Electronic",
            "Electronic",
            "R&B",
            "R&B",
            "Alternative",
            "Alternative",
            "Alternative",
            "R&B",
            "Dream Pop",
            "Alternative",
            "Electronic",
          ][i],
          timestamp: 1700000000 + i * 32000 + j * 864000,
        },
        "Demo",
      )[0],
  );
});
