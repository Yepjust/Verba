import { chromium } from "playwright-core";

const browser = await chromium.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

async function frenchCheck(appLang) {
  await page.goto("http://127.0.0.1:8477", { waitUntil: "networkidle" });
  await page.evaluate((lang) => { localStorage.clear(); localStorage.setItem("verba.lang", lang); }, appLang);
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.click("#ed");
  await page.evaluate(() => {
    document.execCommand("insertText", false, "Il été une fois, dans une forêt. Je vais au cine sur le week-end.");
  });
  await page.waitForTimeout(400);
  await page.click("#chk");
  // Wait until the check completes (status stops being busy).
  await page.waitForFunction(() => {
    const st = document.getElementById("st")?.textContent ?? "";
    return st && !st.includes("Vérification") && !st.includes("Checking");
  }, { timeout: 120000 });
  await page.waitForTimeout(500);
  return await page.evaluate(() => ({
    status: document.getElementById("st")?.textContent,
    issues: Array.from(document.querySelectorAll("#il .li")).map((li) => ({
      text: li.querySelector("small")?.textContent,
      body: li.querySelector("b")?.textContent + " -> " + li.innerText.split("\n")[1],
    })),
  }));
}

const asFrench = await frenchCheck("french");
const asEnglish = await frenchCheck("english");

console.log(JSON.stringify({
  "appFrench": asFrench,
  "appEnglish_uiWithFrenchText": asEnglish,
  errors: errors.length ? errors : "none",
}, null, 2));
await browser.close();
