import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = "C:/Users/Noble/AppData/Local/Temp/opencode/shots";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  executablePath:
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));

let fsClass = "(not run)";
let afterEsc = "(not run)";

try {
  await page.goto("http://127.0.0.1:8477", { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/01-corrector.png` });

  await page.click("#chk");
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/02-checked.png` });
  const issues = await page.evaluate(
    () => document.querySelectorAll("#il .li").length,
  );

  await page.click("#fs");
  await page.waitForTimeout(500);
  fsClass = await page.evaluate(() => document.body.className);
  await page.screenshot({ path: `${out}/03-fullscreen.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  afterEsc = await page.evaluate(() => document.body.className);

  await page.click("#sb");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/04-settings.png` });
  await page.click("#cn");

  await page.click('.tab[data-v="d"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/05-dictation.png` });

  await page.click("#tgb");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/06-target-modal.png` });
  await page.click("#tcn");

  console.log("issues after Check:", issues);
} catch (error) {
  console.log("SCRIPT ERROR:", error.message);
} finally {
  console.log("fsClass:", JSON.stringify(fsClass));
  console.log("afterEsc:", JSON.stringify(afterEsc));
  console.log("errors:", errors.length ? JSON.stringify(errors, null, 2) : "none");
  await browser.close();
}
