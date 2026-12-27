// The parts that every page is made of: a small way to draw, the icons, the bots and the drips.

/** A piece of the page: h("div.card.big", { onclick }, "text", [more]). `null`, `false` and "" draw nothing. */
export function h(name, props, ...kids) {
  if (props === null || typeof props !== "object" || Array.isArray(props) || props.tag) { kids.unshift(props); props = {}; }
  const [tag, ...classes] = name.split(".");
  if (classes.length) props = { ...props, class: classes.join(" ") + (props.class ? ` ${props.class}` : "") };
  return { tag: tag || "div", props, kids: kids.flat(9).filter((kid) => kid !== null && kid !== undefined && kid !== false && kid !== "").map((kid) => (kid.tag ? kid : { text: String(kid) })), key: props.key };
}

const SVG = "http://www.w3.org/2000/svg";
const LIVE = new Set(["value", "checked", "disabled", "hidden", "scrollTop"]);

function set(node, name, next, old) {
  if (name === "key" || name === "ref") return;
  if (name.startsWith("on")) node[name] = next ?? null;
  else if (LIVE.has(name)) { if (node[name] !== next) node[name] = next ?? (name === "value" ? "" : false); }
  else if (next === old) return;
  else if (name === "html") node.innerHTML = next ?? "";
  else if (next === undefined || next === null || next === false) node.removeAttribute(name);
  else node.setAttribute(name, next === true ? "" : next);
}

function make(want) {
  if (!want.tag) return (want.node = document.createTextNode(want.text));
  const node = want.tag === "svg" ? document.createElementNS(SVG, "svg") : document.createElement(want.tag);
  want.node = node;
  for (const kid of want.kids) node.append(make(kid));
  for (const name in want.props) set(node, name, want.props[name]);
  want.props.ref?.(node, true);
  return node;
}

/** Turns what `old` drew inside `parent` into `next`, and keeps every node that still fits. */
function change(parent, old, next) {
  const named = new Map(old.filter((kid) => kid.key !== undefined).map((kid) => [kid.key, kid]));
  const loose = old.filter((kid) => kid.key === undefined);
  const kept = new Set();
  let l = 0;
  const pairs = next.map((want) => {
    const had = want.key !== undefined ? named.get(want.key) : loose[l++];
    if (!had || had.tag !== want.tag || kept.has(had)) return undefined;
    kept.add(had);
    return had;
  });
  // What goes leaves first, so that the nodes that stay need not move. A node that moves loses its focus.
  for (const kid of old) if (!kept.has(kid)) kid.node.remove();
  let at = parent.firstChild;
  next.forEach((want, i) => {
    const had = pairs[i];
    if (!had) make(want);
    else {
      want.node = had.node;
      if (!want.tag) { if (had.text !== want.text) had.node.data = want.text; }
      else {
        if (want.props.html === undefined) change(had.node, had.kids, want.kids);
        for (const name in had.props) if (!(name in want.props)) set(had.node, name, undefined, had.props[name]);
        for (const name in want.props) set(had.node, name, want.props[name], had.props[name]);
        want.props.ref?.(had.node, false);
      }
    }
    if (want.node === at) at = at.nextSibling;
    else parent.insertBefore(want.node, at);
  });
}

let drawn = [];
export function draw(parent, ...next) {
  next = h("div", {}, next).kids;
  change(parent, drawn, next);
  drawn = next;
}

