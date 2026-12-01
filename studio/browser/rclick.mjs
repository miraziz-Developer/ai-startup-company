import { chromium } from "playwright-core";
const [tab, sel] = process.argv.slice(2);
const b = await chromium.connectOverCDP("http://127.0.0.1:9447");
for (const c of b.contexts()) for (const p of c.pages()) if (p.url().includes(tab)) {
  await p.locator(sel).first().click({ button: "right" });
  console.log("rclicked"); process.exit(0);
}
process.exit(1);
