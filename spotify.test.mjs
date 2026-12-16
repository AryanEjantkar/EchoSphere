import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { GET, POST } from "./app/api/auth/spotify/[action]/route.ts";
const origin = "http://127.0.0.1:3100",
  base = origin + "/api/auth/spotify/";
const req = (path, cookie = "", method = "POST", site = origin) =>
  (method === "POST" ? POST : GET)(
    new Request(base + path, {
      method,
      headers: { host: "127.0.0.1:3100", origin: site, cookie },
    }),
  );
const status = (c) => req("status", c, "GET").then((r) => r.json());
const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
const callback = (c, state, params = "code=fixture") =>
  req("callback?state=" + state + "&" + params, c, "GET");
function setup() {
  process.env.SPOTIFY_CLIENT_ID = "a".repeat(32);
  process.env.SPOTIFY_REDIRECT_URI = base + "callback";
}
async function login() {
  setup();
  const r = await req("start"),
    url = new URL(r.headers.get("location")),
    q = url.searchParams;
  assert.equal(url.origin, "https://accounts.spotify.com");
  assert.equal(q.get("scope"), "user-library-read playlist-read-private");
  assert.equal(q.get("redirect_uri"), base + "callback");
  assert.equal(q.get("code_challenge_method"), "S256");
  assert.match(r.headers.get("set-cookie"), /HttpOnly; SameSite=Lax/);
  return {
    c: cookie(r),
    state: q.get("state"),
    challenge: q.get("code_challenge"),
  };
}
test("Spotify configuration and origin check", async () => {
  setup();
  process.env.SPOTIFY_CLIENT_ID = "";
  assert.equal((await status()).error, "missing");
  process.env.SPOTIFY_CLIENT_ID = "bad";
  assert.equal((await status()).error, "client");
  setup();
  process.env.SPOTIFY_REDIRECT_URI = origin;
  assert.equal((await status()).error, "redirect");
  assert.equal(
    (await req("start", "", "POST", "https://example.org")).status,
    403,
  );
});
test("Spotify state, cancellation, expiry and callback replay", async (t) => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const { c, state } = await login();
  assert.match(
    (await callback(c, "wrong")).headers.get("location"),
    /#spotify-state/,
  );
  assert.match(
    (await callback(c, state, "error=access_denied")).headers.get("location"),
    /cancelled/,
  );
  assert.match(
    (await callback(c, state)).headers.get("location"),
    /#spotify-state/,
  );
  const x = await login();
  now += 601000;
  assert.match(
    (await callback(x.c, x.state)).headers.get("location"),
    /#spotify-state/,
  );
});
test("Offline Spotify HTTP fixtures · PKCE, pagination, duplicate, refresh rotation, disconnect", async (t) => {
  const auth = await login();
  let now = Date.now(),
    n = 0;
  t.mock.method(Date, "now", () => now);
  const track = {
    name: "Fixture",
    id: "z".repeat(22),
    type: "track",
    artists: [{ name: "Test" }],
    album: { name: "Album" },
  };
  const api = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    api.push([url, init]);
    if (url.endsWith("/token")) {
      n++;
      return Response.json({
        access_token: "fixture" + n,
        refresh_token: "rotation" + n,
        expires_in: 90,
      });
    }
    if (url.endsWith("/me"))
      return Response.json({ display_name: "Fixture", email: "ignored" });
    if (url.includes("offset=2"))
      return Response.json({ items: [], offset: 2, next: null });
    if (url.includes("/items?"))
      return Response.json({ items: [{ item: track }], offset: 0, next: null });
    return Response.json({
      items: [{ track }, { track }],
      offset: 0,
      next: "ignored",
    });
  });
  const r = await callback(auth.c, auth.state),
    c = cookie(r);
  assert.equal(r.headers.get("location"), origin + "/spotify");
  assert.notEqual(c, auth.c);
  assert.equal(
    createHash("sha256")
      .update(api[0][1].body.get("code_verifier"))
      .digest("base64url"),
    auth.challenge,
  );
  assert.equal((await status(auth.c)).connected, false);
  assert.deepEqual(await (await req("library?kind=profile", c)).json(), {
    upstream: 200,
    name: "Fixture",
  });
  const data = await (await req("library", c)).json();
  assert.equal(data.received, 2); assert.equal(data.upstream, 200); assert.equal(data.items.length, 1);
  assert.equal(data.next, 2);
  assert.equal(data.items[0].time, 0);
  assert.ok(data.items[0].saved);
  now += 91000;
  await Promise.all([req("library?offset=2", c), req("library?offset=2", c)]);
  assert.equal(n, 2);
  now += 91000;
  assert.equal(
    (await (await req("library?kind=" + track.id, c)).json()).items[0].saved,
    false,
  );
  assert.equal(
    api
      .filter((a) => a[0].endsWith("/token"))
      .at(-1)[1]
      .body.get("refresh_token"),
    "rotation2",
  );
  assert.equal(JSON.stringify(await status(c)).includes("rotation"), false);
  await req("disconnect", c);
  assert.equal((await status(c)).connected, false);
  assert.equal((await req("library", c)).status, 401);
});
test("Offline Spotify HTTP fixtures · empty vs unavailable, 403, network, 429 cooldown and revocation", async (t) => {
  let now = Date.now(),
    mode = 200,
    calls = 0;
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async (url) => {
    calls++;
    if (url.endsWith("/token"))
      return mode === 401
        ? Response.json({ error: "invalid_grant" }, { status: 400 })
        : Response.json({
            access_token: "fixture",
            refresh_token: "test",
            expires_in: 3600,
          });
    if (mode === 0) throw Error("offline");
    return Response.json(
      { items: [], next: null, offset: 0 },
      { status: mode, headers: { "Retry-After": "15" } },
    );
  });
  const a = await login(),
    c = cookie(await callback(a.c, a.state));
  assert.equal((await (await req("library", c)).json()).empty, true);
  for (mode of [403, 404, 0, 429])
    assert.equal((await req("library", c)).status, mode || 503);
  const count = calls;
  assert.equal((await req("library", c)).headers.get("Retry-After"), "15");
  assert.equal(calls, count);
  now += 16000;
  mode = 401;
  assert.equal((await req("library", c)).status, 401);
  assert.equal((await status(c)).connected, false);
});
