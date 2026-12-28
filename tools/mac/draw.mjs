// Draws the icon of Bloody for a Mac and the picture behind the two icons of its disk image, with the Edge that Windows has.
//   node tools/mac/draw.mjs      writes icon.png, back.png and back@2x.png next to this file
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url)), DROP = "M32 0C34.5 0 36.5 2 37.5 5C40.5 15 55 24 55 40A23 23 0 0 1 9 40C9 24 23.5 15 26.5 5C27.5 2 29.5 0 32 0Z";
const EDGE = [process.env.BLOODY_BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((path) => path && existsSync(path));
const work = mkdtempSync(join(tmpdir(), "bloody-draw-"));
function shoot(name, svg, wide, high, scale) {
  const page = join(work, "page.html");
  writeFileSync(page, `<!doctype html><style>body{margin:0}svg{display:block}</style>${svg}`);
  spawnSync(EDGE, ["--headless=new", "--disable-gpu", "--disable-features=msImplicitSignin", "--disable-sync", "--no-first-run", "--hide-scrollbars", `--user-data-dir=${join(work, "edge")}`, `--window-size=${wide},${high}`, `--force-device-scale-factor=${scale}`, "--default-background-color=00000000", `--screenshot=${join(here, name)}`, pathToFileURL(page).href], { stdio: "ignore", timeout: 60000 });
}

const bot = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 64})"><path fill="#ff2e2e" d="${DROP}"/><g fill="#0a0a0b"><ellipse cx="22" cy="35" rx="4.4" ry="6.2"/><ellipse cx="42" cy="35" rx="4.4" ry="6.2"/></g></g>`;
// The tile of a Mac icon is 824 of 1024 wide, and its shadow belongs to the picture.
shoot("icon.png", `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".3"/></filter></defs><rect x="100" y="100" width="824" height="824" rx="186" fill="#0a0a0b" filter="url(#s)"/>${bot(232, 218, 560)}</svg>`, 1024, 1024, 1);

// The names under the icons are black or white, whatever the Mac likes, and both can be read on red. Drips of 640 by 400.
const LONG = [26, 62, 38, 18, 84, 46, 22, 0, 30, 70, 34, 92, 50, 20, 58], WIDE = 640, FLOOR = 266;
const p = WIDE / (LONG.length - 1 + 0.58), d = p * 0.58, r = d / 2, q = (p - d) / 2, MID = 7;
let line = "M0 0";
LONG.forEach((long, i) => { const e = i * p + d, end = FLOOR + (i === MID ? 62 : long) + r; line += `V${end}A${r} ${r} 0 0 0 ${e} ${end}`; if (i < LONG.length - 1) line += `V${FLOOR + q - 8}A${q} ${q} 0 0 1 ${e + 2 * q} ${FLOOR + q - 8}`; });
const back = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#0a0a0b"/><path fill="#ff2e2e" d="${line}V0Z"/>${bot(MID * p + r - 33, FLOOR + 50, 66)}<path d="M292 150H346M328 132L346 150L328 168" fill="none" stroke="#0a0a0b" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
shoot("back.png", back, 640, 400, 1);
shoot("back@2x.png", back, 640, 400, 2);
rmSync(work, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
