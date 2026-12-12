import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto("http://127.0.0.1:8477", { waitUntil: "networkidle" });
// Do NOT click Check; just wait for the auto-check on load.
await page.waitForTimeout(2500);

const count = await page.evaluate(() => document.querySelectorAll("#il .li").length);
const list = await page.evaluate(() =>
  Array.from(document.querySelectorAll("#il .li")).map((n) => n.textContent.replace(/\s+/g, " "))
);

// Then type something new and wait for the debounced auto-check.
await page.click("#ed");
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.keyboard.type("I goed home", { delay: 40 });
await page.waitForTimeout(2500);
const count2 = await page.evaluate(() => document.querySelectorAll("#il .li").length);
const list2 = await page.evaluate(() =>
  Array.from(document.querySelectorAll("#il .li")).map((n) => n.textContent.replace(/\s+/g, " "))
);

console.log("on-load issue count:", count);
console.log("on-load list:", JSON.stringify(list));
console.log("after typing issue count:", count2);
console.log("after typing list:", JSON.stringify(list2));
console.log("errors:", errors.length ? errors : "none");
await browser.close();
