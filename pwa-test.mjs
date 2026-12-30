import assert from "node:assert/strict";
import { once } from "node:events";
import { resolve } from "node:path";
import express from "express";
import { chromium } from "playwright";

const app = express();
app.use("/api", (_req, res) =>
  res.set("Cache-Control", "no-store").sendStatus(401),
);
app.use(express.static("dist"));
app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const baseURL = "http://127.0.0.1:" + server.address().port;
let context;
try {
  for (const [lang, width, ios] of [
    ["en", 1280, false],
    ["zh-Hant", 320, true],
    ["zh-Hans", 390, true],
  ]) {
    context = await chromium.launchPersistentContext("", {
      channel: "chrome",
      baseURL,
      viewport: { width, height: 700 },
      ...(ios
        ? {
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
          }
        : {}),
    });
    const page = await context.newPage();
    // Chrome emits this event even with an iPhone user agent. Simulate Safari without it.
    if (ios)
      await page.addInitScript(() =>
        window.addEventListener("beforeinstallprompt", (e) => {
          e.stopImmediatePropagation();
          e.preventDefault();
        }),
      );
    page.setDefaultTimeout(10000);
    await page.addInitScript(
      (l) => localStorage.setItem("carefolio.language", l),
      lang,
    );
    await page.goto("/");
    await page.locator(".sign-in-window").waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const meta = await page.evaluate(async () => {
      const response = await fetch(
        document.querySelector("link[rel=manifest]").href,
      );
      const manifest = await response.json();
      for (const icon of [
        ...manifest.icons,
        { src: "/carefolio-180.png", sizes: "180x180" },
      ]) {
        const img = new Image();
        img.src = icon.src;
        await img.decode();
        if (img.naturalWidth + "x" + img.naturalHeight !== icon.sizes)
          throw Error("Wrong icon size");
      }
      return [
        manifest.start_url,
        manifest.display,
        manifest.scope,
        response.headers.get("content-type"),
      ];
    });
    assert.deepEqual(meta.slice(0, 3), ["/", "standalone", "/"]);
    assert.match(meta[3], /manifest\+json/);
    if (ios) {
      const item = page
        .locator(".sign-in-window details")
        .filter({ hasText: "Safari" });
      await item.locator("summary").click();
      assert(await item.locator("p").isVisible());
    } else {
      const cdp = await context.newCDPSession(page);
      const { installabilityErrors } = await cdp.send(
        "Page.getInstallabilityErrors",
      );
      assert.deepEqual(installabilityErrors, []);
      await page.evaluate(() => {
        const e = new Event("beforeinstallprompt", { cancelable: true });
        e.prompt = async () => (document.body.dataset.prompted = "yes");
        window.dispatchEvent(e);
      });
      await page.getByRole("button", { name: "Install Carefolio" }).click();
      assert.equal(
        await page.locator("body").getAttribute("data-prompted"),
        "yes",
      );
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await context.setOffline(true);
    await page.goto("/checkups/example/edit");
    await page.locator("#carefolio-offline").waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), lang);
    assert.equal(
      await page.evaluate(() =>
        fetch("/api/home").then(
          () => true,
          () => false,
        ),
      ),
      false,
    );
    assert.deepEqual(
      await page.evaluate(async () => {
        const keys = await caches.keys();
        return (
          await Promise.all(
            keys.map(async (k) =>
              (await (await caches.open(k)).keys()).map(
                (r) => new URL(r.url).pathname,
              ),
            ),
          )
        ).flat();
      }),
      ["/offline.html"],
    );
    await context.setOffline(false);
    await page.locator("#root").waitFor({ state: "attached" });
    assert.equal(new URL(page.url()).pathname, "/checkups/example/edit");
    console.log(
      lang,
      width,
      "install UI, icons, offline navigation, cache isolation and reconnect passed",
    );
    await context.close();
  }
} finally {
  await context?.close();
  server.close();
}
