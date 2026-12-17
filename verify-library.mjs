// Offline rendering contract only. No Google account, tokens or remote requests.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
const songs = [
  "Tidal Light",
  "Velvet Horizon",
  "Polar Dawn",
  "Solstice",
  "Meridian",
  "Satellite",
  "Northbound",
  "Neon Sea",
  "Aster",
  "Afterglow",
  "Violet",
  "Falling",
  "Arc",
  "Omni",
  "Light",
  "Earth",
  "Discovery",
  "Trace",
  "Reflection",
  "Echo",
  "Sky",
  "Dream",
  "Dusk",
  "Cold",
].map((title, i) => ({
  title,
  id: "fixture" + i,
  channelId: "ch" + Math.floor(i / 4),
  channel: [
    "Aurelia - Topic",
    "Orion - Topic",
    "Moonrise - Topic",
    "Celeste - Topic",
    "Atlas - Topic",
    "Test uploader",
  ][Math.floor(i / 4)],
  categoryId: "10",
}));
const lists = [
  "After Hours",
  "Stardust",
  "Night Drive",
  "Daybreak",
  "Solstice",
  "Aurora",
  "Cosmic Drift",
  "Orbit",
  "Horizon",
].map((title, i) => ({ title, id: "test" + i, privacy: "private" }));
try {
  for (const [width, height, label] of [
    [1360, 820, "desktop"],
    [390, 844, "mobile"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(45000);
    await p.route("**/api/auth/google/**", (r) => {
      const action = new URL(r.request().url()).pathname.split("/").pop();
      const json = {
        status: { library: true, profile: "test-session" },
        channel: { channels: ["Synthetic fixture"] },
        playlists: { lists },
        likes: {
          videos: [
            ...songs,
            { ...songs[0], title: "Excluded", id: "other", categoryId: "20" },
          ],
        },
        items:
          new URL(r.request().url()).searchParams.get("list") === "test1"
            ? {
                videos: Array.from({ length: 2000 }, (_, i) => ({
                  id: "large" + i,
                  title: "Number " + i,
                  channelId: "unique" + i,
                  channel: "Solo " + i + " - Topic",
                  categoryId: "10",
                })),
              }
            : { videos: songs },
      }[action];
      return json ? r.fulfill({ json }) : r.abort();
    });
    await p.goto("http://127.0.0.1:3100/youtube");
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const click = (name) => button(name).click();
    const shot = async (name) => {
      await p.waitForTimeout(900);
      await p.screenshot({
        path: ".preview/library-" + label + "-" + name + ".png",
      });
    };
    await p.locator(".cosmic canvas").waitFor();
    await button("After Hours").waitFor();
    await p.evaluate(() => {
      const stamp = document.createElement("div");
      stamp.innerText = "SYNTHETIC PREVIEW";
      stamp.style =
        "position:fixed;bottom:4px;right:10px;z-index:99;color:#ddd;font:10px sans-serif;letter-spacing:2px";
      document.body.append(stamp);
    });
    assert(
      await p
        .locator(".cosmic canvas")
        .evaluate(
          (c) =>
            c.clientWidth === innerWidth &&
            c.clientHeight === innerHeight &&
            !!c.getContext("webgl2"),
        ),
    );
    await shot("overview");
    await click("After Hours");
    await button("Aurelia").waitFor();
    await shot("galaxy");
    await click("Aurelia");
    await button("Tidal Light").waitFor();
    await p
      .locator(".labels[data-planets='4'] .focusTag")
      .filter({ hasText: "Aurelia" })
      .click();
    await p.getByText("4 songs", { exact: true }).waitFor();
    await click("Close panel");
    await shot("system");
    await click("Tidal Light");
    await click("Set as home");
    await p
      .locator(".labels[data-planets='1'] .focusTag")
      .filter({ hasText: "Tidal Light" })
      .waitFor();
    await shot("planet");

    const check = async (level) =>
      p.locator('.librarySpace[data-level="' + level + '"]').waitFor();
    await click("Zoom Out");
    await check("system");
    await click("Zoom Out");
    await check("galaxy");
    await click("Zoom Out");
    await check("overview");
    await click("Back");
    await check("galaxy");
    await click("Forward");
    await check("overview");
    await click("Reset Camera");
    await click("Universe");
    await click("Home");

    await check("home");
    await button("Earth · Tidal Light · User-selected").waitFor();
    await click("Full universe");
    await click("After Hours");
    await click("Orion");
    await click("Set as Sun");
    await click("Home");
    await button("Sun · Orion · User-selected").waitFor();
    await button("Earth · Tidal Light · User-selected").waitFor();
    await shot("home");
    await click("Artist · Aurelia");
    await check("system");

    await click("Free flight");
    await click("Guided");
    await click("Search");
    await p.getByPlaceholder("Find a galaxy, artist or song").fill("Excluded");
    assert.equal(await p.locator(".libPair").count(), 0);
    await p.getByPlaceholder("Find a galaxy, artist or song").fill("Dream");
    await p
      .locator(".libPair")
      .getByText("Uploader · Test uploader")
      .first()
      .waitFor();
    await click("Close panel");
    await click("Library");
    await p
      .getByText("24 music videos among 24 loaded", { exact: false })
      .waitFor();

    await click("Close panel");
    await click("Visit planet");
    await click("Details · 0 links");
    await p.locator('input[name="Primary"]').fill("Aurelia");
    await p.locator('input[name="Featured"]').fill("Orion; Celeste");
    await click("Save session credits");
    await click("Zoom Out");
    await click("Details · 2 links");
    await click("Wormholes on");
    assert.equal(await p.getByText(/Travel to Orion/).count(), 0);
    await click("Wormholes off");
    await p
      .getByText(/Travel to Orion/)
      .first()
      .click();
    await p
      .locator(".libInfo h2")
      .getByText("Orion", { exact: true })
      .or(p.locator(".libInfo h2").filter({ hasText: "Orion" }))
      .first()
      .waitFor();
    await shot("wormhole");
    await click("Command Centre");
    await p.locator(".command").waitFor();
    await shot("station");
    await click("Return to Universe");
    await click("Stardust");
    await p.locator('.librarySpace[data-systems="2000"]').waitFor();
    await p.locator(".labels button:visible").first().waitFor();
    await shot("large");
    const perf = await p.evaluate(async () => {
      const gl = document.querySelector(".cosmic canvas").getContext("webgl2");
      const renderer = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
      let frames = 0,
        start = performance.now();
      await new Promise((resolve) => {
        function tick() {
          frames++;
          if (performance.now() - start > 3000) resolve();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      return {
        renderer,
        callbacksPerSecond: (frames * 1000) / (performance.now() - start),
        labels: document.querySelectorAll(".labels button:not([hidden])")
          .length,
      };
    });
    console.log(width, height, perf);
    await click("Search");
    await p
      .getByPlaceholder("Find a galaxy, artist or song")
      .fill("Number 1999");
    await p.locator(".libPair").getByText("Number 1999").first().click();
    await check("planet");
    await p.keyboard.press("Escape");
    await check("system");
    await click("Command Centre");
    await click("Load all owned playlists & likes");
    await p.getByText("All returned pages loaded", { exact: true }).waitFor();
    await p.reload();
    await button("Unclassified").waitFor();
    await click("Home");
    await button("Sun · Orion · User-selected").waitFor();
    await button("Earth · Tidal Light · User-selected").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      label,
      "synthetic scene hierarchy, selection, home, navigation, flight, category exclusion, uploader and drawer passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
