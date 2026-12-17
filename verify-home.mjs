import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  for (const width of [1360, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:3100", { waitUntil: "networkidle" });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.getByPlaceholder("Search music platforms").fill("JSON");
    await p.locator(".platform").first().click();
    const rows = [];
    for (const [artist, title, days] of [
      ["A", "Earthsong", [1, 2, 3]],
      ["B", "West", [4, 5]],
      ["B", "East", [6, 7]],
      ["C", "Dawn", [44, 45, 46, 47, 48, 49]],
    ])
      for (const d of days)
        rows.push({
          artist,
          title,
          timestamp: new Date(Date.now() - 86400000 * d).toISOString(),
        });
    await p
      .locator("input[type=file]")
      .setInputFiles({
        name: "history.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(rows)),
      });
    await click("Import music");
    await click("Create universe");
    await click("Home");
    const panel = p.locator(".homeDeck");
    const period = p.getByLabel("Home period");
    await period.selectOption("0");
    assert.match(await panel.innerText(), /Earthsong/);
    assert.match(await panel.innerText(), /Sun · B/);
    await period.selectOption("1");
    assert.match(await panel.innerText(), /Earth · Dawn/);
    assert.match(await panel.innerText(), /Sun · C/);
    await period.selectOption("2");
    assert.match(await panel.innerText(), /partial coverage/);
    await period.selectOption("3");
    assert.match(await panel.innerText(), /13 dated plays/);
    await click("Full universe");
    await click("Home");
    assert.equal(await period.inputValue(), "3");
    assert.deepEqual(errors, []);
    console.log(
      width,
      "synthetic dated import, four periods and independent Home rankings passed",
    );
    await p.close();
  }
} finally {
  await browser.close();
}
