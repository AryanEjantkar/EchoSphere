export const categories = [
  "Music",
  "Gaming",
  "Entertainment",
  "Education",
  "Sports",
  "Technology",
  "Other",
  "Uncertain",
] as const;
export type Category = (typeof categories)[number];
export type Video = {
  images?: { size: string; url: string }[];
  artwork?: string;
  id: string;
  title: string;
  channel: string;
  channelId: string;
  categoryId?: string;
};
export type Watch = { id: string; time: string };
export function classify(v: Video): Category {
  const names: Record<string, Category> = {
    "10": "Music",
    "20": "Gaming",
    "24": "Entertainment",
    "27": "Education",
    "17": "Sports",
    "28": "Technology",
  };
  return v.categoryId && /^\d+$/.test(v.categoryId)
    ? (names[v.categoryId] ?? "Other")
    : "Uncertain";
}
export function activity(rows: unknown, out = new Map<string, Watch>()) {
  if (Array.isArray(rows))
    for (const row of rows) {
      if (
        typeof row?.titleUrl !== "string" ||
        typeof row.time !== "string" ||
        !/^\d{4}-\d\d-\d\dT/.test(row.time) ||
        !Number.isFinite(Date.parse(row.time)) ||
        row.details?.some?.((x: { name: string }) => /google ads/i.test(x.name))
      )
        continue;
      let u: URL;
      try {
        u = new URL(row.titleUrl);
      } catch {
        continue;
      }
      const id = u.searchParams.get("v");
      if (
        !/^(www\.|m\.|music\.)?youtube\.com$/.test(u.hostname) ||
        u.pathname != "/watch" ||
        !id ||
        !/^[\w-]{11}$/.test(id)
      )
        continue;
      out.set(id + ":" + Date.parse(row.time), { id, time: row.time });
    }
  return out;
}
