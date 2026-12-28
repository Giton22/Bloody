// The page of the plugins: what comes with Bloody, and with what the bots look things up.
import { button, focused, h, icon, seen, toggle } from "/kit.js";
import { S, act, call, complain, goSettings, loadHome, loadSettings, phone, render, tell, thatPlace } from "/app.js";
import { openMenu } from "/menus.js";
import { addedCards } from "/adding.js";

const seek = () => (S.seek ??= { open: "", address: "", key: "", busy: false, problem: "" });
const isMine = (one) => one.keys.saved || Boolean(one.address);
const close = () => { S.seek = undefined; render(); };
const open = (one) => { S.seek = { ...seek(), open: one.id, address: one.address, key: "", problem: "" }; render(); };

/** Chooses a search or what helps it out, and says so if that did not work. */
export async function settleSearch(choice, text) {
  S.menu = undefined; S.sure = "";
  const done = await act("lookup", { choice, text });
  if (done?.search.problem) complain(done.search.problem);
  await Promise.all([loadSettings(), loadHome()]);
  render();
  return Boolean(done) && !done.search.problem;
}

function pick(one) {
  if (!one.ready) { if (seek().open === one.id) close(); else open(one); return; }
  if (!one.on && !seek().busy) { S.seek = undefined; settleSearch("use", one.id); }
}

async function connect(one) {
  const form = seek();
  Object.assign(form, { busy: true, problem: "" }); S.sure = ""; render();
  try {
    form.problem = (await call("/api/do/lookup", { choice: "connect", text: one.id, path: form.address.trim(), key: form.key.trim() })).search.problem;
    if (!form.problem) { S.seek = undefined; tell(`Your bots look things up with ${one.name} now`); }
  } catch (problem) { form.problem = problem.message.replace(/\.$/, ""); }
  form.busy = false;
  await Promise.all([loadSettings(), loadHome()]);
  render();
  if (form.problem) document.querySelector(".searches .field")?.select();
}

async function drop(one) {
  if (S.sure !== `search-${one.id}`) { S.sure = `search-${one.id}`; render(); return; }
  if (await settleSearch("drop", one.id)) { S.seek = undefined; tell(`${one.name} is disconnected`); }
}

function form(one) {
  const now = seek(), ready = !now.busy && (one.yours ? now.address.trim() : now.key.trim() || one.keys.saved || one.keys.variable), name = one.yours ? "address" : "key";
  const label = one.yours ? "Your address, such as http://localhost:8080" : one.keys.saved ? "Leave this empty to keep the key" : one.keys.variable ? `Leave this empty to use the key in ${one.keys.variable}` : `Paste your key from ${one.name}`;
  return h("form.key-form", { key: `form-${one.id}`, onsubmit: (event) => { event.preventDefault(); if (ready) connect(one); } }, h("p", {}, one.about),
    h("div.typed", {}, h("input.field", { value: now[name], placeholder: label, "aria-label": label, type: one.yours ? "text" : "password", inputmode: one.yours ? "url" : undefined, autocomplete: "off", autocapitalize: "off", spellcheck: "false", ref: phone() ? undefined : focused, oninput: (event) => { now[name] = event.target.value; now.problem = ""; render(); } }), h("button.connect", { type: "submit", disabled: !ready }, now.busy ? "Asking" : isMine(one) ? "Save" : "Connect")),
    now.problem && h("p.bad", { role: "alert", key: now.problem, ref: seen }, `${now.problem}.`),
    h("div.form-foot", {}, h("span.grow", {}, one.yours ? "It gets your words and nothing else" : `It stays ${S.settings.windows_keeps ? "in Windows on that computer" : `on ${thatPlace()}`} and only ever goes to ${one.name}`), one.keys_page && !one.keys.saved && h("a", { href: one.keys_page, target: "_blank", rel: "noopener noreferrer" }, "Get a key"), isMine(one) && button({ class: "word", onclick: () => drop(one) }, S.sure === `search-${one.id}` ? "Really?" : "Disconnect"), button({ class: "word", onclick: close }, "Cancel")));
}

/** A click takes the search, or asks for what it still needs. */
function line(one) {
  const shown = seek().open === one.id, keyed = one.ready && one.keys.hint ? `, with the key that ends in ${one.keys.hint}` : "";
  return h("div.search", { key: one.id }, h("div.search-line", {}, button({ class: "choice two", "aria-pressed": one.ready ? String(one.on) : undefined, "aria-expanded": one.ready ? undefined : String(shown), onclick: () => pick(one) },
    h("span.about", {}, h("b", {}, one.name), h("span.cut", {}, one.address ? one.place : `${one.brief}${keyed}`)), !one.ready && !shown && one.keys.variable && h("span.side", {}, `A key is on ${thatPlace()}`), one.on ? icon("check", 16) : !one.ready && !shown ? icon("plus", 15) : h("i.no-sign")),
    one.ready && isMine(one) && !shown && button({ class: "word", onclick: () => open(one) }, "Change")), shown && form(one));
}

async function switchPart(one) {
  one.on = !one.on; render();
  await act("part", { text: one.id, choice: one.on ? "on" : "off" });
  await Promise.all([loadSettings(), loadHome()]);
  render();
}
const small = (text, onclick) => button({ class: "small", onclick }, text);
/** Without an account or a program there is nothing to switch off yet. */
const control = (one) => (one.on && one.needs === "connect" ? small("Connect", () => goSettings("connections")) : one.on && one.needs === "browser" ? undefined : toggle(one.name, one.on, () => switchPart(one)));

export const OFF = "Switched off for every bot";
export const isOff = (part) => S.home.config.parts_off.includes(part);
/** On the page of a bot, in the place of what it may do there. */
export const offRow = (name) => [name, OFF, "", undefined, small("Plugins", () => goSettings("plugins"))];
/** What a person connected and then switched off, on the page of the connections. */
export function asleep(row) {
  const names = [["web", "Web search", true], ["browser", "Browser", S.settings?.parts.some((one) => one.id === "browser" && !one.needs)], ["mail", "Mail", S.home.mail.length], ["github", "GitHub", S.home.github.way], ["programs", "Connected programs", S.home.servers.some((one) => one.on)]].filter(([id, , there]) => there && isOff(id)).map(([, name]) => name);
  return names.length > 0 && h("div.card.asleep", {}, row(OFF, names.join(", "), small("Plugins", () => goSettings("plugins"))));
}

export function plugins(title, label, row, picker) {
  const { search, insteads } = S.settings, instead = insteads.find((one) => one.name === search.instead) ?? insteads[0];
  return [title("Plugins", "What your bots work with, besides their model."), addedCards(label), label("Comes with Bloody"), h("div.card.parts", {}, S.settings.parts.map((one) => row(one.name, one.note, control(one)))), h("p.hint", {}, "What is off, no bot can use. That also saves tokens"),
    !isOff("web") && [label("Search with"), h("div.card.searches", {}, search.rows.map(line)),
    search.helped && h("div.card.uses", {}, row("If it does not answer", instead.note, picker(instead.title, (event) => openMenu(event, { kind: "instead" })))),
    h("p.hint", {}, "A bot can have another one, on its page")]];
}
