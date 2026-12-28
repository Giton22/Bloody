// The first useful things: what a person could get out of it this week, instead of what could be set up.
import { button, focused, h, icon, small } from "/kit.js";
import { agentOf, S, act, bots, configOf, focusWrite, fresh, go, hasModel, mate, phone, render, send, tell } from "/app.js";
import { askFolder, openMenu } from "/menus.js";

/** True while the start page asks for one of them: at the very first start, or when somebody wants it. */
export const wantsFirst = () => hasModel() && !agentOf() && Boolean(S.home?.firsts?.length) && (S.first ? true : S.first === undefined && !S.running.length && bots().every((row) => !row.sessions.length));
export function askFirst() { phone() ? go("/") : fresh(); S.first = { id: "" }; render(); }

const thing = () => S.home.firsts.find((one) => one.id === S.first?.id);
const modelNow = () => { const { provider, base_url, model } = configOf(mate(S.route.bot).bot); return `${S.route.bot} ${provider} ${base_url} ${model}`; };

/** Looks at the place. Without one, Bloody takes the folder that is probably meant. */
async function look(place) {
  const open = S.first;
  Object.assign(open, { busy: true, by: modelNow() });
  render();
  const done = await act("first", { bot: S.route.bot, text: open.id, folder: place });
  if (S.first !== open) return;
  Object.assign(open, { busy: false, found: done?.first });
  render();
}
function pick(one) { S.first = { id: one.id, typed: "" }; one.pages ? render() : look(""); }
const choose = () => askFolder(S.first.found?.place || S.folder, look, thing().pick);

async function begin() {
  const { found } = S.first, one = thing(), open = S.first;
  if (open.going) return;
  open.going = true; render();
  if (!one.pages) S.folder = found.place;
  const sent = await send(found.text, [], false, one.pages ? S.folder : found.place);
  if (sent) S.first = false; else open.going = false;
  render();
}
async function weekly() {
  const open = S.first, { job, weekly: on, when } = open.found, { bot } = S.route;
  const set = async (next) => { if (await act(next ? "save-job" : "delete-job", { bot, job })) { open.found.weekly = next; render(); return true; } };
  if (await set(!on)) tell(on ? "It no longer does this by itself" : `Set for ${when}`, () => set(on));
}

function card() {
  const one = thing(), { found, busy, going, typed } = S.first, some = found?.lines.length > 0;
  // Another model may see more, or less.
  if (found && !busy && S.first.by !== modelNow()) setTimeout(() => S.first && !S.first.busy && S.first.by !== modelNow() && look(found.place));
  const asks = one.pages && h("form", { class: "first-pages", onsubmit: (event) => { event.preventDefault(); if (found?.ready) begin(); else if (typed.trim()) look(typed); } },
    h("input.field", { value: typed, placeholder: one.pick, "aria-label": one.pick, spellcheck: "false", autocomplete: "off", autocapitalize: "off", inputmode: "url", ref: focused, oninput: (event) => { S.first.typed = event.target.value; S.first.found = undefined; render(); } }));
  return h("section.card.first-card", { key: one.id, "aria-label": one.title },
    h("div", {}, h("h2", {}, one.title), h("p", {}, one.needs)),
    asks,
    busy ? h("p.wait-line", { key: "busy" }, "Looking") : some && h("div.first-lines", { key: "lines" }, found.lines.map((line, i) => h("div.proof-row", { key: i, class: line.ok ? "right" : "wrong" }, icon(line.ok ? "check" : "x", 15), h("p", {}, line.text), i === 0 && !one.pages && button({ class: "word", onclick: choose }, "Another folder"))), found.goes && h("p.goes-line", {}, found.goes)),
    h("div.acts", { key: "acts" },
      one.pages ? small(found?.ready ? one.go : "Look at it", () => (found?.ready ? begin() : typed.trim() && look(typed)), Boolean(typed.trim()))
        : found?.ready ? small(going ? "Starting" : one.go, begin, true) : !busy && small(some ? "Choose another folder" : one.pick, choose, true),
      found?.ready && found.job && button({ class: "small", "aria-pressed": String(found.weekly), onclick: weekly }, found.weekly && icon("check", 14), one.again),
      found?.blind && button({ class: "small", onclick: (event) => openMenu(event, { kind: "model", whose: "bot" }) }, "Choose another model")));
}

/** From one of them to all of them. */
export function putBack() { S.first = bots().some((row) => row.sessions.length) ? { id: "" } : undefined; render(); }

export function firsts(narrow) {
  const one = S.first && thing();
  return h("div.firsts", { key: "firsts", class: narrow ? "narrow" : "" },
    one ? card() : h("div.first-list", {}, S.home.firsts.map((each) => button({ key: each.id, class: "first", onclick: () => pick(each) }, icon(each.sign, 16), h("b", {}, each.title), h("span", {}, each.note)))),
    one ? button({ class: "word", onclick: putBack }, "Back") : button({ class: "word", onclick: () => { S.first = false; focusWrite(); } }, "Something else"));
}
