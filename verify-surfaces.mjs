import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  const p = await browser.newPage({
    viewport: { width: 1360, height: 820 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push("shader");
  });
  await p.goto(process.env.LANDING_URL || "http://127.0.0.1:3100");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await click("Explore demo");
  await p.locator(".cosmic canvas").waitFor();
  await click("Search");
  await p.locator(".finder input").fill("Space Song");
  await p.locator(".songs button").first().click();
  await p.locator(".labels[data-planets='1'] .focusTag:visible").waitFor();
  await p.locator("summary").filter({ hasText: "Planet surface" }).click();
  const input = p.getByLabel("Session cover", { exact: true });
  const upload = (buffer) =>
    input.setInputFiles({ name: "test.png", mimeType: "image/png", buffer });
  const png = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    for (let x = 0; x < 512; x++) {
      g.fillStyle =
        "hsl(200 86% " +
        (23 + 9 * Math.sin(x * 0.12) + 6 * Math.cos(x * 0.045)) +
        "%)";
      g.fillRect(x, 0, 1, 512);
    }
    g.textAlign = "center";
    g.fillStyle = "#ffffff";
    g.font = "bold 18px sans-serif";
    g.fillText("SYNTHETIC PREVIEW", 256, 117);
    g.fillStyle = "#ff4939";
    g.font = "900 48px sans-serif";
    g.fillText("DUET", 256, 164);
    for (const x of [200, 312]) {
      g.fillStyle = "#fc533e";
      g.beginPath();
      g.arc(x, 245, 47, 0, 7);
      g.fill();
      g.fillStyle = "#4bcaff";
      g.beginPath();
      g.ellipse(x, 416, 64, 117, 0, 0, 7);
      g.fill();
      g.fillStyle = "#ff463d";
      g.fillRect(x - 8, 300, 16, 85);
    }
    return c.toDataURL().split(",")[1];
  });
  await upload(Buffer.from(png, "base64"));
  const loaded = () => p.locator(".labels[data-textures='1']").waitFor();
  await loaded();
  for (const q of ["Low", "Medium", "High"]) {
    await p.getByLabel("Graphics", { exact: true }).selectOption(q);
    await p.waitForTimeout(700);
    await loaded();
  }
  const slider = p.getByRole("slider", { name: "Artwork blend" });
  assert.equal(await slider.inputValue(), "85");
  await p.screenshot({ path: ".preview/blend-after.png" });
  const center = () =>
    p.screenshot({ clip: { x: 620, y: 350, width: 120, height: 120 } });
  await slider.press("Home");
  assert.equal(await slider.inputValue(), "0");
  await p.waitForTimeout(300);
  const zero = await center();
  await slider.press("End");
  assert.equal(await slider.inputValue(), "100");
  await p.waitForTimeout(300);
  assert.notDeepEqual(await center(), zero);
  await loaded();
  await p
    .getByLabel("Planet surface", { exact: true })
    .selectOption("Realistic");
  await p.locator(".labels:not([data-textures])").waitFor();
  await p.getByLabel("Planet surface", { exact: true }).selectOption("Artwork");
  await loaded();
  await upload(Buffer.from("invalid"));
  await p.waitForTimeout(700);
  assert.equal(await p.locator(".labels[data-textures]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Surface modes, focus, three presets, decode fallback passed");
} finally {
  await browser.close();
}
