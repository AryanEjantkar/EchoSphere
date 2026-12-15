import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";

export const runtime = "nodejs";
const origin = "http://127.0.0.1:3100";
const callback = origin + "/api/identity";
const issuer = "https://musicbrainz.org/oauth2/";
const key = "echo_identity";
const client_id = process.env.MUSICBRAINZ_CLIENT_ID || "";
const client_secret = process.env.MUSICBRAINZ_CLIENT_SECRET || "";
const ready = Boolean(client_id && client_secret);
const random = () => randomBytes(32).toString("base64url");
const entries = new Map<
  string,
  { expires: number; state?: string; verifier?: string; user?: string }
>();
const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
function json(body: object, status = 200) {
  return NextResponse.json(body, { status, headers });
}
function local(req: NextRequest) {
  return req.headers.get("host") === "127.0.0.1:3100";
}
function purge() {
  for (const [id, record] of entries)
    if (record.expires < Date.now()) entries.delete(id);
}
function redirect(url: string, id = "", ttl = 0) {
  const res = NextResponse.redirect(url, { status: 303, headers });
  res.cookies.set(key, id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/api/identity",
    maxAge: ttl,
  });
  return res;
}
export async function POST(req: NextRequest) {
  if (!local(req) || req.headers.get("origin") !== origin)
    return json({ error: "Loopback origin required" }, 403);
  purge();
  const action = req.nextUrl.searchParams.get("action");
  if (action === "consume") {
    const id = req.cookies.get(key)?.value || "",
      entry = entries.get(id);
    entries.delete(id);
    const res = entry?.user
      ? json({ user: entry.user })
      : json({ error: "Sign-in expired. Please try again." }, 401);
    res.cookies.set(key, "", { path: "/api/identity", maxAge: 0 });
    return res;
  }
  if (action !== "start" || !ready)
    return json({ error: "Identity verification is not configured." }, 503);
  if (entries.size >= 64) return json({ error: "Try later." }, 429);
  const id = random(),
    state = random(),
    verifier = random();
  entries.set(id, { state, verifier, expires: Date.now() + 300000 });
  const query = new URLSearchParams({
    client_id,
    scope: "profile",
    access_type: "online",
    response_type: "code",
    redirect_uri: callback,
    state,
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  return redirect(issuer + "authorize?" + query, id, 300);
}
async function request(method: string, init: RequestInit) {
  const res = await fetch(issuer + method, {
    ...init,
    signal: AbortSignal.timeout(12000),
    redirect: "error",
    cache: "no-store",
  });
  if (!res.ok) throw Error("Provider request failed");
  return res;
}
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (q.get("action") === "status") return json({ ready: ready && local(req) });
  const failure = () => redirect(origin + "/#identity-error");
  if (!ready || !local(req)) return failure();
  purge();
  const id = req.cookies.get(key)?.value || "",
    entry = entries.get(id),
    code = q.get("code");
  if (!entry?.verifier || !entry.state || entry.state !== q.get("state"))
    return failure();
  entries.delete(id);
  if (!code || q.has("error")) return failure();
  try {
    const response = await request("token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        client_secret,
        redirect_uri: callback,
        grant_type: "authorization_code",
        code,
        code_verifier: entry.verifier,
      }),
    });
    const { access_token } = await response.json();
    if (typeof access_token !== "string" || !access_token) return failure();
    let user: string;
    try {
      const profile = await request("userinfo", {
        headers: { Authorization: "Bearer " + access_token },
      });
      user = (await profile.json()).sub;
    } finally {
      await request("revoke", {
        method: "POST",
        body: new URLSearchParams({
          client_id,
          client_secret,
          token: access_token,
        }),
      });
    }
    if (typeof user !== "string" || !user.trim() || user.length > 128)
      return failure();
    const result = random();
    entries.set(result, { user, expires: Date.now() + 60000 });
    return redirect(origin + "/#identity-ready", result, 60);
  } catch {
    return failure();
  }
}
