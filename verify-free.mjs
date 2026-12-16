import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const [width, height] of [
    [1360, 820],
    [390, 844],
  ]) {
    const p = await b.newPage({ viewport: { width, height } });
    const codes = [];
    p.on("response", (r) => {
      if (r.url().startsWith("https://api.listenbrainz.org/1/user/"))
        codes.push(r.status());
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.goto("http://127.0.0.1:3100/spotify");
    await click("Use ListenBrainz");
    await p.getByPlaceholder("ListenBrainz username").waitFor();
    await p.reload();
    await click("Spotify");
    await click("Free listening history via ListenBrainz");
    await p.getByPlaceholder("ListenBrainz username").fill("rob");
    await p.getByRole("checkbox").check();
    await click("Load public profile");
    await p.locator("dialog").waitFor({ state: "hidden" });
    const count = () => p.evaluate(() => JSON.parse(localStorage.echo).length);
    const before = await count();
    await click("Create universe");
    await p
      .locator(".labels button")
      .first()
      .waitFor({ state: "attached", timeout: 60000 });
    const after = await count();
    assert.deepEqual(codes, [200, 200]);
    assert.ok(before > 0 && after >= before);
    assert.ok(
      await p.evaluate(
        () => !!document.querySelector(".cosmic canvas").getContext("webgl2"),
      ),
    );
    console.log(width, "public profile", codes, before, after, "WebGL passed");
    await p.close();
  }
} finally {
  await b.close();
}
