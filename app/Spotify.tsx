"use client";
import { useEffect, useState, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import { Icon } from "./Icon";
import type { Song } from "./music";
const LibrarySpace = dynamic(() => import("./LibrarySpace"), { ssr: false });
const base = "/api/auth/spotify/";
const messages = {
  missing:
    "Set SPOTIFY_CLIENT_ID in .env.local and restart EchoSphere. PKCE needs no Client Secret.",
  client: "Check the Spotify Client ID in .env.local and restart.",
  redirect:
    "Use the exact callback URL shown below in .env.local and your Spotify dashboard.",
  origin: "Open EchoSphere at http://127.0.0.1:3100.",
  state:
    "The login link expired or could not be verified. Connect again in this browser.",
  noCookie:
    "No Spotify session cookie arrived. Connect in this tab and allow cookies on 127.0.0.1.",
  lost: "The local server no longer has this session. Reconnect after a server restart.",
  pending: "Spotify sign-in has not finished in this tab. Connect again.",
  expired: "Session expired or authorization revoked. Please connect again.",
  cancelled: "Spotify authorization was cancelled.",
  rejected:
    "Spotify rejected the request. Check the Client ID and exact redirect URI in your dashboard.",
  denied:
    "Access denied. Check the owner's Premium subscription, User Management, granted permissions and playlist access.",
  limited: "Spotify quota or rate limit reached. Wait before retrying.",
  unavailable:
    "This collection is unavailable. Spotify may restrict access to this playlist.",
  network: "Could not reach Spotify. Check your connection and try again.",
};
function message(k: string) {
  return Object.hasOwn(messages, k) ? messages[k] : messages.network;
}
async function call(path: string) {
  const r = await fetch(base + path, {
    method: path === "status" ? "GET" : "POST",
    cache: "no-store",
  });
  const d = await r.json();
  if (!r.ok)
    throw Object.assign(
      new Error(
        (d.upstream ? "Spotify HTTP " + d.upstream + " · " : "") +
          message(d.error) +
          (d.seconds ? " Retry after " + d.seconds + " seconds." : ""),
      ),
      { code: d.error },
    );
  return d;
}
function connect() {
  const form = document.createElement("form");
  form.method = "post";
  form.action = base + "start";
  document.body.append(form);
  form.submit();
}
function clear() {
  try {
    localStorage.setItem("echo.spotify.logout", String(Date.now()));
  } catch {}
}
export function Account({
  notice,
  free,
}: {
  notice: string;
  free: () => void;
}) {
  const [status, set] = useState<any>(),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    const check = () =>
      call("status")
        .then((d) => {
          if (live) set(d);
        })
        .catch(() => fail(messages.network));
    check();
    window.addEventListener("focus", check);
    return () => {
      live = false;
      window.removeEventListener("focus", check);
    };
  }, []);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p>
        Read saved songs, albums and your playlists, including private
        playlists. Explore this library separately and open music on Spotify.
        Listening analytics and mixed universes are disabled for live Spotify
        data.
      </p>
      <small role="status">
        {!status
          ? "Checking configuration…"
          : status.connected
            ? "Connected · " + (status.name || "Spotify account")
            : "Not connected"}
      </small>
      {(error || notice || status?.error) && (
        <p role="alert">{error || message(notice || status.error)}</p>
      )}
      {status?.error && (
        <small style={{ overflowWrap: "anywhere" }}>
          http://127.0.0.1:3100/api/auth/spotify/callback
        </small>
      )}
      {status?.connected ? (
        <>
          <button
            type="button"
            className="primary"
            onClick={() => location.assign("/spotify")}
          >
            Refresh Music Data
          </button>
          <button
            type="button"
            className="pill"
            onClick={async () => {
              try {
                await call("disconnect");
                set({ connected: false });
                clear();
              } catch {
                fail(messages.network);
              }
            }}
          >
            Disconnect Account
          </button>
        </>
      ) : (
        <button
          className="primary"
          type="button"
          disabled={!status || !!status.error}
          onClick={connect}
        >
          Connect Spotify Account
        </button>
      )}
      <small>
        Session only.{" "}
        <a href="/spotify/privacy" target="_blank" rel="noreferrer">
          Privacy and removal
        </a>
      </small>
      <button type="button" className="pill" onClick={free}>
        Free listening history via ListenBrainz
      </button>
      <strong>Optional local file import</strong>
    </div>
  );
}
type Entry = Song & { artwork?: string; id: string; type: string };
const labels = {
  tracks: "Saved tracks",
  albums: "Saved albums",
  playlists: "Playlists",
};
export default function Library() {
  const [kind, choose] = useState("tracks"),
    [list, set] = useState<Entry[]>([]),
    [next, more] = useState<number | null>(null),
    [selected, pick] = useState(0),
    [title, rename] = useState("Saved tracks"),
    [name, display] = useState(""),
    [err, fail] = useState(""),
    [busy, wait] = useState(true),
    [connected, mark] = useState(false),
    [target, focus] = useState<import("./LibrarySpace").Target>(),
    [stats, report] = useState(""),
    [info, note] = useState("");
  const seq = useRef(0),
    expiry = useRef<ReturnType<typeof setTimeout>>(undefined);
  function erase() {
    seq.current++;
    set([]);
    mark(false);
    more(null);
    display("");
    rename("Spotify library");
    report("");
    note("");
    wait(false);
    clearTimeout(expiry.current);
  }
  async function load(k: string, label: string, offset = 0, profile = false) {
    const n = ++seq.current;
    wait(true);
    fail("");
    choose(k);
    rename(label);
    report("");
    more(null);
    if (!offset) {
      set([]);
      pick(0);
    }
    try {
      if (profile) {
        const status = await call("status");
        if (seq.current !== n) return;
        if (!status.connected) {
          erase();
          fail(message(status.error || status.reason || "expired"));
          return;
        }
        mark(true);
        clearTimeout(expiry.current);
        expiry.current = setTimeout(
          () => {
            erase();
            fail(messages.expired);
          },
          Math.max(0, status.until - Date.now()),
        );
        try {
          const d = await call("library?kind=profile");
          if (seq.current !== n) return;
          display(d.name);
          note("");
        } catch (e) {
          if (seq.current !== n) return;
          if (e.code === "expired" || e.code === "limited") throw e;
          note("Profile name unavailable. " + message(e.code));
        }
      }
      const page = await call(
        "library?kind=" + encodeURIComponent(k) + "&offset=" + offset,
      );
      if (seq.current !== n) return;
      set((old) => [
        ...new Map(
          [...(offset ? old : []), ...page.items].map((t) => [t.id, t]),
        ).values(),
      ]);
      report(
        "Spotify HTTP " +
          page.upstream +
          " · " +
          page.received +
          " received · " +
          page.items.length +
          " usable on page" +
          (page.total == null ? "" : " · " + page.total + " total"),
      );
      more(page.next);
      if (offset && page.items.length) pick(list.length);
      if (!page.items.length && !offset)
        fail(
          page.empty
            ? "This collection is empty."
            : "No available music entries on this page.",
        );
    } catch (e) {
      if (seq.current === n) {
        if (e.code === "expired") erase();
        else if (offset) more(offset);
        fail(e.code ? e.message : messages.network);
      }
    } finally {
      if (seq.current === n) wait(false);
    }
  }
  useEffect(() => {
    load("tracks", "Saved tracks", 0, true);
    function logout(e: StorageEvent) {
      if (e.key === "echo.spotify.logout") {
        erase();
        fail("Disconnected.");
      }
    }
    function restore(e: PageTransitionEvent) {
      if (e.persisted) location.reload();
    }
    window.addEventListener("storage", logout);
    window.addEventListener("pageshow", restore);
    return () => {
      seq.current++;
      clearTimeout(expiry.current);
      window.removeEventListener("storage", logout);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  const start = Math.floor(selected / 20) * 20;
  const t = list[selected];
  const href = (x: Entry) => "https://open.spotify.com/" + x.type + "/" + x.id;

  const collections = useMemo(
    () =>
      list[0]?.type === "playlist"
        ? list.map((x) => ({
            id: x.id,
            name: x.title,
            playlist: true,
            entries: [],
          }))
        : [
            {
              id: kind,
              name: title,
              playlist: !Object.hasOwn(labels, kind),
              entries: list
                .filter((x) => x.type === "track")
                .map((x) => ({
                  id: x.id,
                  title: x.title,
                  artist: x.artist || "Unknown artist",
                  system: x.artist || x.id,
                  credit: x.artist,
                  href: href(x),
                  album: x.album,
                  artwork: x.artwork,
                })),
            },
          ],
    [kind, title, list],
  );
  return (
    <LibrarySpace
      key={kind}
      provider="Spotify"
      connected={connected}
      collections={collections}
      target={target?.collection === kind ? target : undefined}
      choose={(id) => {
        if (id !== kind)
          void load(id, list.find((x) => x.id === id)?.title || "Playlist");
      }}
      status={
        busy ? "Loading Spotify library…" : err || title || "No music loaded."
      }
      warning={err}
    >
      {!busy && (
        <div className="libRow">
          <button onClick={() => load(kind, labels[kind] || title, 0, true)}>
            Retry
          </button>
          <button onClick={connect}>Reconnect Spotify</button>
        </div>
      )}
      <h3>
        {connected ? "Connected" + (name ? " · " + name : "") : "Spotify"}
      </h3>
      {stats && (
        <p>
          {stats} · {list.length} unique loaded
        </p>
      )}
      {!busy && (err || !connected || !list.length) && (
        <div className="card4">
          <strong>Explore listening history for free</strong>
          <p>
            Use a public ListenBrainz profile. Spotify saves and private
            playlists stay separate.
          </p>
          <button onClick={() => location.assign("/#listenbrainz")}>
            Use ListenBrainz
          </button>
        </div>
      )}
      {info && <p>{info}</p>}
      {connected && (
        <>
          <div className="row4">
            {Object.entries(labels).map(([k, v]) => (
              <button
                key={k}
                disabled={busy}
                aria-pressed={kind === k}
                onClick={() => load(k, v)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="row4">
            <button disabled={busy} onClick={() => load(kind, title, 0, true)}>
              Refresh Music Data
            </button>
            <button
              onClick={async () => {
                try {
                  await call("disconnect");
                  erase();
                  clear();
                  location.replace("/");
                } catch {
                  fail(messages.network);
                }
              }}
            >
              Disconnect Account
            </button>
          </div>
        </>
      )}
      {busy && <p>Loading Spotify…</p>}
      {err && <p role="alert">{err}</p>}
      {!connected && !busy && (
        <button onClick={() => location.assign("/#spotify-open")}>
          Return to Spotify setup
        </button>
      )}
      {t && (
        <div className="card4">
          <strong>{t.title}</strong>
          <p>{t.artist}</p>
          <div className="row4">
            <a href={href(t)} target="_blank" rel="noreferrer">
              Open on Spotify ↗
            </a>
            {t.type === "playlist" && (
              <button disabled={busy} onClick={() => load(t.id, t.title)}>
                Explore playlist
              </button>
            )}
          </div>
        </div>
      )}
      <p>
        Spotify order · no play counts, profiling or cross-service mixing.{" "}
        <a href="/spotify/privacy">Privacy</a>
      </p>
      {list.slice(start, start + 20).map((x, i) => (
        <div className="entry4" key={x.id}>
          <button
            onClick={() => {
              pick(start + i);
              if (x.type === "track") focus({ collection: kind, id: x.id });
            }}
            aria-pressed={selected === start + i}
          >
            {x.title} {x.artist && " · " + x.artist}
          </button>
          <a
            href={href(x)}
            target="_blank"
            rel="noreferrer"
            aria-label={"Open " + x.title + " on Spotify"}
          >
            ↗
          </a>
        </div>
      ))}
      <div className="row4">
        {start > 0 && (
          <button onClick={() => pick(start - 20)}>Previous</button>
        )}
        {list.length > start + 20 ? (
          <button onClick={() => pick(start + 20)}>Next planets</button>
        ) : (
          next != null && (
            <button disabled={busy} onClick={() => load(kind, title, next)}>
              Load more
            </button>
          )
        )}
      </div>
    </LibrarySpace>
  );
}
