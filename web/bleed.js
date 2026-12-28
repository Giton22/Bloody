// The word that bleeds while a bot works. desktop/bleed.blood does the same in the window, with the same numbers.
// Lengths are points for a word of 20, times are seconds.

/** Where blood can hang from the letters of "Working": the letter, how far across it, how fast it gathers there, and how far below the line that is. */
const FEET = [[0, 0.285, 1, 0], [0, 0.715, 0.6, 0], [1, 0.5, 0.75, 0.2], [2, 0.27, 0.5, 0], [3, 0.195, 0.9, 0], [3, 0.85, 0.45, 0], [4, 0.5, 0.7, 0], [5, 0.185, 0.8, 0], [5, 0.815, 0.5, 0], [6, 0.5, 0.95, 4.5]];
const STEM = 1.1, PULL = 900, STEP = 1 / 240, COAT = 1.1, DEEP = 21;

/** A number between 0 and 1 that is the same in both clients. */
const chance = (seed) => { seed.n = (seed.n * 16807) % 2147483647; return seed.n / 2147483647; };

class Bleed {
  /** `edges` are the left edges of the letters and the right one of the last. */
  constructor(edges, seed = 7) {
    this.seed = { n: seed }; this.floor = 60; this.corner = { x: -1e6, r: 0 }; this.age = 0; this.wide = edges.at(-1);
    // A foot has a drop with a radius that grows, and hangs `long` below the letter with the speed `v`.
    this.feet = FEET.map(([letter, part, flow, low], i) => ({ x: edges[letter] + (edges[letter + 1] - edges[letter]) * part, low, flow, r: 0, most: 0, long: 0, v: 0, back: false, rest: i ? COAT * 0.75 + chance(this.seed) * 3.2 : COAT * 0.6 }));
    this.feet.forEach((foot) => this.size(foot));
    this.drops = []; this.stains = []; this.left = 0;
  }
  size(foot) { foot.most = 1.25 + chance(this.seed) * 0.55; }

  go(seconds) {
    this.left = Math.min(this.left + seconds, 0.1);
    while (this.left >= STEP) { this.left -= STEP; this.step(STEP); }
  }

  /** How far below the feet something stops the fall at `x`. The message field has a round corner at the left. */
  ground(x) { const { x: left, r } = this.corner, in_ = r - (x - left); return in_ <= 0 ? this.floor : in_ > r ? this.floor + r : this.floor + r - Math.sqrt(r * r - in_ * in_); }

  step(dt) {
    this.age += dt;
    for (const foot of this.feet) {
      if (foot.back) {
        // What stays behind springs back into the letter, and swings a little.
        foot.v += (-1500 * (foot.long - foot.r * 0.5) - 26 * foot.v) * dt; foot.long = Math.max(foot.long + foot.v * dt, 0);
        if (Math.abs(foot.v) < 3 && Math.abs(foot.long - foot.r * 0.5) < 0.2) foot.back = false;
        continue;
      }
      if (foot.rest > 0) { foot.rest -= dt; continue; }
      // More flows in all the time, slower the fuller it is.
      foot.r = Math.min(foot.r + foot.flow * 1.7 * dt * (1.25 - foot.r / foot.most * 0.75), foot.most * 1.15);
      const sag = foot.r * 0.5, full = foot.r / foot.most;
      if (full < 1) { foot.v += (420 * (sag - foot.long) - 30 * foot.v) * dt; foot.long += foot.v * dt; continue; }
      // Too heavy: the thread carries less the thinner it gets, so the fall begins slowly and then runs away.
      const thin = this.neck(foot) / STEM;
      foot.v += (PULL * (1 - thin * 0.94 / (full * full)) - 46 * thin * foot.v) * dt; foot.long += foot.v * dt;
      if (thin < 0.2) this.snap(foot);
    }
    for (const drop of this.drops) {
      drop.v += PULL * dt; drop.y += drop.v * dt; drop.x += drop.side * dt; drop.age += dt;
      if (drop.v > 0 && drop.y + drop.r >= this.ground(drop.x)) this.land(drop);
    }
    this.drops = this.drops.filter((drop) => !drop.gone && drop.y < this.floor + 60);
    for (const stain of this.stains) stain.age += dt;
    this.stains = this.stains.filter((stain) => stain.age < 1.6);
  }

