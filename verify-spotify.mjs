import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const base = "http://127.0.0.1:3100";
try {
  for (const [width, height] of [
    [1360, 820],
    [390, 844],
  ]) {
    const p = await b.newPage({ viewport: { width, height } }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Spotify", exact: true }).click();
    await p.getByText("Not connected", { exact: true }).waitFor();
    const btn = p.getByRole("button", { name: "Connect Spotify Account" });
    assert.ok(await btn.isVisible());
    const status = await (
      await p.request.get(base + "/api/auth/spotify/status")
    ).json();
    assert.equal(await btn.isDisabled(), !!status.error);
    assert.ok(
      await p
        .locator("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    await p.goto(
      base + "/api/auth/spotify/callback?error=access_denied&state=invalid",
    );
    await p.getByText(/login link expired/).waitFor();
    await p.goto(base + "/spotify");
    await p.getByText("Return to Spotify setup").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      width,
      "Spotify setup, invalid state and disconnected library passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
