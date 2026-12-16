import test from "node:test";
import assert from "node:assert/strict";
import { activity, classify } from "./app/youtube/model.ts";
test("Only Music metadata qualifies automatically, even for Topic labels", () => {
  for (const [id, value] of Object.entries({
    10: "Music",
    20: "Gaming",
    24: "Entertainment",
    27: "Education",
    17: "Sports",
    28: "Technology",
    22: "Other",
    "": "Uncertain",
  }))
    assert.equal(
      classify({ categoryId: id, channel: "Example - Topic" }),
      value,
    );
});
test("Watch timestamps preserved, duplicate rows, searches and ads excluded", () => {
  const a = {
    titleUrl: "https://music.youtube.com/watch?v=abcdefghijk",
    time: "2025-01-01T01:01:01Z",
  };
  const b = { ...a, time: "2025-01-01T01:01:02Z" };
  const result = activity([
    a,
    a,
    b,
    { ...b, titleUrl: "https://www.youtube.com/results?search_query=music" },
    { ...a, time: null },
    {
      ...a,
      time: "2025-01-01T01:01:04Z",
      details: [{ name: "From Google Ads" }],
    },
  ]);
  assert.deepEqual(
    [...result.values()].map((x) => x.time),
    [a.time, b.time],
  );
});
