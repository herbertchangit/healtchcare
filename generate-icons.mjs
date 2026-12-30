import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
const svg = readFileSync("public/carefolio.svg", "utf8");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const name of [180, 192, 512, "maskable"]) {
    const size = Number(name) || 512;
    const icon =
      name === "maskable"
        ? svg
            .replace('rx="112"', 'rx="0"')
            .replace("<g ", '<g transform="translate(46.08 46.08) scale(.82)" ')
        : name === 180
          ? svg.replace('rx="112"', 'rx="0"')
          : svg;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      "<style>body{margin:0}svg{width:100%;height:auto;display:block}</style>" +
        icon,
    );
    writeFileSync(
      "public/carefolio-" + name + ".png",
      await page.screenshot({ omitBackground: true }),
    );
  }
} finally {
  await browser.close();
}
