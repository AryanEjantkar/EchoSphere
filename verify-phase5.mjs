import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const p = await b.newPage({
  viewport: { width: 1360, height: 820 },
  hasTouch: true,
});
const errors = [];
p.on("pageerror", (e) => {
  console.log(e.message);
  errors.push(e.message);
});
p.setDefaultTimeout(15000);
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const by = (name) => p.getByLabel(name, { exact: true });
const path = "design/phase5/";
mkdirSync(path, { recursive: true });
const wait = (ms) => p.waitForTimeout(ms);
const shot = async (name) => {
  await wait(1600);
  await p.screenshot({ path: path + name + ".png" });
  console.log(name);
};
async function download(name) {
  const [file] = await Promise.all([p.waitForEvent("download"), click(name)]);
  return readFileSync(await file.path());
}
async function enter() {
  await click("Explore demo");
  await click("Space station");
  await click("Music Time Machine");
  await p.locator(".h5 .map4 canvas").waitFor();
}
try {
  await p.goto("http://127.0.0.1:3100", { waitUntil: "networkidle" });
  await enter();
  await p.evaluate(() => {
    window.prevCanvas = document.querySelector(".h5 canvas");
  });
  await click("Previous period");
  await shot("timeline");
  await click("Next period");
  for (const u of ["Year", "Week", "Day", "Month"]) {
    await by("Interval").selectOption(u);
    await click("Previous period");
  }
  await by("Universe mode").selectOption("Cumulative");
  await by("Speed").selectOption("2");
  await click("Play");
  await wait(1250);
  await click("Pause");
  await by("Scrub history").press("Home");
  await wait(350);
  assert.ok(
    await p.evaluate(
      () => window.prevCanvas === document.querySelector(".h5 canvas"),
    ),
  );
  await p.getByText("Custom dates · UTC").click();
  await by("Start date").fill("2024-01-01");
  await by("End date").fill("2024-01-31");
  await click("Apply dates");
  assert.equal(
    await p.locator(".h5").getAttribute("data-period"),
    "2024-01-01 – 2024-01-31",
  );
  await click("Visit home");
  await wait(1100);
  await click("Overview");
  await click("Archive");
  await by("Snapshot name").fill("First light");
  await click("Save snapshot");
  const snap = JSON.parse(await download("Export"));
  assert.equal(snap.demo, true);
  await click("Restore");
  await click("Present");
  await click("Archive");
  await click("Save snapshot");
  await shot("archive");
  await click("Compare");
  await by("Period A").selectOption({ label: "First light" });
  await by("Period B").selectOption({ label: "Sky 2" });
  await p.getByText(/% similarity/).waitFor();
  await wait(3000);
  await shot("comparison");
  await click("Evolution");
  await shot("evolution");
  await click("Passport");
  await by("Explorer name").fill("Nova");
  for (const layout of [
    "Music Wrapped",
    "Cosmic Minimal",
    "Galaxy Explorer",
    "Stellar Identity",
  ])
    await by("Style").selectOption(layout);
  for (const format of ["Landscape", "Square", "Portrait"]) {
    await by("Format").selectOption(format);
    await wait(450);
    const png = await download("PNG · 2×");
    assert.equal(png.readUInt32BE(16), format === "Landscape" ? 3000 : 2100);
  }
  const card = JSON.parse(await download("Passport JSON"));
  assert.equal(card.name, "Nova");
  assert.ok(!card.stats.Achievements);
  await shot("passport");
  await click("Rewind");
  await click("Play");
  await wait(500);
  await click("Pause");
  await click("Skip");
  await shot("rewind");
  for (let i = 0; i < 7; i++) await click("Skip");
  await p.locator(".pass5").waitFor();
  await click("Replay");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Timeline");
  await shot("mobile-timeline");
  await click("Passport");
  await shot("mobile-passport");
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.reload();
  await enter();
  await click("Passport");
  assert.equal(await by("Explorer name").inputValue(), "Nova");
  await click("Archive");
  assert.equal(await p.getByRole("button", { name: "Restore" }).count(), 2);
  p.on("dialog", (d) => d.accept());
  await click("Delete");
  await by("Import snapshot").setInputFiles({
    name: "restore.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(snap)),
  });
  await p.getByText("First light", { exact: true }).waitFor();
  await click("Clear archive & preferences");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("echo.demo.v5")),
    null,
  );
  await p.evaluate(
    () =>
      (localStorage.echo = JSON.stringify(
        Array.from({ length: 20 }, (_, i) => ({
          artist: "Fixture",
          title: "Test",
          genre: "Pop",
          source: "JSON listening-history import",
          time: Date.UTC(2025, 0, 1 + (i % 3), 0, i),
          album: "",
          isrc: "",
        })),
      )),
  );
  await p.reload();
  await click("Create universe");
  await click("Cosmic events");
  await click("Eclipse Mode");
  await click("Replay eclipse");
  await wait(1200);
  await p.evaluate(
    () =>
      (localStorage.echo = JSON.stringify([
        {
          artist: "Fixture",
          title: "Test",
          source: "M3U/M3U8 playlist import",
          time: 0,
          album: "",
          isrc: "",
        },
      ])),
  );
  await p.reload();
  await click("Create universe");
  await click("Space station");
  await click("Music Time Machine");
  await p.getByText(/Historical playback unavailable/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Phase 5 passed");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(0, 750));
  throw e;
} finally {
  await b.close();
}
