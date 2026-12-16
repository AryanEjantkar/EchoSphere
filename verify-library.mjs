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
        status: { library: true },
        channel: { channels: ["Synthetic fixture"] },
        playlists: { lists },
        likes: {
          videos: [
            ...songs,
            { ...songs[0], title: "Excluded", id: "other", categoryId: "20" },
          ],
        },
        items: { videos: songs },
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
    await shot("system");
    await click("Tidal Light");
    await click("Set as home");
    await shot("planet");
    await click("Universe");
    await click("Home");
    await button("Home planet").waitFor();
    await click("Back");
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
    await p.locator(".libTop").getByText("Library").click();
    await p
      .getByText("24 music videos among 24 loaded", { exact: false })
      .waitFor();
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
