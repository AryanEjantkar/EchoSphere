import { useRef, useEffect } from "react";
import { safe, summarize, type Frame, label } from "./history";
import { milestones, titles } from "./social";
import type { Store } from "./vault";
export const layouts = [
  "Stellar Identity",
  "Galaxy Explorer",
  "Cosmic Minimal",
  "Music Wrapped",
];
export const shapes = ["Portrait", "Square", "Landscape"];
export function download(file: string, data: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function json(file: string, data: unknown) {
  download(
    file + ".json",
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
}
export default function Passport({
  f,
  store,
  p,
  set,
  demo,
}: {
  f: Frame;
  store: Store;
  p: any;
  set: (v: any) => void;
  demo: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    s = summarize(f),
    done = store.state.progress.done;
  const fields = Object.entries({
    "Explorer level": titles[Math.min(5, Math.floor(done.length / 2))],
    "Home planet": s.song?.title,
    "Favourite artist": s.artist,
    "Favourite song": s.song?.title,
    "Dominant genre": s.genre,
    Galaxies: s.galaxies,
    "Artist systems": s.systems,
    "Song planets": f.items.length,
    "Recorded plays": s.total,
    "Measured time": f.measured
      ? Math.round(f.ms / 1000) + " s · " + f.measured + " plays"
      : null,
    "Genre diversity": s.entropy == null ? null : s.entropy + "/100",
    "Top albums": s.albums
      .slice(0, 3)
      .map((a) => a[0])
      .join(", "),
    "First seen": f.discoveries.slice(0, 3).join(", "),
    Missions: done.length + " / 10",
    Achievements: done.map((i) => milestones[i]).join(", "),
    Coverage: f.days.length ? label(f.span) : "Undated",
    Sources: f.sources.map((a) => a[0]).join(", "),
    "Playful title": s.total >= 10 ? s.personality : null,
  }).filter(([, v]) => v != null && v !== "" && safe(String(v)));
  const data = fields.filter(([k]) => !p.hide.includes(k));
  const name = safe(p.name) ? p.name.slice(0, 32) : "";
  const layout = p.layout,
    shape = p.shape,
    ink = ["#b5a6ff", "#68e0f9", "#e1e7ff", "#ffa87b"][layouts.indexOf(layout)];
  const selections = JSON.stringify([
    data,
    name,
    layout,
    shape,
    demo,
    p.preview,
  ]);
  useEffect(() => {
    const c = ref.current!,
      g = c.getContext("2d")!,
      wide = shape === "Landscape",
      w = wide ? 1500 : 1050,
      h = wide ? 840 : shape === "Square" ? 1050 : 1400;
    c.width = w * 2;
    c.height = h * 2;
    g.scale(2, 2);
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#060917");
    bg.addColorStop(
      0.6,
      layout === "Music Wrapped"
        ? "#351435"
        : layout === "Galaxy Explorer"
          ? "#052336"
          : "#181336",
    );
    bg.addColorStop(1, "#050819");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    function text(
      v: string,
      x: number,
      y: number,
      size: number,
      color = "#ffffff",
      limit = w - 100,
    ) {
      g.fillStyle = color;
      g.font = "600 " + size + "px Outfit, sans-serif";
      while (g.measureText(v).width > limit && v.length > 3)
        v = v.slice(0, -2) + "…";
      g.fillText(v, x, y);
    }
    const logo = new Image();
    c.dataset.ready = "";
    logo.onload = () => {
      c.dataset.ready = "yes";
      g.save();
      g.beginPath();
      g.arc(97, 85, 51, 0, 2 * Math.PI);
      g.clip();
      g.drawImage(logo, 46, 34, 102, 102);
      g.restore();
    };
    logo.src = "/logo.jpg";
    text("EchoSphere", 158, 100, 42);
    text(demo ? "SYNTHETIC DEMO" : "COSMIC PASSPORT", w - 360, 95, 25, ink);
    text(
      name || "Explorer",
      54,
      223,
      layout === "Music Wrapped" ? 86 : 68,
      "white",
      w * 0.59,
    );
    text(layout.toUpperCase(), 58, 269, 24, ink);
    if (p.preview) {
      g.save();
      g.translate(w * 0.78, wide ? 216 : 235);
      g.rotate(layout === "Music Wrapped" ? 0.22 : -0.34);
      g.scale(0.88, layout === "Galaxy Explorer" ? 0.65 : 0.53);
      let n = 0;
      for (const [i, [genre, count]] of s.genres.slice(0, 7).entries()) {
        const hue = [
          ink,
          "#ffb568",
          "#79efff",
          "#cda5ff",
          "#ff80b2",
          "#78bbff",
          "#dbf6ff",
        ][i];
        for (let j = 0; j < (1800 * count) / s.known; j++) {
          const r = Math.sqrt((n++ * 0.618) % 1) * 187,
            a = r * 0.027 + i * 2.4 + Math.sin(n * 657) * 0.29;
          g.fillStyle = hue;
          g.globalAlpha = 0.35 + (0.5 * (j % 7)) / 7;
          g.fillRect(r * Math.cos(a), r * Math.sin(a), 2 + (j % 3), 4);
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = "white";
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const cols = wide
        ? 3
        : layout === "Cosmic Minimal" && data.length <= 10
          ? 1
          : 2,
      cw = (w - 105) / cols,
      dh = Math.min(150, (h - 375) / Math.ceil(data.length / cols));
    g.strokeStyle = ink + "66";
    g.beginPath();
    g.moveTo(55, 320);
    g.lineTo(w - 55, 320);
    g.stroke();
    data.forEach(([k, v], i) => {
      const column = layout === "Galaxy Explorer",
        rows = Math.ceil(data.length / cols);
      const x = 56 + (column ? Math.floor(i / rows) : i % cols) * cw,
        y = 356 + (column ? i % rows : Math.floor(i / cols)) * dh;
      if (layout === "Music Wrapped") {
        g.fillStyle = ink + "18";
        g.fillRect(x - 8, y - 23, cw - 16, dh - 7);
      }
      text(k.toUpperCase(), x, y, 19, ink, cw - 20);
      text(
        String(v),
        x,
        y + 36,
        layout === "Cosmic Minimal" ? 25 : 31,
        "white",
        cw - 25,
      );
    });
    return () => {
      logo.onload = null;
    };
  }, [selections, f]);
  return (
    <>
      <canvas className="pass5" ref={ref} />
      <div className="row4">
        <button
          onClick={() =>
            ref.current.dataset.ready &&
            ref.current.toBlob((b) => b && download("EchoSphere.png", b))
          }
        >
          PNG · 2×
        </button>
        <button
          onClick={() =>
            json("Passport", {
              version: 5,
              demo,
              name,
              layout,
              shape,
              stats: Object.fromEntries(data),
            })
          }
        >
          Passport JSON
        </button>
      </div>
      <input
        aria-label="Explorer name"
        maxLength={32}
        placeholder="Explorer name"
        value={p.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      {!safe(p.name) && (
        <p>Choose a public nickname without private details.</p>
      )}
      {[layouts, shapes].map((options, i) => (
        <select
          key={i}
          aria-label={i ? "Format" : "Style"}
          value={i ? shape : layout}
          onChange={(e) => set({ [i ? "shape" : "layout"]: e.target.value })}
        >
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ))}
      <p>
        Review before saving. Long labels are shortened on the card. JSON
        preserves selected text.
      </p>
      <label>
        <input
          type="checkbox"
          checked={p.preview}
          onChange={() => set({ preview: !p.preview })}
        />{" "}
        Genre spiral preview
      </label>
      {fields.map(([k, v]) => (
        <label key={k}>
          <input
            type="checkbox"
            checked={!p.hide.includes(k)}
            onChange={() =>
              set({
                hide: p.hide.includes(k)
                  ? p.hide.filter((x) => x !== k)
                  : [...p.hide, k],
              })
            }
          />{" "}
          {k} · {v}
        </label>
      ))}
    </>
  );
}
