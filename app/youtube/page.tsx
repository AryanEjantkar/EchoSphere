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
import type { Target } from "../LibrarySpace";
const LibrarySpace = dynamic(() => import("../LibrarySpace"), { ssr: false });
type List = { id: string; title: string; privacy: string };
type Result = {
  profile?: string;
  received?: number;
  missing?: number;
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
    [target, focus] = useState<Target>();
  const [edits, edit] = useState<Record<string, Category>>({});
  const running = useRef(new Set<string>()),
    epoch = useRef(0);
  const [syncing, sync] = useState(false);
  const [progress, report] = useState("");
  const stop = useRef(false);
  async function completeLibrary() {
    if (syncing) return;
    sync(true);
    stop.current = false;
    const generation = epoch.current;
    const current = () => generation === epoch.current && !stop.current;
    async function finish(k: string) {
      let prior = data[k];
      const seen = new Set<string>();
      while (current() && (!prior || prior.next)) {
        const cursor = prior?.next || "";
        if (seen.has(cursor)) {
          setErrors((old) => ({
            ...old,
            [k]: "Repeated page token. Refresh to retry.",
          }));
          break;
        }
        seen.add(cursor);
        const batch = await load(k, cursor);
        if (!batch) break;
        prior = {
          ...batch,
          lists: unique([...(prior?.lists || []), ...(batch.lists || [])]),
        };
      }
      return prior;
    }
    try {
      report("Loading playlists and likes…");
      const playlists = (await finish("playlists"))?.lists || [];
      await finish("likes");
      for (const [i, p] of playlists.entries()) {
        if (!current()) break;
        report("Playlist " + (i + 1) + " of " + playlists.length);
        await finish("items:" + p.id);
      }
    } finally {
      sync(false);
      report("");
    }
  }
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
          received:
            (next ? old[key]?.received || 0 : 0) +
            (res.received ?? res.videos?.length ?? 0),
          missing: (next ? old[key]?.missing || 0 : 0) + (res.missing || 0),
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
      return res;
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
          if (s.profile)
            try {
              const choices = JSON.parse(
                sessionStorage.getItem("home." + s.profile) || "{}",
              );
              for (const c of new Set<string>([
                choices.song?.collection,
                choices.artist?.collection,
              ]))
                if (c) void load("items:" + c);
            } catch {}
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

  const collections = useMemo(() => {
    function entries(name: string) {
      return (data[name]?.videos || [])
        .filter((v) => (edits[v.id] || classify(v)) === "Music")
        .map((v) => {
          const topic =
            /^.+ - Topic$/.test(v.channel) &&
            v.channel !== "Various Artists - Topic";
          return {
            id: v.id,
            topic,
            title: v.title,
            artist: topic
              ? v.channel.replace(/ - Topic$/, "")
              : "Uploader · " + (v.channel || "Unknown"),
            system: v.channelId || v.id,
            credit: topic
              ? "Topic channel · " + v.channel
              : "Artist unverified · Uploaded by " + (v.channel || "Unknown"),
            href: "https://www.youtube.com/watch?v=" + v.id,
          };
        });
    }
    return [
      {
        id: "",
        name: "Unclassified",
        entries: history
          ? entries("matches")
          : unique([
              ...entries("likes"),
              ...(data.playlists?.lists || []).flatMap((p) =>
                entries("items:" + p.id),
              ),
            ]),
      },
      ...(history
        ? []
        : (data.playlists?.lists || []).map((p) => ({
            id: p.id,
            name: p.title,
            playlist: true,
            entries: entries("items:" + p.id),
          }))),
    ];
  }, [data, edits, history]);
  const sources = [
    "likes",
    ...(data.playlists?.lists || []).map((p) => "items:" + p.id),
  ];
  const audit = sources.map((k) => data[k]).filter(Boolean);
  const count = (pick: (r: Result) => number) =>
    audit.reduce((a, r) => a + pick(r), 0);
  const unavailable = count((r) => r.missing || 0);
  const raw = count((r) => r.received || 0);
  const uniqueRows = unique(audit.flatMap((r) => r.videos || []));
  const coverage =
    auth.library && !history ? (
      <section className="coverage">
        <h3>Source coverage</h3>
        <button
          disabled={!syncing && Object.values(busy).some(Boolean)}
          onClick={() =>
            syncing ? (stop.current = true) : void completeLibrary()
          }
        >
          {syncing ? "Stop after batch" : "Load all owned playlists & likes"}
        </button>
        <p role="status">
          {progress ||
            (!data.playlists ||
            data.playlists.next ||
            sources.some((k) => !data[k] || data[k].next || errors[k])
              ? "Partial coverage"
              : "All returned pages loaded")}
        </p>
        <p>
          Owned playlists {sources.length - 1} · Loaded{" "}
          {sources.slice(1).filter((k) => !!data[k]).length} · Playlist items{" "}
          {raw - (data.likes?.received || 0)} · Likes{" "}
          {data.likes?.videos?.length || 0}
        </p>
        <p>
          Rows {raw} · Missing metadata {unavailable} · Repeats{" "}
          {Math.max(0, raw - unavailable - uniqueRows.length)} · Unique videos{" "}
          {uniqueRows.length} · Music videos {collections[0].entries.length}
        </p>
        <p>
          {categories
            .filter((c) => c !== "Music")
            .map(
              (c) =>
                c + " " + uniqueRows.filter((v) => category(v) === c).length,
            )
            .join(" · ")}
        </p>
        <small>
          Ownership only. Video IDs identify uploads, not necessarily distinct
          recordings. No listening counts.
        </small>
        {sources.map((k, i) => (
          <div key={k}>
            {i ? data.playlists?.lists?.[i - 1].title : "Likes"} ·{" "}
            {data[k]?.videos?.length ?? "pending"} videos{" "}
            {data[k]?.next ? " · more pages" : ""}
            {errors[k] && <p>{errors[k]}</p>}
          </div>
        ))}
      </section>
    ) : null;
  function choose(id: string) {
    setList(id);
    reset();
    if (id && !data["items:" + id]) void load("items:" + id);
  }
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
    <LibrarySpace
      key={String(history) + String(!!auth.library)}
      provider="YouTube"
      profile={auth.profile}
      connected={!!auth.library}
      coverage={coverage}
      activity={history}
      collections={collections}
      choose={choose}
      target={target}
      status={summary}
      warning={
        notice ||
        errors[key] ||
        (data[key]?.next
          ? "Partial collection · Load more in Library"
          : undefined)
      }
    >
      <div className="libRow">
        <button
          aria-pressed={!history}
          onClick={() => {
            focus(undefined);
            setList("");
            setHistory(false);
            reset();
          }}
        >
          Library
        </button>
        <button
          aria-pressed={history}
          onClick={() => {
            focus(undefined);
            setList("");
            setHistory(true);
            reset();
          }}
        >
          Activity
        </button>
      </div>{" "}
      <h3>YouTube · {history ? "Watch activity" : "Library"}</h3>
      {notice && <p role="status">{notice}</p>}
      {auth.library && (
        <p>Read access granted · {data.channel?.channels?.join(", ")}</p>
      )}
      {controls("channel")} {coverage}
      {history && (
        <>
          <p>
            Copy YouTube activity to this local session. Choose the same account
            as the library. Google excludes India from eligible account
            countries. A watch entry does not establish duration or a completed
            play.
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
              choose("");
              focus({ collection: "" });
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
                  choose(p.id);
                  focus({ collection: p.id });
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
                onClick={() => {
                  select(v);
                  if (!review && category(v) === "Music")
                    focus({ collection: list, id: v.id });
                }}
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
        Read liked videos, playlists and channel details. Only music categories
        and your session corrections enter the map.
      </p>
      <form method="post" action={base + "start"}>
        <button>
          {auth.library ? "Reconnect Google Account" : "Connect Google Account"}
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
                focus(undefined);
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
      <a href="https://myaccount.google.com/connections">Google permissions</a>
    </LibrarySpace>
  );
}