const ICONS = {
  plus: "M12 5v14M5 12h14", search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", side: "M4 5h16v14H4zM9.5 5v14", folder: "M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z",
  file: "M6 3h8l4 4v14H6zM14 3v4h4", term: "M5 7l5 5-5 5M12 17h7", check: "M5 12.5l4.5 4.5L19 7.5", x: "M6 6l12 12M18 6L6 18", up: "M12 19V5M6 11l6-6 6 6", down: "M6 9l6 6 6-6", right: "M9 6l6 6-6 6", left: "M15 6l-6 6 6 6",
  gear: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1",
  note: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3", skill: "M13 3L5 14h6l-1 7 8-11h-6z", shield: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z", copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12", pen: "M4 20l1-4L16 5l3 3L8 19z", globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2", cpu: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4", menu: "M4 8h16M4 16h16",
  clip: "M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8", retry: "M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4", clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2",
  link: "M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1.2-1.2", branch: "M7 4v10M7 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 10a7 7 0 0 1-7 7", flag: "M5 21V4M5 5h13l-3 4.5 3 4.5H5", mail: "M3.5 6h17v12.5h-17zM4 6.8l8 6.4 8-6.4",
  image: "M4 5h16v14H4zM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4 16l5-4 4 3.5 3-2.5 4 3.5", bin: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5", arrow: "M5 12h14M13 6l6 6-6 6", fork: "M7 21V3M7 15h4a6 6 0 0 0 6-6V5M13.5 8l3.5-4 3.5 4", dots: "M6 12h.01M12 12h.01M18 12h.01",
};

export const icon = (name, size = 16, props = {}) => {
  const heavy = name === "dots" ? 2.6 : props.heavy ? 2.3 : 1.84;
  return h("svg", { class: `icon ${props.class ?? ""}`, width: size, height: size, viewBox: "0 0 24 24", "stroke-width": heavy, "aria-hidden": "true", html: `<path d="${ICONS[name]}"/>` });
};

