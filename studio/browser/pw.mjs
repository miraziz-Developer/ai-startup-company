#!/usr/bin/env node
// Drives the agents' Chrome (start it with start-chrome.sh). One command per call:
//   tabs | open <url> | snapshot | text | click <sel> | fill <sel> <text>
//   type <text> | press <key> | upload <sel> <file...> | screenshot <path> | wait <ms> | close
// Every command except `tabs` takes --tab <part of the tab URL>, e.g. --tab web.telegram.org.
// `open <url>` without --tab opens a new tab; with --tab it navigates that tab.
// <sel> is a Playwright selector, e.g. 'role=button[name="Send"]', 'text=Next', or CSS.
import { chromium } from "playwright-core";

const ENDPOINT = "http://127.0.0.1:9447";
const args = process.argv.slice(2);
const tabFlag = args.indexOf("--tab");
const tabMatch = tabFlag >= 0 ? args.splice(tabFlag, 2)[1] : null;
const [cmd, ...rest] = args;

function need(n, usage) {
  if (rest.length < n) throw new Error(`usage: pw.mjs ${usage}`);
}

let browser;
try {
  browser = await chromium.connectOverCDP(ENDPOINT, { timeout: 10_000 });
} catch {
  console.error("Agents' Chrome is not running. Start it: sh studio/browser/start-chrome.sh");
  process.exit(2);
}

try {
  const context = browser.contexts()[0];
  const pages = context.pages();
  // Tab order and focus are not stable across connections, so tabs are picked by URL text.
  let page = tabMatch ? pages.findLast((p) => p.url().includes(tabMatch)) : null;
  if (!page && cmd !== "tabs" && !(cmd === "open" && !tabMatch)) {
    throw new Error(tabMatch ? `no tab URL contains "${tabMatch}"; run \`tabs\`` : "pass --tab <part of the tab URL>, e.g. --tab telegram");
  }
  page?.setDefaultTimeout(15_000);

  switch (cmd) {
    case "tabs":
      for (const [i, p] of pages.entries()) console.log(i, p.url(), "|", await p.title());
      break;
    case "open":
      need(1, "open <url> [--tab <match>]");
      page ??= await context.newPage();
      await page.goto(rest[0], { waitUntil: "domcontentloaded" });
      await page.bringToFront();
      console.log("opened", page.url());
      break;
    case "snapshot":
      console.log(await page.locator("body").ariaSnapshot());
      break;
    case "text":
      console.log((await page.locator("body").innerText()).slice(0, 20_000));
      break;
    case "click":
      need(1, "click <selector>");
      await page.locator(rest[0]).first().click();
      console.log("clicked");
      break;
    case "fill":
      need(2, "fill <selector> <text>");
      await page.locator(rest[0]).first().fill(rest.slice(1).join(" "));
      console.log("filled");
      break;
    case "type":
      need(1, "type <text>");
      await page.keyboard.type(rest.join(" "), { delay: 30 });
      console.log("typed");
      break;
    case "press":
      need(1, "press <key>");
      await page.keyboard.press(rest[0]);
      console.log("pressed", rest[0]);
      break;
    case "upload":
      need(2, "upload <selector> <file...>");
      await page.locator(rest[0]).first().setInputFiles(rest.slice(1));
      console.log("uploaded", rest.length - 1, "file(s)");
      break;
    case "screenshot":
      need(1, "screenshot <path>");
      await page.screenshot({ path: rest[0] });
      console.log("saved", rest[0]);
      break;
    case "close":
      await page.close();
      console.log("closed");
      break;
    case "wait":
      await page.waitForTimeout(Number(rest[0] ?? 1000));
      console.log("waited");
      break;
    default:
      throw new Error("commands: tabs, open, snapshot, text, click, fill, type, press, upload, screenshot, wait, close");
  }
} catch (err) {
  console.error("error:", err.message.split("\n")[0]);
  process.exitCode = 1;
} finally {
  // Disconnects only; the agents' Chrome window stays open.
  await browser.close();
}
