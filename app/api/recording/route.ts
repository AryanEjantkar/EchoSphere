// One shared queue for all optional public metadata lookups, per local Node process.
type Result = { status: number; data: Record<string, unknown> };
const pending = new Map<string, Promise<Result>>();
const cache = new Map<string, { until: number; data: Result }>();
let next = 0;
const respond = (status: number, message: string): Result => ({
  status,
  data: { message },
});
async function lookup(id: string, artist: boolean): Promise<Result> {
  if (Date.now() < next)
    return respond(429, "MusicBrainz is cooling down. Retry later.");
  next = Date.now() + 1200;
  const path = artist
    ? "recording?artist=" + id + "&limit=25&inc=artist-credits&fmt=json"
    : "recording/" +
      id +
      "?fmt=json&inc=artist-credits+releases+genres+recording-rels+artist-rels";
  try {
    const res = await fetch("https://musicbrainz.org/ws/2/" + path, {
      headers: {
        "User-Agent":
          "EchoSphere/4.0 (personal library explorer; http://127.0.0.1:3100/)",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(13000),
    });
    if (!res.ok) {
      if (res.status === 429 || res.status === 503) {
        const retry = res.headers.get("Retry-After") || "";
        next = Math.max(
          Date.now() + 60000,
          Number(retry)
            ? Date.now() + 1000 * Number(retry)
            : Date.parse(retry) || 0,
        );
      }
      return respond(
        res.status === 404 ? 404 : 503,
        res.status === 404
          ? "No exact public match."
          : "Public metadata unavailable. Local music is unaffected.",
      );
    }
    const item = await res.json();
    const credits = (r: any) =>
      (r["artist-credit"] || [])
        .filter((c: any) => c.artist?.id && c.artist?.name)
        .map((c: any) => ({ name: c.artist.name, id: c.artist.id }));
    if (artist) {
      const recordings = (item.recordings || [])
        .filter((r: any) => credits(r).some((c: any) => c.id === id))
        .map((r: any) => ({ id: r.id, title: r.title, credits: credits(r) }));
      return { status: 200, data: { recordings } };
    }
    if (item.id !== id)
      return respond(502, "Identifier mismatch. No metadata applied.");
    const names = (values: string[]) =>
      [...new Set(values.filter(Boolean))].slice(0, 6).join(", ");
    const artists = credits(item);
    const summary = [
      item.title,
      names(artists.map((c: any) => c.name)),
      names(item.genres?.map((g: any) => g.name) ?? []),
      names(item.releases?.map((r: any) => r.title) ?? []),
      names(
        item.relations
          ?.filter((r: any) => r.recording?.title || r.artist?.name)
          .map(
            (r: any) => r.type + " · " + (r.recording?.title || r.artist?.name),
          ) ?? [],
      ),
    ]
      .map((s, i) =>
        s
          ? [
              "Recording",
              "Credits",
              "Genre tags",
              "Releases",
              "Documented relationships",
            ][i] +
            " · " +
            s
          : "",
      )
      .filter(Boolean)
      .join("\n");
    return {
      status: 200,
      data: {
        summary,
        id,
        title: item.title,
        artists,
        genres: item.genres?.map((g: any) => g.name) ?? [],
        releases:
          item.releases?.map((r: any) => ({ title: r.title, date: r.date })) ??
          [],
        remixers:
          item.relations
            ?.filter((r: any) => r.type === "remixer" && r.artist?.id)
            .map((r: any) => ({ id: r.artist.id, name: r.artist.name })) ?? [],
        remixes:
          item.relations
            ?.filter(
              (r: any) =>
                r.type === "remix" &&
                r.direction === "backward" &&
                r.recording?.id,
            )
            .map((r: any) => r.recording.id) ?? [],
        relationshipCount: item.relations?.length || 0,
      },
    };
  } catch {
    next = Date.now() + 60000;
    return respond(503, "MusicBrainz unavailable. Try again later.");
  }
}
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    artist = q.has("artist"),
    id = q.get(artist ? "artist" : "id")?.toLowerCase() || "";
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
    return Response.json(
      { message: "A recording or artist MBID is required." },
      { status: 400 },
    );
  const key = (artist ? "a:" : "r:") + id;
  const prior = cache.get(key);
  if (prior && prior.until > Date.now())
    return Response.json({ ...prior.data.data, cached: true });
  let task = pending.get(key);
  if (!task) {
    task = lookup(id, artist)
      .then((result) => {
        if (result.status === 200) {
          if (cache.size >= 80) cache.delete(cache.keys().next().value!);
          cache.set(key, { data: result, until: Date.now() + 3600000 });
        }
        return result;
      })
      .finally(() => pending.delete(key));
    pending.set(key, task);
  }
  const result = await task;
  return Response.json(result.data, {
    status: result.status,
    headers:
      result.status === 429 || result.status === 503
        ? {
            "Retry-After": String(
              Math.max(1, Math.ceil((next - Date.now()) / 1000)),
            ),
          }
        : {},
  });
}
