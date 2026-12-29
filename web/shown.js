// Pictures: the ones that a person sends, and the ones that an answer shows. A click opens one large.
import { button, h, icon, iconButton } from "/kit.js";
import { S, complain, peek, render, saveBlob } from "/app.js";

/** The picture of a file as soon as it is here. `stamp` changes when the file may have. */
function source(file, large, stamp) {
  const key = `${S.route.bot} ${file.path} ${large} ${stamp}`, known = S.looks.get(key);
  if (known) return known;
  const next = { busy: true };
  S.looks.set(key, next);
  // Old ones go, so that a long day of pictures does not fill the browser.
  for (const [old, one] of S.looks) { if (S.looks.size <= 160 || old === key) break; if (one.url) URL.revokeObjectURL(one.url); S.looks.delete(old); }
  peek(file.path, large ? "large" : "tile").then(async (got) => {
    const blob = got.type.startsWith("image/svg") ? await drawn(got, large ? 2400 : 1200) : got;
    // Its size is known before it is drawn, so that nothing jumps.
    const url = URL.createObjectURL(blob), image = Object.assign(new Image(), { src: url });
    await image.decode();
    Object.assign(next, { url, wide: image.naturalWidth, high: image.naturalHeight });
  }).catch(() => { next.gone = true; }).finally(() => { next.busy = false; render(); });
  return next;
}

/** A drawing as plain points. As a picture nothing in it runs and nothing is loaded, and nobody can open it as a page of this address. */
async function drawn(blob, most) {
  const url = URL.createObjectURL(blob), image = Object.assign(new Image(), { src: url });
  try {
    await image.decode();
    const wide = image.naturalWidth || 1200, high = image.naturalHeight || 900, scale = most / Math.max(wide, high);
    const sheet = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(wide * scale)), height: Math.max(1, Math.round(high * scale)) });
    // A chart without a ground of its own has dark words, and nobody could read them in the dark look.
    const pen = sheet.getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.drawImage(image, 0, 0, sheet.width, sheet.height);
    return await new Promise((done, fail) => sheet.toBlob((made) => (made ? done(made) : fail(new Error("empty"))), "image/png"));
  } finally { URL.revokeObjectURL(url); }
}

export const isShown = (file) => Boolean(file.picture && file.path && !file.loading);

/** One picture among `all`, which the arrows go through once it is open. */
export function shot(file, all, stamp = "", more = "") {
  // A file of another kind, or one that is not there, is a row with its name.
  const from = file.state === "file" || file.state === "gone" ? { gone: true } : source(file, false, stamp);
  if (from.gone) return h("div.file.off", { key: file.path, title: file.path }, icon(file.state === "file" ? "file" : "image", 14), h("span.cut", {}, named(file) ? `${file.name} · ${last(file)}` : file.name), h("span.about", {}, file.about || "Cannot be shown"));
  return button({ key: file.path, class: `shot ${more} ${from.url ? "" : "waits"}`, title: file.name, "aria-label": `Look at ${file.name}`, onclick: () => { S.shown = { all, at: all.indexOf(file), stamp }; render(); } }, from.url ? h("img", { src: from.url, width: from.wide, height: from.high, alt: file.name, draggable: "false" }) : icon("image", 18));
}

const last = (file) => file.path.split("/").pop();
const named = (file) => file.name !== last(file);

/** What an answer shows: its pictures, and below them the names of the rest. */
export function shots(files, stamp) {
  const seen = files.filter((file) => file.state === "ready"), rest = files.filter((file) => file.state !== "ready");
  return files.length > 0 && h("div.shots", { key: "shots", class: seen.length === 1 ? "one" : "" }, seen.map((file) => shot(file, seen, stamp)), seen.length === 1 && named(seen[0]) && h("small", {}, seen[0].name), rest.map((file) => shot(file, rest, stamp)));
}

export const step = (by) => { const s = S.shown; if (s && s.all[s.at + by]) { s.at += by; render(); } };
export const shut = () => { S.shown = undefined; render(); };

async function save(file) {
  try { saveBlob(file.path.split("/").pop(), await peek(file.path, "whole")); } catch (problem) { complain(problem.message); }
}

export function shownDialog() {
  const s = S.shown;
  if (!s) return undefined;
  const file = s.all[s.at], from = source(file, true, s.stamp), before = source(file, false, s.stamp), url = from.url ?? before.url;
  return h("div.over-all.top.gallery", { key: "gallery" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.shown-page", { role: "dialog", "aria-label": file.name },
    h("header", {}, icon("image", 16), h("h2.cut", { title: file.path }, file.name), s.all.length > 1 && h("small", {}, `${s.at + 1} of ${s.all.length}`), h("span.grow"),
      s.all.length > 1 && [iconButton("left", "Previous", () => step(-1), 16, s.at === 0 ? "off" : ""), iconButton("right", "Next", () => step(1), 16, s.at === s.all.length - 1 ? "off" : "")],
      button({ class: "word", onclick: () => save(file) }, "Save"), iconButton("x", "Close", shut)),
    h("div.sheet", { tabindex: 0, ref: (node, fresh) => { if (fresh) requestAnimationFrame(() => node.focus()); } }, url ? h("img", { src: url, alt: file.name }) : h("p.none", {}, from.gone ? "This picture is not there any more" : ""))));
}
