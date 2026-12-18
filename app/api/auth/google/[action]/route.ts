import { NextRequest } from "next/server";
import { randomBytes, createHash } from "node:crypto";
import { Notice, readArchive } from "../archive";
import type { Watch, Video } from "../../../../youtube/model";
const preview =
  process.env.NODE_ENV === "development" && process.env.PORT === "3101";
const cookieName = preview ? "echoGooglePreview" : "echoGoogle";
const origin = preview ? "http://127.0.0.1:3101" : "http://127.0.0.1:3100",
  redirect_uri = origin + "/api/auth/google/callback";
const scopes = {
  library: "https://www.googleapis.com/auth/youtube.readonly",
  history: "https://www.googleapis.com/auth/dataportability.myactivity.youtube",
};
type Mode = keyof typeof scopes;
type Grant = {
  profile: string;
  access: string;
  refresh?: string;
  expires: number;
  renewing?: Promise<void>;
  job?: string;
  events?: Watch[];
  busy?: boolean;
};
type Session = {
  until: number;
  pending?: { state: string; verifier: string; mode: Mode; expires: number };
  library?: Grant;
  history?: Grant;
  notice?: string;
};
const root = globalThis as typeof globalThis & {
  googleCleanup?: NodeJS.Timeout;
  echoGoogle?: Map<string, Session>;
};
const sessions = (root.echoGoogle ??= new Map<string, Session>());
const ttl = 86400000;
root.googleCleanup ??= setInterval(() => {
  for (const [id, s] of sessions) if (s.until < Date.now()) sessions.delete(id);
}, 60000).unref();
const nonce = () => randomBytes(32).toString("base64url");
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
const cookie = (id: string) =>
  cookieName +
  "=" +
  id +
  "; HttpOnly; SameSite=Lax; Path=/api/auth/google/; Max-Age=" +
  (id ? 86400 : 0);
const go = (location: string, id?: string) =>
  new Response(null, {
    status: 303,
    headers: {
      ...headers,
      location,
      ...(id !== undefined ? { "Set-Cookie": cookie(id) } : {}),
    },
  });
