import { useEffect, useState } from "react";
import type { Entry } from "../libraryScene";
type Choice = {
  url: string;
  size: string;
  bars: string;
  theme: number;
  width: number;
};
export function inspectOriginal(img: HTMLImageElement) {
  // Read a small, temporary sample only. The displayed element always uses the original URL.
  const c = document.createElement("canvas");
  c.width = 80;
  c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 80, 48);
  const pixels = ctx.getImageData(0, 0, 80, 48).data;
  function black(x: number, y: number) {
    const i = 4 * (y * 80 + x);
    return Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 20;
  }
  function edges(vertical: boolean) {
    const n = vertical ? 48 : 80,
      m = vertical ? 80 : 48;
    for (let side = 0; side < 2; side++) {
      for (const d of [1, 2]) {
        const t = side ? n - 1 - d : d;
        let dark = 0;
        for (let j = 0; j < m; j++)
          if (vertical ? black(j, t) : black(t, j)) dark++;
        if (dark < m * 0.97) return false;
      }
    }
    return true;
  }
  const bars = [edges(true) ? "top/bottom" : "", edges(false) ? "sides" : ""]
    .filter(Boolean)
    .join(" + ");
  let red = 0,
    green = 0,
    blue = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    red += pixels[i];
    green += pixels[i + 1];
    blue += pixels[i + 2];
  }
  const theme =
    red > blue * 1.12 && green > blue
      ? 1
      : blue > red * 1.06 && green > red * 0.87
        ? 2
        : 3;
  return { bars, theme };
}
const order = ["maxres", "standard", "high", "medium", "default"];
export default function Original({
  entry,
  focus,
}: {
  entry: Entry;
  focus: boolean;
}) {
  const [best, set] = useState<Choice>();
  useEffect(() => {
    let cancelled = false;
    const rows = entry.images?.length
      ? entry.images
      : [{ url: entry.artwork!, size: "original" }];
    const priority = focus
      ? order
      : ["medium", "default", "high", "standard", "maxres"];
    async function choose() {
      let fallback: Choice | undefined;
      for (const size of [...priority, "original"]) {
        const row = rows.find((r) => r.size === size);
        if (!row || cancelled) continue;
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.referrerPolicy = "no-referrer";
        img.src = row.url;
        try {
          await img.decode();
          if (cancelled) return;
          const choice = {
            ...row,
            ...inspectOriginal(img),
            width: img.naturalWidth,
          };
          if (!choice.bars) {
            set(choice);
            return;
          }
          if (!fallback || choice.width > fallback.width) fallback = choice;
        } catch {
          /* Try the next supplied size. */
        }
      }
      if (!cancelled)
        set(
          fallback ?? {
            url: entry.artwork!,
            size: "original",
            bars: "unknown",
            width: 0,
            theme: 1,
          },
        );
    }
    void choose();
    return () => {
      cancelled = true;
    };
  }, [entry, focus]);
  if (!best) return null;
  return (
    <img
      src={best.url}
      alt={entry.original ?? entry.title}
      referrerPolicy="no-referrer"
      data-size={best.size}
      data-bars={best.bars || "none"}
      data-theme={best.theme}
      title={
        best.bars && best.bars !== "unknown"
          ? "Original YouTube image · possible embedded bars (" +
            best.bars +
            ")"
          : undefined
      }
      onError={(e) => {
        e.currentTarget.hidden = true;
      }}
    />
  );
}
