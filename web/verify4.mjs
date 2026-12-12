import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://127.0.0.1:8477", { waitUntil: "networkidle" });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem("verba.lang", "french"); });
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(400);
await page.click("#ed");
await page.evaluate(() => {
  document.execCommand("insertText", false, "Il été une fois, dans une forêt. Je vais au cine.");
});
await page.click("#chk");
await page.waitForFunction(() => {
  const st = document.getElementById("st")?.textContent ?? "";
  return st.length > 0 && !st.includes("Vérification");
}, { timeout: 120000 });
await page.waitForTimeout(500);
const result = await page.evaluate(() => ({
  status: document.getElementById("st")?.textContent,
  sources: Array.from(document.querySelectorAll("#il .li small")).map((s) => s.textContent),
}));
console.log(JSON.stringify(result));
await browser.close();
