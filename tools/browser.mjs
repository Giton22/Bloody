// Drives the web client in a hidden Microsoft Edge, for looking at it and for trying it out.
//
//   node tools/browser.mjs open NAME ADDRESS [WIDTHxHEIGHT]   starts a browser with an empty profile. Under 720 wide it is a phone.
//   node tools/browser.mjs do NAME ACTION...                  runs actions, one after another
//   node tools/browser.mjs close NAME
//
// Actions: "look" prints what is on the page, with a name for everything that can be clicked, "shot FILE.png",
// "click NAME" (the text or label of a button or field, a part of it is enough, or a CSS selector after "css:"),
// "right NAME", "hover NAME", "type TEXT", "key Ctrl+K" (or Enter, Escape, ArrowDown ...), "scroll NAME PIXELS",
// "swipe NAME RIGHT DOWN" (a finger that moves this far and lets go, or stays with "hold" behind it until "lift"),
// "size 390x844", "size 1280x820@3" (three times as sharp), "go #/settings", "file PATH" (drops a file on the page), "dark", "light", "eval JAVASCRIPT", "errors", "wait MS".
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const [verb, name, ...rest] = process.argv.slice(2);
if (!verb || !name) { console.log(readFileSync(new URL(import.meta.url), "utf8").split("\nimport")[0].replace(/^\/\/ ?/gm, "")); process.exit(1); }
const place = join(tmpdir(), "bloody-browser", name), note = join(place, "session.json");
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const EDGE = [process.env.BLOODY_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((path) => path && existsSync(path));

async function connect(session) {
  const socket = new WebSocket(session.socket);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error("The browser is not running. Open it first.")); });
  let count = 0;
  const waits = new Map(), errors = [];
  socket.onmessage = ({ data }) => {
    const { id, result, error, method, params } = JSON.parse(data);
    if (id) { const { done, fail } = waits.get(id); waits.delete(id); error ? fail(new Error(error.message)) : done(result); }
    if (method === "Runtime.exceptionThrown") errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === "Log.entryAdded" && params.entry.level === "error") errors.push(`${params.entry.text} ${params.entry.url ?? ""}`);
  };
  const call = (method, params = {}) => new Promise((done, fail) => { waits.set(++count, { done, fail }); socket.send(JSON.stringify({ id: count, method, params })); });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, replMode: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return { call, evaluate, errors, close: () => socket.close() };
}

async function resize(page, session, size) {
  const [flat, sharp = "1"] = size.split("@"), [width, height] = flat.split("x").map(Number), mobile = width < 720;
  Object.assign(session, { width, height, mobile, size });
  await page.call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: Number(sharp), mobile });
  await page.call("Emulation.setTouchEmulationEnabled", { enabled: mobile });
}

/** Runs in the page: finds what a person would mean by a name. */
const FIND = `(want) => {
  const seen = (node) => { const box = node.getBoundingClientRect(), style = getComputedStyle(node); return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && box.bottom > 0 && box.top < innerHeight; };
  let list;
  if (want.startsWith("css:")) list = [...document.querySelectorAll(want.slice(4))];
  else {
    const low = want.toLowerCase(), all = [...document.querySelectorAll("button, a, input, textarea, [role=switch]")].filter(seen);
    const names = (node) => [node.getAttribute("aria-label"), node.placeholder, node.innerText, node.title].filter(Boolean).map((text) => text.replace(/\\s+/g, " ").trim().toLowerCase());
    list = [all.filter((node) => names(node).includes(low)), all.filter((node) => names(node).some((text) => text.startsWith(low))), all.filter((node) => names(node).some((text) => text.includes(low)))].find((some) => some.length) ?? [];
    // What lies on top comes last in the page.
    list = list.filter((node) => { const box = node.getBoundingClientRect(), top = document.elementFromPoint(Math.min(Math.max(box.left + box.width / 2, 0), innerWidth - 1), Math.min(Math.max(box.top + box.height / 2, 0), innerHeight - 1)); return node.contains(top) || top?.contains(node); });
  }
  const node = list[0];
  if (!node) return undefined;
  node.scrollIntoView({ block: "nearest", behavior: "instant" });
  const box = node.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + Math.min(box.height / 2, 200) };
}`;

