import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
mkdirSync("design/phase3", { recursive: true });
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 820 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error")
      console.log("Console", msg.text().slice(0, 165));
  });
  p.setDefaultTimeout(30000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const bay = (text) =>
    p.locator(".bay button").filter({ hasText: text }).first().click();
  const wait = (ms) => p.waitForTimeout(ms);
  const shot = async (name) => {
    await wait(2350);
    await p.screenshot({ path: "design/phase3/" + name + ".png" });
    console.log("captured", name);
  };
  await p.goto(base, { waitUntil: "networkidle" });
  await click("Explore demo");
  await p.locator(".cosmic canvas").waitFor();
  await wait(3000);
  console.log(
    await p.evaluate(() => {
      let g = document.querySelector(".cosmic canvas").getContext("webgl2");
      return g.getParameter(
        g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  );
  await click("Dock at station");
  await p.getByText("Top artists").waitFor();
  await shot("station");
  await click("Close console");
  for (const song of ["Space Song", "Saturn", "Yellow", "Midnight City"]) {
    await click("Search");
    await p.locator(".finder input").fill(song);
    await p.locator(".songs button").first().click();
    await click("Add to playlist");
  }
  await click("Constellations");
  await bay("My playlist");
  await shot("constellation");
  const fps = async () =>
    p.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0,
            start = performance.now();
          function frame() {
            const time = performance.now() - start;
            if (time > 4000)
              resolve({
                frames,
                ms: Math.round(time),
                fps: Math.round((frames * 10000) / time) / 10,
              });
            else {
              frames++;
              requestAnimationFrame(frame);
            }
          }
          requestAnimationFrame(frame);
        }),
    );
  console.log("Medium desktop", await fps());
  await click("Constellations");
  await bay("Space Song");
  await p.locator(".related button").filter({ hasText: "Connections" }).click();
  await bay("Depression Cherry");
  await shot("album");
  await click("Close console");
  await click("Universe Overview");
  await wait(2000);
  await click("Flight controls");
  await bay("Start free flight");
  await p.keyboard.down("Shift");
  await p.keyboard.down("w");
  await wait(800);
  console.log("boost", await p.locator("[data-flight]").innerText());
  assert(parseFloat(await p.locator("[data-flight]").innerText()) > 8);
  await p.mouse.move(540, 410);
  await p.mouse.down();
  await p.mouse.move(620, 440, { steps: 6 });
  await p.mouse.up();
  await p.keyboard.down("Space");
  await wait(300);
  assert.equal(parseFloat(await p.locator("[data-flight]").innerText()), 0);
  for (const k of ["Shift", "w", "Space"]) await p.keyboard.up(k);
  await click("Flight controls");
  await p.locator(".bay select").selectOption("home:0");
  await bay("Autopilot");
  await p.locator(".caption h2").filter({ hasText: "Earth" }).waitFor();
  console.log("Flight passed");
  await click("Universe Overview");
  await p.selectOption("[aria-label=Graphics]", "Low");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  console.log("Low mobile viewport", await fps());
  await p.locator('[aria-label="Space station"]').tap();
  await shot("mobile-station");
  await click("Close console");
  await click("Music profiles");
  await p.setViewportSize({ width: 1280, height: 800 });
  const rows = [],
    end = 1750000000;
  function add(artist, genre, n, days, extra = {}) {
    for (let j = 0; j < n; j++)
      rows.push({
        artist,
        genre,
        title: artist,
        timestamp: end - days * 86400 - j * 300,
        ...extra,
      });
  }
  add("Old", "Dance", 1, 19);
  const parent = {
    album: "Fixture",
    isrc: "USABC2300001",
    collaborators: ["Fading"],
    saved: true,
    playlist: "Travel",
  };
  add("Rising", "Rock", 3, 9, parent);
  add("Rising", "Rock", 9, 1, parent);
  add("Fading", "Dance", 8, 8, { playlist: "Travel" });
  add("New", "Indie", 1, 0);
  rows.push({
    artist: "Rising",
    title: "Encore",
    isrc: "USABC2300002",
    version_of: "USABC2300001",
    version_type: "live",
  });
  await p.getByPlaceholder("Search music platforms").fill("JSON");
  await p.locator(".platform").click();
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(rows)),
    });
  await click("Import music");
  await click("Create universe");
  await p.locator(".cosmic canvas").waitFor();
  for (const ev of [
    "Comet",
    "Supernova",
    "Black hole",
    "Nebula",
    "Galaxy formation",
    "Shooting star",
  ]) {
    await click("Cosmic events");
    await bay(ev);
    await wait(2050);
    assert((await p.locator(".related").innerText()).includes(ev));
  }
  console.log("All six event replays passed");
  await click("Constellations");
  await bay("Travel");
  await click("Constellations");
  await bay("Rising");
  await p.getByText("✦ Saved").waitFor();
  await p.locator(".related button").filter({ hasText: "Connections" }).click();
  await bay("Moon");
  await p.locator(".caption h2").filter({ hasText: "Encore" }).waitFor();
  await click("Rising");
  await p.locator(".related button").filter({ hasText: "Connections" }).click();
  await bay("Wormhole to Fading");
  await wait(2300);
  assert.equal(await p.locator(".caption h2").innerText(), "Fading");
  console.log("Saved satellite, version and collaboration destinations passed");
  const meta = await p.request.get(
    base + "/api/recording?id=5a8f7959-6906-4672-ac64-f994e98976ae",
  );
  console.log("MusicBrainz", meta.status(), (await meta.text()).slice(0, 140));
  await p.evaluate(() =>
    document
      .querySelector(".cosmic canvas")
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context")
      .loseContext(),
  );
  await p.locator(".flatnote").waitFor();
  assert.deepEqual(errors, []);
  console.log("Fallback passed");
} finally {
  await browser.close();
}