  /** Half the width of the thread, which has the same blood in it however long it gets. */
  neck(foot) { const free = foot.long - foot.r * 0.5; return free <= 0 ? STEM : STEM * (3.6 / (3.6 + free)) ** 0.95; }

  snap(foot) {
    this.drops.push({ x: foot.x, y: foot.low + foot.long, v: foot.v, r: foot.r, side: 0, age: 0, tail: 1 });
    // The thread itself leaves a tiny one that follows.
    if (chance(this.seed) < 0.6) this.drops.push({ x: foot.x, y: foot.low + foot.long - foot.r * 2.6, v: foot.v * 0.35, r: foot.r * 0.3, side: 0, age: 0, tail: 0 });
    foot.long *= 0.55; foot.v = -90; foot.r = 0.6; foot.back = true; foot.rest = 0.2 + chance(this.seed) * 2.6; this.size(foot);
    foot.flow *= 0.8 + chance(this.seed) * 0.45; foot.flow = Math.min(Math.max(foot.flow, 0.4), 1.1);
  }

  land(drop) {
    drop.gone = true;
    if (drop.r < 0.9) return;
    this.stains.push({ x: drop.x, r: drop.r, age: 0 });
    // The faster it was, the further it splashes.
    const push = Math.min(drop.v, 700), count = drop.v > 160 ? 2 + Math.floor(chance(this.seed) * 3) : 0;
    for (let i = 0; i < count; i++) this.drops.push({ x: drop.x, y: this.ground(drop.x) - 1.4, v: -push * (0.16 + chance(this.seed) * 0.16), r: 0.35 + chance(this.seed) * 0.3, side: (chance(this.seed) - 0.5) * push * 0.22, age: 0, tail: 0 });
  }

  /** How far down the letters are red at `x`: it runs faster in some places than in others. */
  front(x, deep) { const u = this.age / COAT, own = 0.5 + 0.5 * Math.sin(x * 0.55 + 1.3) * Math.sin(x * 0.21 + 0.4); return Math.min(Math.max((u * u * (0.55 + own * 0.75) + u * 0.18) * deep * 1.35, 0), deep); }
}

const curve = (t) => { const y = Math.min(1, Math.max(0, t)); return y * y * (3 - 2 * y); };

/** Half the width of what hangs from a foot, `y` below it. */
function hangs(foot, neck, y) {
  const up = foot.long - y, tail = Math.max(foot.r * 2.3, 0.1);
  if (up < 0) return Math.sqrt(Math.max(foot.r * foot.r - up * up, 0));
  const body = neck + (foot.r - neck) * curve(1 - up / tail), root = STEM * Math.exp(-y / 1.5) + neck * (1 - Math.exp(-y / 1.5));
  // It leaves the letter as wide as the letter is.
  return STEM + (Math.max(body, root) - STEM) * curve(y / 1.8 + 0.1);
}

function word(g, blood, text) {
  if (blood.age > COAT * 1.5) { g.fillText(text, 0, 0); return; }
  g.save(); g.beginPath(); g.moveTo(-1, -18);
  for (let x = -1; x <= blood.wide + 1; x++) g.lineTo(x, -16 + blood.front(x, DEEP));
  g.lineTo(blood.wide + 1, -18); g.clip(); g.fillText(text, 0, 0); g.restore();
}