const LOOK = `(() => {
  const lines = [], shown = (node) => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth && getComputedStyle(node).visibility !== "hidden"; };
  const walk = (node) => {
    if (node.nodeType === 3) { const text = node.data.replace(/\\s+/g, " ").trim(); if (text) lines.push(text); return; }
    if (node.nodeType !== 1 || !shown(node) && getComputedStyle(node).display !== "contents") return;
    const kind = node.tagName.toLowerCase();
    if (kind === "svg" || kind === "style") return;
    if (kind === "input" || kind === "textarea") { lines.push("(" + (node.getAttribute("aria-label") || node.placeholder) + ") = " + (node.type === "password" ? "*".repeat(node.value.length) : JSON.stringify(node.value)) + (document.activeElement === node ? "  <- focus" : "")); return; }
    if (kind === "button" || kind === "a") { const label = node.innerText.replace(/\\s+/g, " ").trim(); lines.push("[" + (label || node.getAttribute("aria-label")) + "]" + (node.disabled ? " (off)" : "") + (node.getAttribute("aria-checked") === "true" || node.getAttribute("aria-current") ? " (chosen)" : "") + (document.activeElement === node ? "  <- focus" : "")); return; }
    if (kind === "p" || kind === "pre" || /^h\\d$/.test(kind) && !node.querySelector("button")) { lines.push((/^h/.test(kind) ? "# " : "") + node.innerText.trim()); return; }
    for (const kid of node.childNodes) walk(kid);
  };
  walk(document.body);
  return location.hash + "  " + document.title + "\\n" + lines.join("\\n");
})()`;

const KEYS = { Enter: [13, "\r"], Escape: [27], Tab: [9], Backspace: [8], Delete: [46], ArrowUp: [38], ArrowDown: [40], ArrowLeft: [37], ArrowRight: [39], Home: [36], End: [35], " ": [32, " "] };
async function press(page, text) {
  const parts = text.split("+"), key = parts.pop() || "+", held = parts.map((part) => part.toLowerCase());
  const modifiers = (held.includes("alt") ? 1 : 0) + (held.includes("ctrl") ? 2 : 0) + (held.includes("shift") ? 8 : 0), [code, own] = KEYS[key] ?? [key.toUpperCase().charCodeAt(0), key];
  const plain = modifiers === 0 || modifiers === 8 ? own : undefined;
  await page.call("Input.dispatchKeyEvent", { type: "keyDown", key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: code, modifiers, text: plain, ...(held.includes("ctrl") && key.toLowerCase() === "a" ? { commands: ["selectAll"] } : {}) });
  await page.call("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode: code, modifiers });
}

async function run(page, session, action) {
  const [, what, more] = /^(\S+)\s?([\s\S]*)$/.exec(action);
  const mouse = (type, at, button = "none", clickCount = 0) => page.call("Input.dispatchMouseEvent", { type, x: at.x, y: at.y, button, clickCount });
  const find = async (want) => { for (let i = 0; i < 20; i++) { const at = await page.evaluate(`(${FIND})(${JSON.stringify(want)})`); if (at) return at; await sleep(100); } throw new Error(`There is no "${want}" on the page.`); };
  if (what === "look") console.log(await page.evaluate(LOOK));
  else if (what === "shot") { const { data } = await page.call("Page.captureScreenshot", { format: "png" }); writeFileSync(more, Buffer.from(data, "base64")); }
  else if (what === "click") { const at = await find(more); if (session.mobile) { await page.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); await page.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); } else { await mouse("mouseMoved", at); await mouse("mousePressed", at, "left", 1); await mouse("mouseReleased", at, "left", 1); } }
  else if (what === "right") { const at = await find(more); await mouse("mouseMoved", at); await mouse("mousePressed", at, "right", 1); await mouse("mouseReleased", at, "right", 1); }
  else if (what === "hover") await mouse("mouseMoved", await find(more));
  else if (what === "type") await page.call("Input.insertText", { text: more.replaceAll("\\n", "\n") });
  else if (what === "key") await press(page, more.replace(/(^|\+)(Up|Down|Left|Right)$/, "$1Arrow$2"));
  else if (what === "scroll") { const [, want, by] = /^(.*)\s(-?\d+)$/.exec(more), at = await find(want); await page.call("Input.dispatchMouseEvent", { type: "mouseWheel", x: at.x, y: at.y, deltaX: 0, deltaY: Number(by) }); }
  else if (what === "swipe") {
    const [, want, right, down, hold] = /^(.*)\s(-?\d+)\s(-?\d+)(\shold)?$/.exec(more), at = await find(want), touch = (type, touchPoints) => page.call("Input.dispatchTouchEvent", { type, touchPoints });
    await touch("touchStart", [at]);
    for (let i = 1; i <= 12; i++) { await touch("touchMove", [{ x: at.x + (Number(right) * i) / 12, y: at.y + (Number(down) * i) / 12 }]); await sleep(16); }
    if (!hold) await touch("touchEnd", []);
  }
  else if (what === "lift") await page.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  else if (what === "size") await resize(page, session, more);
  else if (what === "go") await page.evaluate(`(location.hash = ${JSON.stringify(more)}, 0)`);
  else if (what === "dark" || what === "light") await page.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: what }] });
  else if (what === "file") { const data = readFileSync(more).toString("base64"), type = /\.png$/i.test(more) ? "image/png" : "text/plain"; await page.evaluate(`(async () => { const bytes = new Blob([Uint8Array.from(atob("${data}"), (c) => c.charCodeAt(0))], { type: "${type}" }); const list = new DataTransfer(); list.items.add(new File([bytes], ${JSON.stringify(basename(more))}, { type: "${type}" })); document.dispatchEvent(new DragEvent("drop", { dataTransfer: list, bubbles: true, cancelable: true })); })()`); }
  else if (what === "eval") console.log(await page.evaluate(more));
  else if (what === "errors") console.log(page.errors.length ? page.errors.join("\n") : "No errors");
  else if (what === "wait") await sleep(Number(more));
  else throw new Error(`Unknown action: ${what}`);
  if (!["look", "shot", "eval", "errors", "wait"].includes(what)) await sleep(280);
}

