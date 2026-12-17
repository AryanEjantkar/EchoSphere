import { createHash, randomBytes } from "node:crypto";
const origin = "http://127.0.0.1:3100";
const base = "/api/auth/spotify/";
const redirect = origin + base + "callback";
const cookie = "echo_spotify";
const scope = "user-library-read playlist-read-private";
const random = () => randomBytes(32).toString("base64url");
const headers = {
  "Cache-Control": "no-store, private",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
const json = (body: object, status = 200, extra = {}) =>
  Response.json(body, { status, headers: { ...headers, ...extra } });
const sessionCookie = (id: string, seconds: number) =>
  cookie +
  "=" +
  id +
  "; HttpOnly; SameSite=Lax; Path=" +
  base +
  "; Max-Age=" +
  seconds;
const send = (location: string, id = "", ttl = 0) =>
  new Response(null, {
    status: 303,
    headers: {
      ...headers,
      Location: location,
      "Set-Cookie": sessionCookie(id, ttl),
    },
  });
type Pending = { state: string; verifier: string; until: number };
type Session = {
  until: number;
  access: string;
  refresh: string;
  expires: number;
  name?: string;
  renew?: Promise<void>;
};
// Next dev can reload route modules between the callback and the viewer.
// Preserve only process-local state. Never persist tokens to disk.
type Store = {
  records: Map<string, Pending | Session>;
  retry: number;
  timer?: NodeJS.Timeout;
};
const runtime = process as NodeJS.Process & { echoSpotifyStore?: Store };
const store: Store = (runtime.echoSpotifyStore ??= {
  records: new Map(),
  retry: 0,
});
const records = store.records;
function purge() {
  for (const [k, v] of records) if (v.until <= Date.now()) records.delete(k);
}
store.timer ??= setInterval(purge, 60000).unref();
class Issue extends Error {
  code: string;
  status: number;
  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
function config() {
  const client = process.env.SPOTIFY_CLIENT_ID?.trim() || "";
  return {
    client,
    error: !client
      ? "missing"
      : !/^[a-zA-Z0-9]{32}$/.test(client)
        ? "client"
        : process.env.SPOTIFY_REDIRECT_URI !== redirect
          ? "redirect"
          : "",
  };
}
async function remote(
  url: string,
  options: RequestInit,
  report?: (status: number) => void,
) {
  if (store.retry > Date.now()) throw new Issue("limited", 429);
  try {
    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(12000),
      redirect: "error",
      cache: "no-store",
    });
    report?.(response.status);
    if (response.status === 429) {
      const value = response.headers.get("Retry-After");
      store.retry = Math.max(
        store.retry,
        Date.now() + 1000,
        value && /^\d+$/.test(value)
          ? Date.now() + 1000 * Number(value)
          : Date.parse(value || "") || Date.now() + 60000,
      );
      throw new Issue("limited", 429);
    }
    if (response.status === 401) throw new Issue("expired", 401);
    if (response.status === 403) throw new Issue("denied", 403);
    if (response.status === 404) throw new Issue("unavailable", 404);
    if (!response.ok && response.status !== 400)
      throw new Issue("unavailable", 502);
    const data = await response.json();
    if (!response.ok)
      throw new Issue(
        data.error === "invalid_grant"
          ? "expired"
          : data.error === "invalid_client"
            ? "client"
            : "rejected",
        data.error === "invalid_grant" ? 401 : 400,
      );
    return data;
  } catch (e) {
    if (e instanceof Issue) throw e;
    throw new Issue("network", 503);
  }
}
async function tokens(fields: Record<string, string>, old?: Session) {
  const d = await remote("https://accounts.spotify.com/api/token", {
    method: "POST",
    body: new URLSearchParams({ ...fields, client_id: config().client }),
  });
  if (
    typeof d?.access_token !== "string" ||
    !d.access_token ||
    !(Number(d.expires_in) > 0) ||
    !(d.refresh_token || old?.refresh)
  )
    throw new Issue("rejected");
  return {
    access: d.access_token,
    refresh: d.refresh_token || old.refresh,
    expires: Date.now() + Number(d.expires_in) * 1000,
  };
}
async function api(
  id: string,
  s: Session,
  path: string,
  report: (status: number) => void,
) {
  function live() {
    if (records.get(id) !== s || s.until <= Date.now())
      throw new Issue("expired", 401);
  }
  async function renew() {
    live();
    if (!s.renew)
      s.renew = tokens(
        { grant_type: "refresh_token", refresh_token: s.refresh },
        s,
      )
        .then((t) => {
          live();
          Object.assign(s, t);
        })
        .finally(() => {
          delete s.renew;
        });
    await s.renew;
  }
  if (s.expires < Date.now() + 30000) await renew();
  async function get() {
    live();
    const d = await remote(
      "https://api.spotify.com/v1/" + path,
      {
        headers: { Authorization: "Bearer " + s.access },
      },
      report,
    );
    live();
    return d;
  }
  const used = s.access;
  try {
    return await get();
  } catch (e) {
    if (!(e instanceof Issue) || e.status !== 401) throw e;
    if (used === s.access) await renew();
    return get();
  }
}
const valid = (id: unknown) =>
  typeof id === "string" && /^[A-Za-z0-9]{22}$/.test(id);
