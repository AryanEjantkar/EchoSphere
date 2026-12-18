"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Collection, Entry } from "../libraryScene";
const Viewer = dynamic(() => import("../LibrarySpace"), { ssr: false });

// Development-only, single-record display. No OAuth session or persistence.
export default function Review() {
  const [record, setRecord] = useState<{
    collections: Collection[];
    target: { id: string; collection: string };
  }>();
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "development" ||
      location.host !== "127.0.0.1:3101"
    )
      return;
    const params = new URLSearchParams(location.hash.slice(1));
    const id = params.get("id") || "",
      title = params.get("title"),
      artist = params.get("channel"),
      artwork = params.get("image");
    if (
      !/^[\w-]{11}$/.test(id) ||
      !title ||
      !artist ||
      !artwork ||
      !["mqdefault", "hqdefault"].some(
        (size) =>
          artwork === "https://i.ytimg.com/vi/" + id + "/" + size + ".jpg",
      )
    )
      return;
    const entry: Entry = {
      id,
      title,
      artist,
      system: id,
      topic: params.get("source") !== "public",
      credit:
        params.get("source") === "public"
          ? "YouTube · Public video preview"
          : "YouTube · Topic channel preview",
      href: "https://www.youtube.com/watch?v=" + id,
      images: ["default", "medium", "high", "standard", "maxres"].map(
        (size, i) => ({
          size,
          url: artwork.replace(
            /(mq|hq)default.jpg$/,
            ["", "mq", "hq", "sd", "maxres"][i] + "default.jpg",
          ),
        }),
      ),
      artwork,
    };
    setRecord({
      collections: [{ name: "Review", id: "review", entries: [entry] }],
      target: { collection: "review", id },
    });
  }, []);
  return record ? (
    <Viewer
      {...record}
      provider="YouTube"
      choose={() => {}}
      status="Single video preview"
    >
      Unmodified thumbnail preview
    </Viewer>
  ) : (
    <p>Open a local review link to preview a video.</p>
  );
}
