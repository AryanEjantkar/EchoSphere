import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";

const mode = process.argv[2] || "check";
assert(["before", "review", "check"].includes(mode));
const reference = mode === "review" ? ".preview/before" : "design/baselines";
const out = mode === "review" ? "design/review" : ".preview/" + mode;
const sha = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
for (const [path, expected] of Object.entries({
  "assests/The world studios.mp4":
    "57344b2327409aa9c628b463a2df4ee84c4794fe8e762cdb6857955d28ca7ae6",
  "public/brand.mp4":
    "57344b2327409aa9c628b463a2df4ee84c4794fe8e762cdb6857955d28ca7ae6",
  "assests/White and Green Modern UI UX Presentation.pdf":
    "14575f9695bbe6450a9c52fc2ecb50ffe2d7565f03d9c6581a5036d190df9801",
  "public/logo.jpg":
    "643e1e5173f802c143438c61357ed0887b3ce27e24257f8e3927eebca3a4a6bc",
  "public/sky.jpg":
    "0568ca2185d0c07b1092d2f90258aa5f3d46568d86302f3dc58abccc883590ef",
}))
  assert.equal(sha(path), expected, path);
if (mode === "check")
  assert(
    existsSync(reference + "/desktop.png") &&
      existsSync(reference + "/mobile.png"),
    "Missing approved screenshots. Obtain user approval before installing baselines.",
  );
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  for (const [name, width, height] of [
    ["desktop", 1360, 820],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    await page.goto(process.env.LANDING_URL || "http://127.0.0.1:3100", {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => document.fonts.ready);
    const video = page.locator("main .emblem video");
    await video.evaluate(async (v) => {
      if (
        !v.autoplay ||
        !v.loop ||
        !v.muted ||
        !v.playsInline ||
        v.getAttribute("src") !== "/brand.mp4"
      )
        throw Error("Video contract changed");
      await v.play();
    });
    await page.waitForFunction(
      () => document.querySelector(".emblem video").currentTime > 0.05,
    );
    const starFrame = () => page.locator(".sky").evaluate((c) => c.toDataURL());
    const stars = await starFrame();
    await page.waitForTimeout(180);
    assert.notEqual(await starFrame(), stars, "Star field stopped");
    await video.evaluate(async (v) => {
      v.pause();
      await new Promise((resolve) => {
        v.onseeked = resolve;
        v.currentTime = 2;
      });
    });
    await page.waitForTimeout(200);
    assert.equal(await page.locator("h1").innerText(), "EchoSphere");
    assert.equal(
      await page.locator(".tagline").innerText(),
      "Your Music. Your Universe.",
    );
    assert.equal(
      await page.locator(".tagline+p").innerText(),
      "Choose your music profiles to create your personal 3D universe.",
    );
    assert.equal(await page.locator(".eyebrow, header .brand").count(), 0);
    assert(!/music universe/i.test(await page.locator("body").innerText()));
    const logo = await video.boundingBox(),
      title = await page.locator("h1").boundingBox();
    for (const box of [logo, title])
      assert(Math.abs(box.x + box.width / 2 - width / 2) < 1);
    assert(
      Math.abs(logo.width - logo.height) < 1 &&
        Math.abs(logo.width - (width === 390 ? 136.5 : 188.6)) < 1,
    );
    assert(title.y >= logo.y + logo.height);
    for (const label of ["Explore demo", "Toggle ambient sound"]) {
      const box = await page.getByRole("button", { name: label }).boundingBox();
      assert(box && box.x > width / 2 - 10 && box.y < 40, label);
    }
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.equal(await page.locator(".platform").count(), 6);
    const file = out + "/" + name + ".png";
    const png = await page.screenshot({ path: file, fullPage: true });
    console.log(name, logo.width, "px logo", sha(file));
    if (mode !== "before") {
      const ratio = await page.evaluate(
        async (urls) => {
          const frames = await Promise.all(
            urls.map(async (data) => {
              const img = new Image();
              img.src = "data:image/png;base64," + data;
              await img.decode();
              const c = document.createElement("canvas");
              c.width = img.width;
              c.height = img.height;
              const ctx = c.getContext("2d");
              ctx.drawImage(img, 0, 0);
              return {
                w: c.width,
                h: c.height,
                p: ctx.getImageData(0, 0, c.width, c.height).data,
              };
            }),
          );
          const [a, b] = frames;
          if (a.w !== b.w || a.h !== b.h) return 1;
          let diff = 0;
          for (let i = 0; i < a.p.length; i += 4)
            if (
              Math.max(
                ...[0, 1, 2].map((j) => Math.abs(a.p[i + j] - b.p[i + j])),
              ) > 30
            )
              diff++;
          return diff / (a.w * a.h);
        },
        [
          readFileSync(reference + "/" + name + ".png").toString("base64"),
          png.toString("base64"),
        ],
      );
      console.log("changed pixels", ratio);
      assert(ratio < 0.009, "Landing pixels differ from reference");
    }
    await page.getByRole("button", { name: "More Music Platforms" }).click();
    assert.equal(await page.locator(".platform").count(), 22);
    await page.getByRole("textbox").fill("ListenBrainz");
    assert.equal(await page.locator(".platform").count(), 1);
    await page.close();
  }
} finally {
  await browser.close();
}
