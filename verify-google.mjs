import assert from "node:assert/strict";
import { chromium } from "playwright";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
});
try {
  for (const width of [1360, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.goto(base + "/#google");
    const connect = page.getByRole("button", {
      name: "Connect Google Account",
    });
    await connect.waitFor();
    assert(await connect.isVisible());
    await page.getByText("Open YouTube library", { exact: false }).click();
    await page.getByText("Connect your library", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Activity", exact: true }).click();
    await page
      .getByRole("button", { name: "Authorize YouTube activity" })
      .waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    for (const mode of ["library", "history"]) {
      const req = await page.request.post(
        base + "/api/auth/google/start?mode=" + mode,
        { headers: { origin: base }, maxRedirects: 0 },
      );
      assert.equal(req.status(), 303);
      const u = new URL(req.headers().location);
      assert(
        u.hostname === "accounts.google.com" &&
          !!u.searchParams.get("code_challenge") &&
          !!u.searchParams.get("state"),
      );
      assert(
        u.searchParams.get("scope") ===
          "https://www.googleapis.com/auth/" +
            (mode === "library"
              ? "youtube.readonly"
              : "dataportability.myactivity.youtube"),
      );
      assert(u.searchParams.get("include_granted_scopes") === "false");
      assert(
        u.searchParams.get("redirect_uri") ===
          base + "/api/auth/google/callback",
      );
    }
    await page.goto(base + "/api/auth/google/callback?state=invalid");
    await page.getByText("Sign-in expired", { exact: false }).waitFor();
    assert.equal(
      (
        await page.request.post(base + "/api/auth/google/likes", {
          headers: { origin: base },
        })
      ).status(),
      401,
    );
    console.log(
      width,
      "Google dialog, consent scopes, callback and disconnected states passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
