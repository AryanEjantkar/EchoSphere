"use client";
import { useEffect, useMemo, useState, useRef } from "react";
import dynamic from "next/dynamic";
import {
  categories,
  classify,
  type Category,
  type Video,
  type Watch,
} from "./model";
import "../hub.css";
const Chart = dynamic(() => import("../Chart"), { ssr: false });
type List = { id: string; title: string; privacy: string };
type Result = {
  videos?: Video[];
  lists?: List[];
  channels?: string[];
  next?: string;
  events?: Watch[];
  state?: string;
  library?: boolean;
  history?: boolean;
  notice?: string;
  warning?: boolean;
};
const base = "/api/auth/google/";
async function call(path: string): Promise<Result> {
  const r = await fetch(base + path, {
    method: path === "status" ? "GET" : "POST",
    cache: "no-store",
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Google request failed. Retry.");
  return data;
}
const unique = <T extends { id: string }>(rows: T[]) => [
  ...new Map(rows.map((x) => [x.id, x])).values(),
];
export default function Youtube() {
  const [auth, setAuth] = useState<Result>({}),
    [history, setHistory] = useState(false),
    [notice, setNotice] = useState("Checking connection…");
  const [data, setData] = useState<Record<string, Result>>({}),
    [errors, setErrors] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState<Record<string, boolean>>({});
  const [list, setList] = useState(""),
    [page, setPage] = useState(0),
    [review, setReview] = useState(false),
    [selected, select] = useState<Video>(),
    [failed, fail] = useState(false);
  const [edits, edit] = useState<Record<string, Category>>({});
  const running = useRef(new Set<string>()),
    epoch = useRef(0);
  async function load(key: string, next = "") {
    if (running.current.has(key)) return;
    const generation = epoch.current;
    running.current.add(key);
    setErrors((e) => ({ ...e, [key]: "" }));
    setBusy((b) => ({ ...b, [key]: true }));
    try {
      const path = key.startsWith("items:")
        ? "items?list=" + encodeURIComponent(key.slice(6))
        : key + "?";
      const res = await call(path + "&next=" + encodeURIComponent(next));
      if (generation !== epoch.current) return;
      setData((old) => ({
        ...old,
        [key]: {
          ...res,
          videos: unique([
            ...(next ? old[key]?.videos || [] : []),
            ...(res.videos || []),
          ]),
          lists: unique([
            ...(next ? old[key]?.lists || [] : []),
            ...(res.lists || []),
          ]),
        },
      }));
    } catch (e) {
      if (generation === epoch.current)
        setErrors((old) => ({ ...old, [key]: (e as Error).message }));
    } finally {
      running.current.delete(key);
      setBusy((b) => ({ ...b, [key]: false }));
    }
  }
  useEffect(() => {
    let alive = true;
    const q = new URLSearchParams(location.search);
    setHistory(q.get("mode") === "history");
    call("status")
      .then((s) => {
        if (!alive) return;
        setAuth(s);
        setNotice(
          q.has("invalid")
            ? "Sign-in expired or could not be verified. Reconnect."
            : q.has("config")
              ? "Check Google settings and the local callback."
              : s.notice || "",
        );
        if (s.library) {
          void load("channel");
          void load("playlists");
          void load("likes");
        }
        if (s.history) void load("archive");
      })
      .catch(() => {
        if (alive)
          setNotice("Cannot check Google connection. Reload to retry.");
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (data.archive?.state !== "IN_PROGRESS" || errors.archive) return;
    const t = setTimeout(() => void load("archive"), 30000);
    return () => clearTimeout(t);
  }, [data.archive, errors.archive]);
  useEffect(() => {
    if (
      auth.library &&
      data.archive?.events?.length &&
      !data.matches &&
      !errors.matches
    )
      void load("matches");
  }, [auth.library, data.archive, data.matches, errors.matches]);
  const key = history ? "matches" : list ? "items:" + list : "likes";
  const rows = data[key]?.videos || [],
    events = data.archive?.events || [];
  const category = (v: Video) => edits[v.id] || classify(v);
  const music = rows.filter((v) => category(v) === "Music");
  const shown = review ? rows : music;
  const slice = shown.slice(page * 10, page * 10 + 10);
  const stars = useMemo(() => {
    const items = (data[key]?.videos || [])
      .filter((v) => (edits[v.id] || classify(v)) === "Music")
      .slice(review ? 0 : page * 10, review ? 10 : page * 10 + 10);
    const channels = new Set<string>();
    return items.flatMap((v) => {
      const obj = {
        video: v,
        artist: v.channel,
        title: v.title,
        score: 0,
        reason: "YouTube",
        origin: "YouTube",
      };
      const song = { ...obj, kind: "song" as const };
      if (!v.channelId || !v.channel || channels.has(v.channelId))
        return [song];
      channels.add(v.channelId);
      return [{ ...obj, kind: "artist" as const }, song];
    });
  }, [data, key, edits, review, page]);
  function reset() {
    setPage(0);
    select(undefined);
    setReview(false);
  }
  function controls(k: string) {
    return (
      <>
        {errors[k] && <p role="alert">{errors[k]}</p>}
        {busy[k] ? (
          <p role="status">Loading {k.split(":")[0]}…</p>
        ) : errors[k] || data[k]?.next ? (
          <button onClick={() => load(k, data[k]?.next)}>
            {errors[k] ? "Retry" : "Load more"} {k.split(":")[0]}
          </button>
        ) : null}
      </>
    );
  }
  const summary =
    history && !auth.history
      ? "Connect activity separately"
      : !auth.library
        ? "Connect your library"
        : busy[key]
          ? "Loading YouTube…"
          : errors[key]
            ? "Request failed · see details"
            : history && data.archive?.state !== "COMPLETE"
              ? "Waiting for activity"
              : rows.length
                ? "No music in this selection"
                : "No available videos";
  return (
    <main className="hub4">
      <header className="bar4">
        <a href="/">Home</a>
        <button
          aria-pressed={!history}
          onClick={() => {
            setHistory(false);
            reset();
          }}
        >
          Library
        </button>
        <button
          aria-pressed={history}
          onClick={() => {
            setHistory(true);
            reset();
          }}
        >
          Activity
        </button>
      </header>
      <div className="body4">
        <section className="stage4">
          {stars.length && !failed ? (
            <Chart
              mode={list && !history ? "Playlists" : "Music"}
              stars={stars}
              quality={innerWidth < 750 ? "Low" : "Medium"}
              select={(_, i) => select(stars[i ?? 0]?.video)}
              fail={() => fail(true)}
            />
          ) : (
            <div className="head4">
              <small>YOUTUBE</small>
              <h2>{failed ? "WebGL unavailable · use the list" : summary}</h2>
            </div>
          )}
          {stars.length > 0 && (
            <div className="legend4">
              Stars · channels &nbsp; Planets · music videos
            </div>
          )}
        </section>
        <aside className="tools4" style={{ overflowWrap: "anywhere" }}>
          <h3>YouTube · {history ? "Watch activity" : "Library"}</h3>
          {notice && <p role="status">{notice}</p>}
          {auth.library && (
            <p>Read access granted · {data.channel?.channels?.join(", ")}</p>
          )}
          {controls("channel")}
          {history && (
            <>
              <p>
                Copy YouTube activity to this local session. Choose the same
                account as the library. Google excludes India from eligible
                account countries. A watch entry does not establish duration or
                a completed play.
              </p>
              <form method="post" action={base + "start?mode=history"}>
                <button>
                  {auth.history ? "Reconnect" : "Authorize"} YouTube activity
                </button>
              </form>
              {controls("archive")}
              {data.archive && (
                <p>
                  Archive · {data.archive.state}{" "}
                  {data.archive.state === "IN_PROGRESS"
                    ? "· checks every 30 seconds"
                    : events.length + " dated video entries"}
                </p>
              )}
            </>
          )}
          {!history && auth.library && (
            <>
              <button
                aria-pressed={!list}
                onClick={() => {
                  setList("");
                  reset();
                }}
              >
                Liked videos
              </button>
              <details>
                <summary>
                  Playlists · {data.playlists?.lists?.length ?? "—"}
                </summary>
                {data.playlists?.lists?.map((p) => (
                  <button
                    key={p.id}
                    aria-pressed={list === p.id}
                    onClick={() => {
                      setList(p.id);
                      reset();
                      if (!data["items:" + p.id]) void load("items:" + p.id);
                    }}
                  >
                    {p.title} · {p.privacy}
                  </button>
                ))}
              </details>
              {controls("playlists")}
            </>
          )}
          {controls(key)}
          {data[key] && (
            <>
              <p>
                {music.length} music videos among {rows.length} loaded{" "}
                {data[key].next ? "· partial" : ""}
              </p>
              <button
                aria-pressed={review}
                onClick={() => {
                  setPage(0);
                  setReview(!review);
                }}
              >
                {review ? "Show music" : "Review categories"}
              </button>
              {selected && (
                <p>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={"https://www.youtube.com/watch?v=" + selected.id}
                  >
                    {selected.title} ↗
                  </a>{" "}
                  {selected.channel}
                  {history &&
                    events
                      .filter((x) => x.id === selected.id)
                      .slice(0, 10)
                      .map((x) => (
                        <small key={x.time}>
                          {" "}
                          · {new Date(x.time).toLocaleString()}
                        </small>
                      ))}
                </p>
              )}
              {slice.map((v) => (
                <div key={v.id}>
                  <button
                    data-selected={selected?.id === v.id}
                    onClick={() => select(v)}
                  >
                    {v.title} · {v.channel}
                  </button>
                  {review && (
                    <label>
                      {classify(v) === "Uncertain" ? (
                        <select
                          aria-label={"Category for " + v.title}
                          value={category(v)}
                          onChange={(e) =>
                            edit({
                              ...edits,
                              [v.id]: e.target.value as Category,
                            })
                          }
                        >
                          {categories.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      ) : (
                        category(v)
                      )}{" "}
                      {v.channel.endsWith(" - Topic") ? "· Topic channel" : ""}
                    </label>
                  )}
                </div>
              ))}
              {page > 0 && (
                <button onClick={() => setPage(page - 1)}>Previous</button>
              )}
              {(page + 1) * 10 < shown.length && (
                <button onClick={() => setPage(page + 1)}>Next</button>
              )}
            </>
          )}
          <p>
            Read liked videos, playlists and channel details. Only music
            categories and your session corrections enter the map.
          </p>
          <form method="post" action={base + "start"}>
            <button>
              {auth.library
                ? "Reconnect Google Account"
                : "Connect Google Account"}
            </button>
          </form>
          {(auth.library || auth.history) && (
            <>
              <button onClick={() => location.reload()}>Refresh</button>
              <button
                onClick={async () => {
                  try {
                    const r = await call("disconnect");
                    epoch.current++;
                    setData({});
                    setAuth({});
                    setErrors({});
                    edit({});
                    setList("");
                    reset();
                    setNotice(
                      r.warning
                        ? "Disconnected locally. Check Google permissions to finish revocation."
                        : "Google disconnected.",
                    );
                  } catch {
                    setNotice(
                      "Disconnect failed. Retry or remove access in Google permissions.",
                    );
                  }
                }}
              >
                Disconnect both grants
              </button>
            </>
          )}
          <p>
            Private to this browser session and local server memory for up to 24
            hours. Disconnect to clear access. No advertising, AI or external
            sharing.
          </p>
          <a href="https://www.youtube.com/t/terms">YouTube Terms</a>
          <a href="https://policies.google.com/privacy">Google Privacy</a>
          <a href="https://myaccount.google.com/connections">
            Google permissions
          </a>
        </aside>
      </div>
    </main>
  );
}
