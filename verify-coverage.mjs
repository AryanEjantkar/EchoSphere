import { chromium } from "playwright";
import assert from "node:assert/strict";
const sizes = [10, 50, 100, 500, 1000];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  for (const [width, height] of [
    [1360, 820],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const calls = new Set();
    await page.route("**/api/auth/google/**", (r) => {
      const u = new URL(r.request().url()),
        a = u.pathname.split("/").pop(),
        q = u.searchParams;
      const skip = Number(q.get("next") || 0);
      const n = Number(q.get("list") || 10);
      const collection = sizes.map((id) => ({
        id: String(id),
        title: "Sector " + id,
        privacy: "private",
      }));
      const rows = Array.from({ length: Math.min(125, n - skip) }, (_, j) => {
        const i = skip + j;
        return {
          id: "v" + i,
          channelId: "c" + i,
          title: "Recording " + i,
          channel: "Artist " + i + " - Topic",
          categoryId: "10",
        };
      });
      calls.add([a, n, skip].join("/"));
      const json = {
        status: { library: true },
        channel: { channels: ["Fixture"] },
        playlists: {
          lists: collection.slice(skip, skip + 3),
          next: skip ? undefined : "3",
        },
        likes: {
          videos: rows.slice(skip ? 5 : 0, skip ? 10 : 5),
          next: skip ? undefined : "5",
        },
        items: {
          videos: rows,
          next: skip + 125 < n ? String(skip + 125) : undefined,
        },
      }[a];
      return json ? r.fulfill({ json }) : r.abort();
    });
    const click = async (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto("http://127.0.0.1:3100/youtube");
    await page.locator(".cosmic canvas").waitFor();
    await click("Command Centre");
    await page
      .getByText("All returned pages loaded", { exact: true })
      .waitFor();
    assert(
      calls.has("likes/10/5") &&
        calls.has("playlists/10/3") &&
        calls.has("items/1000/875"),
    );
    await click("Return to Universe");
    await page.evaluate(() => {
      const stamp = document.createElement("div");
      stamp.innerText = "SYNTHETIC PREVIEW";
      stamp.style =
        "position:fixed;bottom:3px;right:6px;z-index:100;color:#fff;font:10px sans-serif";
      document.body.append(stamp);
    });
    for (const n of sizes) {
      await click("Sector " + n);
      const scene = page.locator('.labels[data-rendered="' + n + '"]');
      await scene.waitFor({ state: "attached" });
      const visible = await scene.locator("button:visible").count();
      const buttons = await scene.locator("button").allTextContents();
      assert.equal(
        new Set(buttons.filter((x) => x.startsWith("Artist "))).size,
        n,
      );
      if (n === 500)
        await page.screenshot({ path: ".preview/coverage-" + width + ".png" });
      await click("All systems · " + n);
      const index = page.locator(".systemIndex button");
      const names = await index.locator("span").allTextContents();
      assert.equal(new Set(names).size, n);
      for (let i = 0; i < n; i++) assert(names.includes("Artist " + i));
      if (n === 500)
        await page.screenshot({ path: ".preview/index-" + width + ".png" });
      await page.getByLabel("Find a system").fill("Artist " + (n - 1));
      await index.first().click();
      await page.locator(".librarySpace[data-level=system]").waitFor();
      assert.equal(
        await page.locator(".libInfo h2").innerText(),
        "Artist " + (n - 1),
      );
      await click("Visit planet");
      await page.locator(".librarySpace[data-level=planet]").waitFor();
      assert.equal(
        await page.locator(".libInfo h2").innerText(),
        "Recording " + (n - 1),
      );
      await click("Universe");
      console.log({ width, systems: n, labels: visible, searchable: n });
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
