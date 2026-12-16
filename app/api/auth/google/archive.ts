import { unzipSync } from "fflate";
import { activity, type Watch } from "../../../youtube/model";
export class Notice extends Error {}
export async function readArchive(urls: string[]) {
  const out = new Map<string, Watch>();
  let remaining = 32 * 1024 * 1024,
    expanded = 96 * 1024 * 1024;
  if (!urls?.length || urls.length > 16)
    throw new Notice("Missing or oversized archive. Request a shorter period.");
  for (const raw of urls) {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !/(^|\.)storage\.googleapis\.com$/.test(url.hostname) ||
      url.port
    )
      throw new Notice("Unexpected archive host. Download stopped.");
    const res = await fetch(url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok || !res.body)
      throw new Notice(
        "Google archive download HTTP " +
          res.status +
          ". Refresh the archive status.",
      );
    const reader = res.body.getReader(),
      chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      remaining -= value.length;
      if (remaining < 0) {
        await reader.cancel();
        throw new Notice("Archive exceeds 32 MB. Choose a shorter period.");
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    const parse = (data: Uint8Array) =>
      activity(
        JSON.parse(
          Buffer.from(data)
            .toString("utf8")
            .replace(/^\uFEFF/, ""),
        ),
        out,
      );
    if (bytes[0] === 80 && bytes[1] === 75) {
      const files = unzipSync(bytes, {
        filter(file) {
          if (!/\.json$/i.test(file.name)) return false;
          expanded -= file.originalSize;
          if (expanded < 0)
            throw new Notice(
              "Expanded archive exceeds 96 MB. Choose a shorter period.",
            );
          return true;
        },
      });
      if (!Object.keys(files).length)
        throw new Notice("Archive has no supported JSON activity files.");
      Object.values(files).forEach(parse);
    } else parse(bytes);
  }
  return [...out.values()].sort(
    (a, b) => Date.parse(b.time) - Date.parse(a.time),
  );
}
