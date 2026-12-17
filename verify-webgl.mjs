import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(30000);
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 800));
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const wait = async () => p.waitForTimeout(3400);
  const shot = async (name) => {
    await wait();
    await p.screenshot({
      path: ".preview/EchoSphere-" + name + ".png",
      timeout: 35000,
    });
    console.log(
      name,
      await p
        .locator(name.endsWith("earth") ? ".homeDeck small" : ".caption h2")
        .textContent(),
    );
  };
  await p.goto("http://127.0.0.1:" + (process.argv[2] || 3100), {
    waitUntil: "networkidle",
  });
  await p.screenshot({
    path: ".preview/EchoSphere-desktop.png",
    fullPage: true,
  });
  await click("Explore demo");
  await p.locator(".labels button").first().waitFor({ state: "attached" });
  console.log(
    await p.evaluate(() => {
      let gl = document.querySelector(".cosmic canvas").getContext("webgl2");
      return gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
    }),
  );
  await shot("overview");
  console.log(
    "fps",
    await p.evaluate(
      () =>
        new Promise((res) => {
          const start = performance.now();
          let n = 0;
          function frame() {
            n++;
            const dt = performance.now() - start;
            if (dt > 3000) res((n * 1000) / dt);
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
    ),
  );
  await p.keyboard.press("h");
  await shot("earth");
  await click("Back");
  await p.waitForTimeout(1950);
  await p.locator(".routes button").first().click();
  await shot("galaxy");
  await p.locator(".routes button").first().click();
  await shot("system");
  await p.locator(".routes button").first().click();
  await shot("planet");
  await click("Add to playlist");
  await p.locator(".export").waitFor();
  await click("Search");
  await p.locator(".finder input").fill("Saturn");
  await p.locator(".songs button").first().click();
  await p
    .locator(".caption h2")
    .getByText("Saturn")
    .waitFor({ timeout: 1500 })
    .catch(async () =>
      console.log(await p.locator(".caption h2").textContent()),
    );
  await p.selectOption("[aria-label=Graphics]", "High");
  await p.waitForTimeout(2200);
  await p.selectOption("[aria-label=Graphics]", "Low");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Universe Overview");
  await p.waitForTimeout(1900);
  await click("Replay Big Bang");
  await shot("mobile-universe");
  await click("Home");
  await shot("mobile-earth");
  await p.evaluate(() =>
    document
      .querySelector(".cosmic canvas")
      .getContext("webgl2")
      .getExtension("WEBGL_lose_context")
      .loseContext(),
  );
  await p.locator(".flatnote").waitFor();
  console.log("fallback OK");
  await click("Music profiles");
  await p.waitForTimeout(600);
  await p.screenshot({
    path: ".preview/EchoSphere-mobile.png",
    fullPage: true,
  });
} finally {
  await b.close();
}
