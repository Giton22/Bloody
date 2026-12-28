// Makes dist/Bloody-Setup.exe, which installs Bloody with one double click, from dist/Bloody (see tools/pack.ps1).
//   node tools/setup.mjs ISCC      the path of ISCC.exe from Inno Setup 6.7 or newer (https://jrsoftware.org/isinfo.php)
// Its window is the start page in small: the red comes down as far as the installer is, and the bot at the end wakes up when it is done.
// The pictures for that are drawn here with the Edge that Windows has.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url)), out = join(root, "dist", "setup"), FRAMES = 40, WIDE = 460, HIGH = 320;
const EDGE = [process.env.BLOODY_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((path) => path && existsSync(path));
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// The same drips as in web/kit.js, each with a time of its own.
const LONG = [44, 92, 60, 34, 118, 74, 40, 138, 58, 96, 176, 66, 36, 82, 48], AT = 10, SHARE = 0.58, BOT = 70;
const DROP = "M32 0C34.5 0 36.5 2 37.5 5C40.5 15 55 24 55 40A23 23 0 0 1 9 40C9 24 23.5 15 26.5 5C27.5 2 29.5 0 32 0Z";
function picture(done) {
  const p = WIDE / (LONG.length - 1 + SHARE), d = p * SHARE, g = p - d, r = d / 2, q = g / 2, n = (v) => +v.toFixed(2);
  const ends = LONG.map((long, i) => { const late = i === AT ? 0 : (((i * 37) % 23) / 23) * 0.35, part = Math.min(1, Math.max(0, (done - late) / (1 - late))); return -30 + (long + 30) * (1 - (1 - part) ** 2.2); });
  const top = (i) => { const short = Math.min(ends[i - 1], ends[i]); return Math.min(10, short - r - q) + Math.max(0, short * 0.3 - 14); };
  let line = "M0 -90";
  LONG.forEach((_, i) => { const e = i * p + d; line += `V${n(ends[i] - r)}A${n(r)} ${n(r)} 0 0 0 ${n(e)} ${n(ends[i] - r)}`; if (i < LONG.length - 1) line += `V${n(top(i + 1) + q)}A${n(q)} ${n(q)} 0 0 1 ${n(e + g)} ${n(top(i + 1) + q)}`; });
  const x = AT * p + r - BOT / 2, y = ends[AT] - BOT * 0.24 - 6, eye = (at) => (done < 1 ? `<rect x="${at - 6}" y="35" width="12" height="3.6" rx="1.8"/>` : `<ellipse cx="${at}" cy="35" rx="4.4" ry="6.2"/>`);
  return `<svg width="${WIDE}" height="${HIGH}" viewBox="0 0 ${WIDE} ${HIGH}"><rect width="100%" height="100%" fill="#0a0a0b"/><path fill="#ff2e2e" d="${line}V-90Z"/><g transform="translate(${n(x)} ${n(y)}) scale(${BOT / 64})"><path fill="#ff2e2e" d="${DROP}"/><g fill="#0a0a0b">${eye(22)}${eye(42)}</g></g><text x="28" y="276" class="name">Bloody</text><text x="30" y="299" class="what">${done < 1 ? "Installing" : "Here we go"}</text></svg>`;
}

const [iscc] = process.argv.slice(2);
if (!iscc || !existsSync(iscc)) { console.error("Say where ISCC.exe is"); process.exit(1); }
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const font = (name) => `data:font/ttf;base64,${readFileSync(join(root, "web", "assets", `${name}.ttf`)).toString("base64")}`;
writeFileSync(join(out, "all.html"), `<!doctype html><style>@font-face{font-family:T;src:url(${font("Title-SemiBold")})}@font-face{font-family:S;src:url(${font("Sans-Regular")})}body{margin:0}svg{display:block}.name{font:46px T;letter-spacing:-1.6px;fill:#f4f4f5}.what{font:14px S;fill:#a9a9b0}</style><body>${picture(1)}`);
const edge = spawn(EDGE, ["--headless=new", "--disable-gpu", "--disable-features=msImplicitSignin", "--disable-sync", "--no-first-run", "--disable-extensions", "--remote-debugging-port=0", `--user-data-dir=${join(out, "edge")}`, pathToFileURL(join(out, "all.html")).href], { stdio: "ignore" });
const note = join(out, "edge", "DevToolsActivePort");
for (let i = 0; i < 100 && !existsSync(note); i++) await sleep(100);
await sleep(800);
const tab = (await (await fetch(`http://127.0.0.1:${readFileSync(note, "utf8").split("\n")[0]}/json`)).json()).find((one) => one.type === "page"), socket = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((done) => { socket.onopen = done; });
let count = 0; const waits = new Map();
socket.onmessage = ({ data }) => { const { id, result, error } = JSON.parse(data); if (error) throw new Error(error.message); waits.get(id)?.(result); };
const call = (method, params) => new Promise((done) => { waits.set(++count, done); socket.send(JSON.stringify({ id: count, method, params })); });
await call("Runtime.evaluate", { expression: "document.fonts.ready.then(() => 1)", awaitPromise: true });
for (const [name, scale] of [["a", 1], ["b", 2]]) {
  await call("Emulation.setDeviceMetricsOverride", { width: WIDE, height: HIGH, deviceScaleFactor: scale, mobile: false });
  for (let i = 0; i <= FRAMES; i++) {
    await call("Runtime.evaluate", { expression: `document.body.innerHTML = ${JSON.stringify(picture(i / FRAMES))}` });
    const { data } = await call("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(out, `${name}${i}.png`), Buffer.from(data, "base64"));
  }
}
socket.close(); edge.kill(); await sleep(500);
try { rmSync(join(out, "edge"), { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch { /* it is only in dist */ }
const made = spawnSync(iscc, ["/Q", join(root, "tools", "setup.iss")], { stdio: "inherit" });
console.log(made.status === 0 ? "dist/Bloody-Setup.exe is ready" : "It did not work");
process.exitCode = made.status;