function code(s: unknown) {
  return typeof s === "string" && /^[A-Za-z_][A-Za-z0-9_]{1,47}$/.test(s)
    ? s
    : "unknown_error";
}
function message(e: unknown) {
  return e instanceof Notice
    ? e.message
    : "Unable to reach Google or read its response. Check the connection and retry.";
}
async function request(
  label: string,
  url: string,
  options: RequestInit,
  retry?: () => Promise<any>,
): Promise<any> {
  const r = await fetch(url, {
    ...options,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(25000),
  });
  if (r.status === 401 && retry) return retry();
  const body = await r.json().catch(() => null);
  if (!r.ok) {
    const err = body?.error;
    const reason = code(
      err?.errors?.[0]?.reason ??
        err?.details?.[0]?.reason ??
        err?.status ??
        err,
    );
    throw new Notice(
      label +
        " HTTP " +
        r.status +
        " · " +
        reason +
        ". " +
        (/quota|limit/i.test(reason) || r.status === 429
          ? "Wait for quota to reset."
          : r.status === 403
            ? "Check enabled APIs, account eligibility, testing access and permissions."
            : "Reconnect or retry."),
    );
  }
  if (!body) throw new Notice(label + " returned no JSON. Retry.");
  return body;
}
async function token(
  mode: Mode,
  fields: Record<string, string>,
  old?: Grant,
): Promise<Grant> {
  const t = await request(
    "Google OAuth",
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      body: new URLSearchParams({
        ...fields,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      }),
    },
  );
  if (
    !t.access_token ||
    ((!old || t.scope) && !t.scope?.split(" ").includes(scopes[mode]))
  )
    throw new Notice(
      "Required " +
        mode +
        " scope was not granted. Connect again and allow read access.",
    );
  return {
    profile: old?.profile || nonce(),
    access: t.access_token,
    refresh: t.refresh_token || old?.refresh,
    expires: Date.now() + 1000 * t.expires_in,
  };
}
async function api(
  g: Grant,
  mode: Mode,
  url: string,
  data?: object,
  again = false,
): Promise<any> {
  if (again || Date.now() + 30000 >= g.expires) {
    if (!g.refresh)
      throw new Notice("Google access expired. Reconnect " + mode + ".");
    await (g.renewing ??= token(
      mode,
      { grant_type: "refresh_token", refresh_token: g.refresh },
      g,
    )
      .then((t) => {
        Object.assign(g, t);
      })
      .finally(() => {
        delete g.renewing;
      }));
  }
  return request(
    url.split("/").pop()!.split("?")[0],
    url,
    {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + g.access,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    },
    again ? undefined : () => api(g, mode, url, data, true),
  );
}
type Item = {
  id: string;
  snippet: {
    thumbnails?: Record<string, { url: string }>;
    channelId: string;
    channelTitle: string;
    title: string;
    categoryId?: string;
    resourceId?: { videoId: string };
  };
  status?: { privacyStatus: string };
};
function video({ id, snippet: s }: Item): Video {
  const images = ["default", "medium", "high", "standard", "maxres"].flatMap(
    (size) => {
      const url = s.thumbnails?.[size]?.url;
      return url?.startsWith("https://i.ytimg.com/") ? [{ size, url }] : [];
    },
  );
  return {
    id,
    title: s.title,
    images,
    artwork: images.find((x) => x.size === "medium")?.url ?? images.at(-1)?.url,
    channel: s.channelTitle,
    channelId: s.channelId,
    categoryId: s.categoryId,
  };
}
async function library(
  g: Grant,
  action: string,
  q: URLSearchParams,
  s: Session,
) {
  const yt = (endpoint: string, params: Record<string, string>) =>
    api(
      g,
      "library",
      "https://www.googleapis.com/youtube/v3/" +
        endpoint +
        "?" +
        new URLSearchParams({ part: "snippet", ...params }),
    );
  const pageToken = q.get("next") || "";
  const list = q.get("list") || "";
  async function metadata(ids: string[]) {
    const videos: Video[] = [];
    for (let n = 0; n < ids.length; n += 50) {
      const r = await yt("videos", { id: ids.slice(n, n + 50).join(",") });
      videos.push(...r.items.map(video));
    }
    return videos;
  }
  if (action === "matches") {
    const events = s.history?.events;
    if (!events) throw new Notice("Request your activity archive first.");
    const offset = Number(pageToken) || 0,
      all = [...new Set(events.map((x) => x.id))];
    const ids = all.slice(offset, offset + 250);
    return {
      videos: await metadata(ids),
      next: offset + 250 < all.length ? String(offset + 250) : "",
    };
  }
  if (action === "channel")
    return {
      channels: (
        await yt("channels", { mine: "true", maxResults: "50" })
      ).items.map((x: Item) => x.snippet.title),
    };
  if (action === "items" && !/^[\w-]{1,150}$/.test(list))
    throw new Notice("Choose a valid playlist.");
  const playlists = action === "playlists";
  const params: Record<string, string> = playlists
    ? { mine: "true", part: "snippet,status" }
    : action === "items"
      ? { playlistId: list }
      : { myRating: "like" };
  const items: Item[] = [];
  let next = pageToken;
  for (let i = 0; i < 5; i++) {
    const result = await yt(
      playlists ? "playlists" : action === "items" ? "playlistItems" : "videos",
      { ...params, maxResults: "50", ...(next ? { pageToken: next } : {}) },
    );
    items.push(...result.items);
    next = result.nextPageToken || "";
    if (!next) break;
  }
  if (playlists)
    return {
      lists: items.map((x) => ({
        id: x.id,
        title: x.snippet.title,
        privacy: x.status?.privacyStatus,
      })),
      next,
    };
  if (action === "items") {
    const ids = [
      ...new Set(items.flatMap((x) => x.snippet.resourceId?.videoId ?? [])),
    ];
    const videos = await metadata(ids);
    return {
      videos,
      next,
      received: items.length,
      missing:
        items.filter((x) => !x.snippet.resourceId?.videoId).length +
        ids.length -
        videos.length,
    };
  }
  return { videos: items.map(video), next, received: items.length };
}
async function archive(g: Grant) {
  if (g.busy) return { state: "IN_PROGRESS" };
  g.busy = true;
  try {
    const base = "https://dataportability.googleapis.com/v1/";
    if (!g.events) {
      if (!g.job)
        g.job = (
          await api(g, "history", base + "portabilityArchive:initiate", {
            resources: ["myactivity.youtube"],
          })
        ).archiveJobId;
      if (!g.job) throw new Notice("Google returned no archive job ID.");
      const status = await api(
        g,
        "history",
        base +
          "archiveJobs/" +
          encodeURIComponent(g.job) +
          "/portabilityArchiveState",
      );
      if (status.state === "IN_PROGRESS") return { state: status.state };
      if (status.state !== "COMPLETE")
        throw new Notice(
          "Google archive " +
            code(status.state) +
            ". Reconnect history to request another export.",
        );
      g.events = await readArchive(status.urls);
    }
    return { state: "COMPLETE", events: g.events };
  } finally {
    g.busy = false;
  }
}