function page(data: any, kind: string, offset: number) {
  if (
    !Array.isArray(data?.items) ||
    data.offset !== offset ||
    data.items.length > 50 ||
    !(data.next === null || typeof data.next === "string")
  )
    throw new Issue("unavailable", 502);
  const items = new Map();
  for (const row of data.items) {
    const item =
      kind === "tracks"
        ? row?.track
        : kind === "albums"
          ? row?.album
          : kind === "playlists"
            ? row
            : (row?.item ?? row?.track);
    const type =
      kind === "playlists" ? "playlist" : kind === "albums" ? "album" : "track";
    if (
      !item ||
      item.type !== type ||
      !valid(item.id) ||
      !item.name ||
      typeof item.name !== "string" ||
      item.is_local
    )
      continue;
    const artists = Array.isArray(item.artists)
      ? item.artists
          .filter((a) => typeof a?.name === "string")
          .map((a) => a.name)
          .join(", ")
      : "";
    items.set(item.id, {
      id: item.id,
      type,
      title: item.name,
      artist: artists,
      artwork:
        type === "track"
          ? item.album?.images?.find((x: { url?: string }) =>
              x.url?.startsWith("https://i.scdn.co/"),
            )?.url
          : undefined,
      album:
        type === "track" && typeof item.album?.name === "string"
          ? item.album.name
          : "",
      source: "Spotify",
      saved: kind === "tracks",
      time: 0,
    });
  }
  if (!data.items.length && data.next) throw new Issue("unavailable", 502);
  return {
    items: [...items.values()],
    empty: data.items.length === 0 && offset === 0 && !data.next,
    next: data.next ? offset + data.items.length : null,
  };
}
async function handle(req: Request) {
  const url = new URL(req.url),
    action = url.pathname.slice(base.length),
    q = url.searchParams;
  if (
    req.headers.get("host") !== "127.0.0.1:3100" ||
    (req.method === "POST" && req.headers.get("origin") !== origin)
  )
    return json({ error: "origin" }, 403);
  if (
    !(["callback", "status"].includes(action)
      ? req.method === "GET"
      : req.method === "POST")
  )
    return json({}, 405);
  purge();
  const id =
    req.headers
      .get("cookie")
      ?.split(/; */)
      .find((c) => c.startsWith(cookie + "="))
      ?.slice(cookie.length + 1) || "";
  const record = records.get(id),
    session = record && "access" in record ? record : null;
  const { client, error } = config();
  if (action === "status")
    return json({
      connected: !!session,
      reason: session
        ? undefined
        : !id
          ? "noCookie"
          : !record
            ? "lost"
            : "pending",
      name: session?.name || "",
      error,
      until: session?.until,
    });
  if (action === "disconnect") {
    records.delete(id);
    return json({ connected: false }, 200, {
      "Set-Cookie": sessionCookie("", 0),
    });
  }
  const back = (reason: string) => send(origin + "/#spotify-" + reason);
  if (action === "start") {
    if (error) return back(error);
    records.delete(id);
    const key = random(),
      state = random(),
      verifier = random();
    records.set(key, { state, verifier, until: Date.now() + 600000 });
    const args = new URLSearchParams({
      response_type: "code",
      client_id: client,
      redirect_uri: redirect,
      state,
      scope,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      show_dialog: "true",
    });
    return send("https://accounts.spotify.com/authorize?" + args, key, 600);
  }
  if (action === "callback") {
    if (
      !record ||
      !("state" in record) ||
      q.get("state") !== record.state ||
      q.getAll("state").length !== 1
    )
      return new Response(null, {
        status: 303,
        headers: { ...headers, Location: origin + "/#spotify-state" },
      });
    records.delete(id);
    if (error) return back(error);
    if (q.has("error"))
      return back(
        q.get("error") === "access_denied" ? "cancelled" : "rejected",
      );
    if (!q.get("code") || q.getAll("code").length !== 1)
      return back("rejected");
    try {
      const t = await tokens({
        grant_type: "authorization_code",
        code: q.get("code")!,
        redirect_uri: redirect,
        code_verifier: record.verifier,
      });
      const key = random();
      records.set(key, { ...t, until: Date.now() + 8 * 3600000 });
      return send(origin + "/spotify", key, 28800);
    } catch (e) {
      return back(e instanceof Issue ? e.code : "network");
    }
  }
  if (action !== "library") return json({}, 404);
  if (error) return json({ error }, 400);
  if (!session) return json({ error: "expired" }, 401);
  const kind = q.get("kind") || "tracks",
    offset = Number(q.get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1000000)
    return json({ error: "invalid" }, 400);
  let upstream: number | undefined;
  const report = (n: number) => {
    upstream = n;
  };
  try {
    if (kind === "profile") {
      const profile = await api(id, session, "me", report);
      session.name =
        typeof profile?.display_name === "string" ? profile.display_name : "";
      return json({ name: session.name, upstream });
    }
    const path = ["albums", "playlists", "tracks"].includes(kind)
      ? "me/" + kind
      : valid(kind)
        ? "playlists/" + kind + "/items"
        : "";
    if (!path) return json({ error: "invalid" }, 400);
    const d = await api(
      id,
      session,
      path + "?limit=50&offset=" + offset,
      report,
    );
    return json({
      ...page(d, kind, offset),
      upstream,
      total: Number.isSafeInteger(d.total) ? d.total : null,
      received: d.items.length,
    });
  } catch (e) {
    const err = e instanceof Issue ? e : new Issue("network", 503);
    if (err.status === 401) records.delete(id);
    const seconds = Math.ceil((store.retry - Date.now()) / 1000);
    return json(
      { upstream, error: err.code, seconds: Math.max(0, seconds) },
      err.status,
      err.status === 429 ? { "Retry-After": String(seconds) } : {},
    );
  }
}
export const GET = handle;
export const POST = handle;
