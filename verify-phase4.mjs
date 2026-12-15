import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
const base = "http://127.0.0.1:3100";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const dir = "design/phase4";
mkdirSync(dir, { recursive: true });
const p = await b.newPage({
  viewport: { width: 1360, height: 820 },
  hasTouch: true,
});
const errors = [];
p.setDefaultTimeout(23000);
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.log("page error", e.message);
});
const btn = (name) => p.getByRole("button", { name, exact: true }).first();
const click = (name) => btn(name).click();
const wait = (ms) => p.waitForTimeout(ms);
const shot = async (name) => {
  await p.locator(".map4 canvas").waitFor();
  await wait(name.includes("collision") ? 4600 : 1400);
  await p.screenshot({ path: dir + "/" + name + ".png", timeout: 35000 });
  console.log(name, "captured");
};
async function sample(ms) {
  const a = await p.evaluate(async (ms) => {
    const canvas = document.querySelector(".map4 canvas"),
      gl = canvas.getContext("webgl2");
    const renderer = gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
    const start = performance.now(),
      heap = performance.memory?.usedJSHeapSize;
    const frames = [];
    await new Promise((resolve) => {
      function frame(t) {
        frames.push(t);
        if (t - start > ms) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    const end = performance.now();
    return {
      renderer,
      fps: +((frames.length * 1000) / (end - start)).toFixed(1),
      frames: frames.length,
      seconds: Math.round((end - start) / 1000),
      heap: [heap, performance.memory?.usedJSHeapSize].map((x) =>
        Math.round(x / 1048576),
      ),
    };
  }, ms);
  console.log("sample", JSON.stringify(a));
}
async function download(name) {
  const [file] = await Promise.all([p.waitForEvent("download"), click(name)]);
  return readFileSync(await file.path(), "utf8");
}
const demo = async () => {
  await p.goto(base, { waitUntil: "networkidle" });
  await click("Explore demo");
  await click("Social exploration");
  await p.locator(".map4 canvas").waitFor();
};
try {
  await demo();
  await shot("discovery");
  await p.locator(".card4 button").first().click();
  await click("Missions");
  await p.getByRole("checkbox").check();
  await click("Discovery");
  await click("Collision");
  await click("Try synthetic demo");
  await shot("collision");
  assert.equal(
    (await p.locator(".pair4 strong").innerText()) !== "Unavailable",
    true,
  );
  await sample(20000);
  await click("Explore shared system");
  await shot("shared");
  p.once("dialog", (d) => d.accept());
  await p
    .locator("button")
    .filter({ hasText: "Save shared playlist" })
    .first()
    .click();
  await click("Playlists");
  await p.getByPlaceholder("Playlist name").fill("Night drive");
  await click("New playlist");
  for (let i = 0; i < 6; i++) await p.locator(".lib4:enabled").first().click();
  await p.locator(".entry4").nth(5).waitFor();
  const first = await p.locator(".entry4").first().innerText();
  await p.locator(".entry4").first().dragTo(p.locator(".entry4").nth(2));
  assert.notEqual(await p.locator(".entry4").first().innerText(), first);
  await p.getByPlaceholder("Playlist name").fill("Night sky");
  await click("Rename");
  for (const type of ["JSON", "CSV", "M3U"])
    assert((await download(type)).length > 50);
  await shot("builder");
  await click("Trace constellation");
  await p
    .locator(".related")
    .getByText(/My playlist/)
    .waitFor();
  await demo();
  await click("Playlists");
  assert.equal(await p.locator(".entry4").count(), 6);
  await click("Missions");
  console.log("progress", await p.locator(".pair4").innerText());
  await click("Discovery");
  await click("Saved (1)");
  await click("Share");
  const profile = JSON.parse(await download("Download profile JSON"));
  assert(
    !JSON.stringify(profile).match(
      /source|timestamp|history|plays|token|email/,
    ),
  );
  await click("Collision");
  await click("Try synthetic demo");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile-collision");
  await click("Discovery");
  await click("For you");
  await shot("mobile-discovery");
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Collision");
  await click("Clear comparison");
  await p.getByRole("checkbox").check();
  for (const side of ["A", "B"]) {
    await p.selectOption('[aria-label="Universe ' + side + '"]', "file");
    await p
      .locator('[aria-label="File ' + side + '"]')
      .setInputFiles({
        name: "profile.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(profile)),
      });
  }
  await click("Start collision");
  assert.equal(await p.locator(".pair4 strong").innerText(), "100%");
  console.log("profile roundtrip OK");
  await click("Clear comparison");
  await p.getByRole("checkbox").check();
  for (const side of ["A", "B"]) {
    await p.selectOption('[aria-label="Universe ' + side + '"]', "file");
    const csv =
      side === "A"
        ? "artist,title,genre\nAlpha,Track,Pop\nBeta,Song,Folk"
        : "artist,title,genre\nAlpha,Track,Pop";
    await p
      .locator('[aria-label="File ' + side + '"]')
      .setInputFiles({
        name: "library.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv),
      });
  }
  await click("Start collision");
  assert.equal(await p.locator(".pair4 strong").innerText(), "50%");
  console.log("two libraries OK");
  if (process.env.LIVE_LISTENS === "1") {
    await click("Clear comparison");
    await p.getByRole("checkbox").check();
    for (const side of ["A", "B"]) {
      await p.selectOption('[aria-label="Universe ' + side + '"]', "public");
      await p
        .locator('[aria-label="Username ' + side + '"]')
        .fill(side === "A" ? "rob" : "lucifer");
      await click("Load " + side);
      await wait(1500);
    }
    await click("Start collision");
    assert.match(await p.locator(".pair4 strong").innerText(), /^\d+%$/);
    console.log(
      "public comparison",
      await p.locator(".pair4 strong").innerText(),
    );
  }
  await p.evaluate(() =>
    document
      .querySelector(".map4 canvas")
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context")
      .loseContext(),
  );
  await p.getByText(/3D unavailable/).waitFor();
  await click("Return to universe");
  await p.locator(".cosmic canvas").waitFor();
  assert.deepEqual(errors, []);
  console.log("PHASE 4 PASSED");
} catch (e) {
  console.log(
    (
      await p
        .locator("body")
        .innerText()
        .catch(() => "")
    ).slice(0, 260),
  );
  throw e;
} finally {
  await b.close();
}
