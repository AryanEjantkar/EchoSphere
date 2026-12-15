import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const n of [100, 2000, 20000]) {
    const p = await b.newPage({ viewport: { width: 1360, height: 820 } });
    await p.goto("http://127.0.0.1:3100");
    await p.evaluate((n) => {
      localStorage.echo = JSON.stringify(
        Array.from({ length: n }, (_, i) => ({
          artist: "Synthetic " + (i % 80),
          title: "Test " + i,
          genre: "Tag " + (i % 5),
          album: "",
          isrc: "",
          source: "JSON listening-history import",
          time: Date.UTC(2025, i % 12, 1 + (i % 27)),
        })),
      );
    }, n);
    await p.reload();
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await click("Create universe");
    await p.locator(".cosmic canvas").waitFor();
    await p.waitForTimeout(4200);
    const sample = (ms) =>
      p.evaluate(
        (ms) =>
          new Promise((done) => {
            let start = performance.now(),
              k = 0;
            function frame() {
              k++;
              let duration = performance.now() - start;
              if (duration < ms) requestAnimationFrame(frame);
              else
                done({
                  fps: +((1000 * k) / duration).toFixed(1),
                  heapMiB: Math.round(
                    performance.memory.usedJSHeapSize / 1048576,
                  ),
                });
            }
            requestAnimationFrame(frame);
          }),
        ms,
      );
    console.log(n, "overview", await sample(6500));
    let start = Date.now();
    await p.selectOption('[aria-label="Listening timeline"]', "2025-06");
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    );
    console.log(n, "legacy change", Date.now() - start, await sample(2600));
    if (process.argv.includes("new")) {
      await click("Space station");
      await click("Music Time Machine");
      await p.locator(".h5 canvas").waitFor();
      await p.waitForTimeout(1700);
      start = Date.now();
      await click("Previous period");
      await p.waitForFunction(() =>
        document.querySelector(".h5").dataset.period.includes("05-31"),
      );
      console.log(
        n,
        "historical change",
        Date.now() - start,
        await sample(6500),
      );
      if (n === 20000) {
        let worker = false;
        p.on("worker", () => (worker = true));
        await click("Present");
        await click("Evolution");
        await p.getByText(/Monthly leaders/).waitFor();
        if (!worker) throw Error("Worker did not launch");
        console.log("Worker passed");
        await click("Timeline");
        await click("Previous period");
      }
      await click("Archive");
      await click("Save snapshot");
      console.log(
        n,
        "stored bytes",
        await p.evaluate(() => new Blob([localStorage["echo.local.v5"]]).size),
      );
    }
    await p.close();
  }
} finally {
  await b.close();
}