function paint(g, blood) {
  for (const foot of blood.feet) {
    if (foot.r <= 0) continue;
    const neck = foot.back ? Math.min(STEM, foot.r) : blood.neck(foot), end = foot.long + foot.r, right = [];
    g.save(); g.translate(0, foot.low); g.beginPath(); g.moveTo(foot.x - STEM, -1.6);
    for (let y = 0; y <= end; y += 0.25) { const r = hangs(foot, neck, y); g.lineTo(foot.x - r, y); right.push([foot.x + r, y]); }
    g.lineTo(foot.x, end);
    for (const [x, y] of right.reverse()) g.lineTo(x, y);
    g.lineTo(foot.x + STEM, -1.6); g.fill(); g.restore();
  }
  for (const { x, y, v, r, age, tail } of blood.drops) {
    const long = 1 + Math.min(Math.abs(v) / 1400, 0.5), left = tail * Math.exp(-age / 0.05), up = y - r - r * 2.4 * left;
    g.beginPath(); g.ellipse(x, y, r / Math.sqrt(long), r * long, 0, 0, 7); g.fill();
    if (left > 0.05) { g.beginPath(); g.moveTo(x - r * 0.86, y - r * 0.5); g.quadraticCurveTo(x - 0.2, y - r * 1.1, x, up); g.quadraticCurveTo(x + 0.2, y - r * 1.1, x + r * 0.86, y - r * 0.5); g.fill(); }
  }
  // What landed runs apart and dries, on whatever shape is under it.
  for (const { x, r, age } of blood.stains) {
    const dry = age / 1.6, flat = 1 - Math.exp(-age / 0.05), wide = r * (1 + 2.6 * flat) * (1 - dry * 0.3), high = r * (1.1 * (1 - flat) + 0.5) * (1 - dry), from = Math.max(-wide, blood.corner.x + 0.6 - x);
    g.beginPath(); g.moveTo(x + from, blood.ground(x + from) + 0.8);
    for (let at = from; at <= wide; at += 0.5) g.lineTo(x + at, blood.ground(x + at) - high * Math.sqrt(1 - (at / wide) ** 2));
    for (let at = wide; at >= from; at -= 0.5) g.lineTo(x + at, blood.ground(x + at) + 0.8);
    g.fill();
  }
}

const still = matchMedia("(prefers-reduced-motion: reduce)"), SIDE = 40;

/** What hangs from the word of the last turn. Between two steps it does not begin again. */
let kept = {};

/** Lets the word in `node`'s parent bleed for as long as it is there, down to the message field. `turn` names what it belongs to. */
export function run(node, text, turn) {
  const g = node.getContext("2d"), look = getComputedStyle(node);
  let blood = kept.turn === turn ? kept.blood : undefined, then = 0, was;
  if (blood) { blood.drops = []; blood.stains = []; }
  const step = (now) => {
    if (!node.isConnected) return;
    requestAnimationFrame(step);
    const box = node.parentElement.getBoundingClientRect(), field = document.querySelector(".foot .composer"), log = node.closest("#log")?.getBoundingClientRect(), under = field?.getBoundingClientRect();
    const shows = document.documentElement.dataset.motion === "on" && !still.matches && log && under && box.top > log.top - 8 && box.bottom < under.top + 6;
    node.hidden = !shows;
    if (!shows) { if (blood) { blood.drops = []; blood.stains = []; was = undefined; } node.previousElementSibling.style.opacity = 1; return; }
    const size = parseFloat(look.fontSize) / 20, font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`, sharp = devicePixelRatio || 1;
    g.font = font;
    const m = g.measureText(text), base = box.top + box.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2, top = Math.floor(box.top) - 4;
    const wide = Math.ceil(box.width) + SIDE * 2, high = Math.ceil(under.top - top + 34), left = box.left - SIDE;
    if (node.width !== Math.round(wide * sharp) || node.height !== Math.round(high * sharp)) { node.width = Math.round(wide * sharp); node.height = Math.round(high * sharp); }
    node.style.cssText = `left: ${left}px; top: ${top}px; width: ${wide}px; height: ${high}px`;
    // A new size makes a canvas forget its font.
    g.font = font;
    blood ??= new Bleed([...text, ""].map((_, i) => g.measureText(text.slice(0, i)).width / size));
    kept = { turn, blood };
    // A step above it pushes the word down, and what falls already does not mind.
    if (was !== undefined) for (const drop of blood.drops) drop.y -= (base - was) / size;
    was = base;
    blood.floor = (under.top - base) / size; blood.corner = { x: (under.left - box.left) / size, r: parseFloat(getComputedStyle(field).borderTopLeftRadius) / size };
    blood.go(then ? (now - then) / 1000 : 0); then = now;
    // Under red letters the grey ones would show at the edges.
    node.previousElementSibling.style.opacity = blood.age > COAT * 1.5 ? 0 : 1;
    g.setTransform(sharp, 0, 0, sharp, 0, 0); g.clearRect(0, 0, wide, high);
    g.translate(SIDE, base - top); g.scale(size, size);
    g.fillStyle = look.color; g.font = `${look.fontWeight} 20px ${look.fontFamily}`;
    word(g, blood, text); paint(g, blood);
  };
  requestAnimationFrame(step);
}