const stop = (session) => { try { process.kill(session.pid); } catch { /* it is gone already */ } };
if (verb === "open") {
  if (existsSync(note)) stop(JSON.parse(readFileSync(note, "utf8")));
  await sleep(300);
  rmSync(place, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  mkdirSync(place, { recursive: true });
  const [address, size = "1280x820"] = rest;
  const child = spawn(EDGE, ["--headless=new", "--disable-features=msImplicitSignin", "--disable-sync", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${join(place, "profile")}`, "--no-first-run", "--disable-extensions", "--hide-scrollbars", `--window-size=${size.split("@")[0].replace("x", ",")}`, "about:blank"], { detached: true, stdio: "ignore" });
  child.unref();
  const file = join(place, "profile", "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(file); i++) await sleep(100);
  await sleep(100);
  const [port] = readFileSync(file, "utf8").split("\n"), tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((one) => one.type === "page");
  const session = { pid: child.pid, socket: tab.webSocketDebuggerUrl }, page = await connect(session);
  await resize(page, session, size);
  await page.call("Page.enable");
  await page.call("Page.navigate", { url: address });
  await sleep(900);
  writeFileSync(note, JSON.stringify(session));
  page.close();
} else if (verb === "do") {
  const session = JSON.parse(readFileSync(note, "utf8")), page = await connect(session);
  // The browser forgets these when a connection ends.
  await resize(page, session, session.size);
  await page.call("Runtime.enable");
  await page.call("Log.enable");
  try { for (const action of rest) await run(page, session, action); } catch (problem) { console.error(problem.message); process.exitCode = 1; }
  writeFileSync(note, JSON.stringify(session));
  page.close();
} else if (verb === "close") { stop(JSON.parse(readFileSync(note, "utf8"))); }