const ring = (n, r, d) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, x = 32 + Math.cos(a) * d, y = 33 + Math.sin(a) * d; return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 -${2 * r} 0Z`; }).join("");

/** The body, how far down the eyes are, and half the distance between them. */
const SHAPES = {
  drop: ["M32 0C34.5 0 36.5 2 37.5 5C40.5 15 55 24 55 40A23 23 0 0 1 9 40C9 24 23.5 15 26.5 5C27.5 2 29.5 0 32 0Z", 35, 10],
  legs: ["M6 18A14 14 0 0 1 20 4H44A14 14 0 0 1 58 18V45A10.5 10.5 0 0 1 37 45V44A5 5 0 0 0 27 44V52A10.5 10.5 0 0 1 6 52Z", 23],
  splat: [`${ring(8, 10, 20)}M12 33a20 20 0 1 1 40 0a20 20 0 1 1 -40 0Z`, 33], puddle: ["M3 52C3 30 14 13 32 13S61 30 61 52A6 6 0 0 1 55 58H9A6 6 0 0 1 3 52Z", 37],
  cell: ["M4 33a28 28 0 1 1 56 0a28 28 0 1 1 -56 0Z", 31], pill: ["M11 25A21 21 0 0 1 53 25V40A21 21 0 0 1 11 40Z", 26, 7.5],
  tile: ["M27 6.5A7 7 0 0 1 37 6.5L58.5 28A7 7 0 0 1 58.5 38L37 59.5A7 7 0 0 1 27 59.5L5.5 38A7 7 0 0 1 5.5 28Z", 33],
  twin: ["M4 19A14 14 0 0 1 32 19A14 14 0 0 1 60 19V38A22 22 0 0 1 38 60H26A22 22 0 0 1 4 38Z", 37],
};
export const SHAPE_NAMES = Object.keys(SHAPES);

const EYES = {
  idle: (x, y) => `<ellipse cx="${x}" cy="${y}" rx="4.4" ry="6.2"/>`, live: (x, y) => `<ellipse cx="${x + 3}" cy="${y + 2}" rx="4.4" ry="4.4"/>`, asks: (x, y) => `<ellipse cx="${x}" cy="${y - 1}" rx="5" ry="7.8"/>`,
  sleep: (x, y) => `<rect x="${x - 6}" y="${y}" width="12" height="3.6" rx="1.8"/>`, done: (x, y) => `<path class="stroke" d="M${x - 5.5} ${y + 2}q5.5 -8 11 0"/>`, stuck: (x, y) => `<path class="stroke" d="M${x - 4} ${y - 4}l8 8m0 -8l-8 8"/>`,
};

/** A bot is one flat shape with two eyes. The shape says who, the colour says busy or not, the eyes say what. */
export const face = (shape, size, mood = "idle", tone = "") => {
  const [d, y, gap = 9] = SHAPES[shape] ?? SHAPES.drop, eye = EYES[mood] ?? EYES.idle;
  return h("svg", { class: `face ${mood} ${tone}`, width: size, height: size, viewBox: "0 0 64 64", "aria-hidden": "true", html: `<path class="body" d="${d}"/><g class="eyes">${eye(32 - gap, y)}${eye(32 + gap, y)}</g>` });
};

const SHARE = 0.58;

/**
 * The red that hangs from the top: one drip a day, the longest for the day with the most work, and the bot at its end.
 * `solid` is how far down the red has no gaps, for the buttons on it. With `bar` only so much at the right is solid.
 */
export function drips(wide, high, days, { shape, mood, size, solid = 0, bar = 0, key }) {
  const p = wide / (days.length - 1 + SHARE), d = p * SHARE, g = p - d, r = d / 2, q = g / 2, n = (v) => +v.toFixed(2);
  const band = (x) => (bar ? solid * Math.min(1, Math.max(0, (x - (wide - bar - 130)) / 130)) : solid);
  const most = Math.max(1, ...days);
  const ends = days.map((v, i) => { const share = Math.max(v / most, (((i * 37) % 23) / 23) * 0.3), end = Math.max(26 + r, share * high); const full = band(i * p + d); return full ? Math.max(end, full + 22 + share * 40) : end; });
  const top = (i) => Math.max(10, band(i * p), Math.min(ends[i - 1], ends[i]) * 0.34 - q);
  let line = "M0 -20";
  days.forEach((_, i) => {
    const e = i * p + d;
    line += `V${n(ends[i] - r)}A${n(r)} ${n(r)} 0 0 0 ${n(e)} ${n(ends[i] - r)}`;
    if (i < days.length - 1) line += `V${n(top(i + 1) + q)}A${n(q)} ${n(q)} 0 0 1 ${n(e + g)} ${n(top(i + 1) + q)}`;
  });
  const at = ends.indexOf(Math.max(...ends)), x = Math.min(Math.max(at * p + r - size / 2, 4), wide - size - 4);
  return h("div.drips", { key, style: `height: ${Math.ceil(ends[at] + size)}px` },
    h("svg.fall", { width: wide, height: Math.ceil(high), viewBox: `0 0 ${wide} ${Math.ceil(high)}`, "aria-hidden": "true", html: `<path d="${line}V-20Z"/>` }),
    h("div.land", { style: `left: ${n(x)}px; top: ${n(ends[at] - size * 0.24 - 6)}px` }, face(shape, size, mood, "bloody")));
}

// For each letter of "Thinks": where its stem ends, when its turn begins, and how far its drip hangs.
const STEMS = [0.5, 0.85, 0.5, 0.17, 0.16, 0.5], TURNS = [0, 0.5, 0.17, 0.68, 0.34, 0.86], HANGS = [15, 8, 12, 18, 9, 13];
const BLEED = 3400, soft = (x) => { const y = Math.min(1, Math.max(0, x)); return y * y * (3 - 2 * y); };

/** The word at one moment: red runs down through each letter, hangs from its foot and falls. The window does the same in desktop/parts.blood. */
function bleed(g, word, base, size, now, red) {
  const top = base - size * 0.72 - 3, deep = base - top + 0.5, d = size * 0.13;
  for (let i = 0; i < word.length; i++) {
    const x = g.measureText(word.slice(0, i)).width, wide = g.measureText(word.slice(0, i + 1)).width - x, u = (now / BLEED + 1 - TURNS[i]) % 1;
    const from = top + deep * soft((u - 0.62) / 0.3), to = top + deep * soft(u / 0.3);
    g.fillStyle = red;
    if (to > from) { g.save(); g.beginPath(); g.rect(x, from, wide, to - from); g.clip(); g.fillText(word, 0, base); g.restore(); }
    const foot = x + wide * STEMS[i], long = HANGS[i] * size / 18;
    if (u > 0.27 && u < 0.82) { g.beginPath(); g.roundRect(foot - d / 2, base - d, d, d + long * Math.min(1, (u - 0.27) / 0.34) ** 1.5 * (1 - soft((u - 0.62) / 0.2)), d / 2); g.fill(); }
    if (u > 0.61 && u < 0.9) { const k = (u - 0.61) / 0.29, r = d * 0.62 * (1 - k ** 3); g.beginPath(); g.arc(foot, base + long + size * k * k - r, r, 0, 7); g.fill(); }
  }
}

/** The word that bleeds for as long as it is there. Without motion it is just the word. */
export const bleeding = (word) => h("span.bleeds", { key: "bleeds" }, h("b", {}, word), h("canvas", { "aria-hidden": "true", ref: (node, fresh) => { if (fresh) requestAnimationFrame(() => run(node, word)); } }));

function run(node, word) {
  const g = node.getContext("2d"), look = getComputedStyle(node), size = parseFloat(look.fontSize), still = matchMedia("(prefers-reduced-motion: reduce)");
  const step = (now) => {
    if (!node.isConnected) return;
    const moves = document.documentElement.dataset.motion === "on" && !still.matches, sharp = devicePixelRatio || 1, wide = Math.round(node.clientWidth * sharp), high = Math.round(node.clientHeight * sharp);
    if (node.width !== wide || node.height !== high) { node.width = wide; node.height = high; }
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    g.clearRect(0, 0, node.clientWidth, node.clientHeight);
    if (moves) { g.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`; const m = g.measureText(word); bleed(g, word, 16 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2, size, now, look.color); }
    requestAnimationFrame(step);
  };
  step(performance.now());
}

