// Public, read-only MusicBrainz WS/2 recording lookup. No account or history leaves this server.
let next = 0;
const cache = new Map<string, { expires: number; summary: string }>();
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id")?.toLowerCase() || "";
  if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
    return new Response(null, { status: 400 });
  const prior = cache.get(id);
  if (prior && prior.expires > Date.now())
    return Response.json({ summary: prior.summary });
  if (Date.now() < next)
    return new Response(null, { status: 429, headers: { "Retry-After": "2" } });
  next = Date.now() + 1200;
  try {
    const res = await fetch(
      "https://musicbrainz.org/ws/2/recording/" +
        id +
        "?fmt=json&inc=artist-credits+releases+genres+recording-rels+artist-rels",
      {
        headers: {
          "User-Agent":
            "EchoSphere/3.0 (local personal music visualizer; http://127.0.0.1:3100/)",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(13000),
        redirect: "error",
      },
    );
    if (!res.ok) {
      if ([429, 503].includes(res.status))
        next =
          Date.now() +
          Math.max(60000, 1000 * (Number(res.headers.get("retry-after")) || 0));
      return new Response(null, { status: res.status === 404 ? 404 : 503 });
    }
    const item = await res.json();
    if (item.id !== id) return new Response(null, { status: 502 });
    const names = (values: string[]) =>
      [...new Set(values.filter(Boolean))].slice(0, 6).join(", ");
    const summary = [
      item.title,
      names(item["artist-credit"]?.map((c: any) => c.artist?.name) ?? []),
      names(item.genres?.map((g: any) => g.name) ?? []),
      names(item.releases?.map((r: any) => r.title) ?? []),
      names(
        item.relations?.map(
          (r: any) => r.type + " · " + (r.recording?.title || r.artist?.name),
        ) ?? [],
      ),
    ]
      .map((s, i) =>
        s
          ? ["Recording", "Credits", "Genre tags", "Releases", "Relationships"][
              i
            ] +
            " · " +
            s
          : "",
      )
      .filter(Boolean)
      .join("\n");
    if (cache.size >= 80) cache.delete(cache.keys().next().value!);
    cache.set(id, { summary, expires: Date.now() + 3600000 });
    return Response.json({ summary });
  } catch {
    return new Response(null, { status: 503 });
  }
}
