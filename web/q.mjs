import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath:
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://127.0.0.1:8477", { waitUntil: "networkidle" });
await page.click('.tab[data-v="d"]');
await page.waitForTimeout(400);

const info = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll("#d .f").forEach((f) => {
    const label = f.querySelector("label")?.textContent ?? "";
    const select = f.querySelector("select");
    const dd = f.querySelector(".dd");
    out.push({
      label,
      selectValue: select ? select.value : null,
      selectIndex: select ? select.selectedIndex : null,
      selectOptions: select
        ? Array.from(select.options).map((o) => o.text)
        : null,
      ddText: dd ? dd.querySelector("span")?.textContent : null,
      ddWidth: dd ? dd.getBoundingClientRect().width : null,
    });
  });
  return out;
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