export const button = (props, ...kids) => h("button", { type: "button", ...props }, ...kids);
export const small = (label, act, main) => button({ class: `small ${main ? "main" : ""}`, onclick: act }, label);
export const iconButton = (name, label, act, size = 16, more = "") => button({ class: `sign ${more}`, "aria-label": label, title: label, onclick: act }, icon(name, size));
export const toggle = (label, on, act) => button({ class: "toggle", role: "switch", "aria-checked": String(on), "aria-label": label, onclick: act }, h("i"));

/** Runs once when a field shows up, to put the caret at its end. */
export const focused = (node, fresh) => { if (fresh) requestAnimationFrame(() => { node.focus(); node.closest(".job-form, .edit-line")?.scrollIntoView({ block: "nearest" }); const n = node.value?.length ?? 0; try { node.setSelectionRange(n, n); } catch { /* not a text field */ } }); };

/** A field that grows with its text. */
export const area = (props) => h("textarea", { rows: 1, ...props, ref: (node, fresh) => { props.ref?.(node, fresh); grow(node); } });
export function grow(node) {
  // It has no height before it is on the page.
  if (!node.isConnected) { requestAnimationFrame(() => node.isConnected && grow(node)); return; }
  if (node.wide === node.clientWidth && node.last === node.value && node.isConnected) return; node.style.height = "0"; node.style.height = `${node.scrollHeight}px`; if (node.isConnected) { node.last = node.value; node.wide = node.clientWidth; } }

const DAY = 86400000;
const dayOf = (ms) => { const d = new Date(ms); return Math.floor((ms - d.getTimezoneOffset() * 60000) / DAY); };
export function ago(then, now = Date.now()) {
  const minutes = Math.floor((now - then) / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const days = dayOf(now) - dayOf(then);
  if (days <= 0 || minutes < 360) return `${Math.floor(minutes / 60)}h`;
  return new Date(then).toLocaleDateString("en-GB", days < 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
}
export const agoWords = (then) => { const short = ago(then); return short === "now" ? "just now" : /^\d+[mh]$/.test(short) ? `${short} ago` : `on ${short}`; };
export function lasts(from, now = Date.now()) {
  const s = Math.max(0, Math.floor((now - from) / 1000));
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}
export function dayName(day) {
  if (!day) return "";
  const [y, m, d] = day.split("-").map(Number), days = Math.round((Date.UTC(...((n) => [n.getFullYear(), n.getMonth(), n.getDate()])(new Date())) - Date.UTC(y, m - 1, d)) / DAY);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
export const folderName = (path) => path.replaceAll("\\", "/").replace(/\/+$/, "").split("/").pop() || path;
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
