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
  await p.goto("http://127.0.0.1:3100");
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
    g.fillStyle = "#220953";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#ff9140";
    g.beginPath();
    g.arc(256, 240, 151, 0, 7);
    g.fill();
    g.fillStyle = "#220953";
    for (let i = 0; i < 10; i++) g.fillRect(0, 245 + i * 16, 512, i + 1);
    g.fillStyle = "white";
    g.font = "bold 42px sans-serif";
    g.textAlign = "center";
    g.fillText("SYNTHETIC", 256, 220);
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
  await p.screenshot({ path: ".preview/texture62.png" });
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