async function handle(req: NextRequest) {
  const action = req.nextUrl.pathname.split("/").pop()!,
    q = req.nextUrl.searchParams;
  const post = req.method === "POST";
  if (
    req.headers.get("host") !== new URL(origin).host ||
    (post && req.headers.get("origin") !== origin)
  )
    return json({ error: "Open " + origin }, 403);
  const id = req.cookies.get(cookieName)?.value || "";
  let s = sessions.get(id);
  if (s && s.until < Date.now()) {
    sessions.delete(id);
    s = undefined;
  }
  const mode: Mode = q.get("mode") === "history" ? "history" : "library";
  const client_id = process.env.GOOGLE_CLIENT_ID;
  if (!post && action === "callback") {
    const pending = s?.pending;
    if (
      !s ||
      !pending ||
      pending.state !== q.get("state") ||
      pending.expires < Date.now()
    )
      return go("/youtube?invalid=1");
    delete s.pending;
    try {
      if (q.has("error"))
        throw new Notice(
          "Google " +
            pending.mode +
            " · " +
            code(q.get("error")) +
            ". Check test user access and requested permissions.",
        );
      if (!q.get("code"))
        throw new Notice("Missing Google authorization code. Retry.");
      s[pending.mode] = await token(pending.mode, {
        grant_type: "authorization_code",
        code: q.get("code")!,
        code_verifier: pending.verifier,
        redirect_uri,
      });
      delete s.notice;
    } catch (e) {
      s.notice = message(e);
    }
    return go("/youtube?mode=" + pending.mode);
  }
  if (!post && action === "status")
    return json({
      profile: s?.library?.profile,
      library: !!s?.library,
      history: !!s?.history,
      notice: s?.notice,
    });
  if (!post) return json({ error: "Use POST" }, 405);
  if (action === "start") {
    if (
      !client_id ||
      !process.env.GOOGLE_CLIENT_SECRET ||
      (!preview && process.env.GOOGLE_REDIRECT_URI !== redirect_uri)
    )
      return go("/youtube?config=1");
    const sid = s ? id : nonce();
    s ??= { until: 0 };
    const verifier = nonce(),
      state = nonce();
    s.until = Date.now() + ttl;
    s.pending = { mode, state, verifier, expires: Date.now() + 600000 };
    sessions.set(sid, s);
    return go(
      "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id,
          redirect_uri,
          response_type: "code",
          scope: scopes[mode],
          include_granted_scopes: "false",
          prompt: "consent select_account",
          access_type: mode === "history" ? "online" : "offline",
          state,
          code_challenge_method: "S256",
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
        }),
      sid,
    );
  }
  if (action === "disconnect") {
    sessions.delete(id);
    const results = await Promise.allSettled(
      [s?.library, s?.history].filter(Boolean).map((g) =>
        fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          body: new URLSearchParams({ token: g!.refresh || g!.access }),
          redirect: "error",
          signal: AbortSignal.timeout(12000),
        }),
      ),
    );
    return Response.json(
      { warning: results.some((x) => x.status === "rejected" || !x.value.ok) },
      { headers: { ...headers, "Set-Cookie": cookie("") } },
    );
  }
  try {
    if (action === "archive" && s?.history)
      return json(await archive(s.history));
    if (
      s?.library &&
      ["likes", "playlists", "items", "channel", "matches"].includes(action)
    )
      return json(await library(s.library, action, q, s));
    return json(
      {
        error:
          "Connect your Google account again. Local sessions expire after 24 hours or a server restart.",
      },
      401,
    );
  } catch (e) {
    return json({ error: message(e) }, 502);
  }
}
export { handle as GET, handle as POST };
