// The programs and services that give the bots more tools: what a person pastes, what starts or where it goes, the sign-in,
// and what each bot may do with it.
import { agoWords, area, button, focused, h, icon, small } from "/kit.js";
import { S, act, bots, call, copyText, goSettings, loadHome, mate, render, tell, thatPlace } from "/app.js";
import { openMenu } from "/menus.js";

/** Like `choice_title` and `choice_note` in the core. */
export const CHOICE = { away: ["Always", "Without a question, also while you are away"], allow: ["Allow", "Without a question while you are there"], ask: ["Like the bot", "As freely as the bot works. What reaches other people, costs money, goes out for everybody or is gone for good asks you"], get like() { return this.ask; }, each: ["Ask", "Shows you what goes out before every use"], off: ["Off", "Bots do not know that it is there"] };
/** How many tools a card shows before somebody asks for the rest. */
const FIRST = 7;

/** Brings the card into view that somebody came here for. */
const found = (server) => (node, fresh) => { const at = S.sought; if (at?.text === server.name && at.at === location.hash && (fresh || !at.seen)) { at.seen = true; requestAnimationFrame(() => node.scrollIntoView({ block: "nearest" })); } };
const page = () => (S.reach ??= { paste: "", problem: "", busy: "", whose: "", values: {}, whole: new Set(), seen: new Set() });
export const servers = () => S.home?.servers ?? [];
/** What the person chose for one bot, or "" if it does what every bot does. */
const own = (bot, server, tool) => { const said = ownWord(bot, server, tool); return said === "ask" ? "each" : said; };
const ownWord = (bot, server, tool) => (bot.tools ?? []).find((one) => one.server === server && one.tool === tool)?.choice ?? (bot.tools ?? []).find((one) => one.server === server && !one.tool)?.choice ?? "";
export const choiceOf = (whose, server, tool) => (tool.trouble ? "off" : (whose && own(mate(whose).bot, server.id, tool.name)) || tool.choice);

export async function tend(order) {
  const done = await act("server", { server: order });
  await loadHome();
  render();
  return done;
}
/** Decides about some tools, or all of them, and offers the way back. */
export async function choose(server, tools, choice, said) {
  const { whose } = page(), was = tools.map((tool) => [tool.name, whose ? own(mate(whose).bot, server.id, tool.name) : tool.choice]);
  if (!(await tend({ what: "choose", id: server.id, bot: whose, tools: tools.map((tool) => tool.name), choice })) || !said) return;
  tell(said, async () => { for (const old of new Set(was.map(([, now]) => now))) await tend({ what: "choose", id: server.id, bot: whose, tools: was.filter(([, now]) => now === old).map(([name]) => name), choice: old }); });
}
export const toolItems = ({ server, tool }) => {
  const { whose } = page(), mine = whose ? own(mate(whose).bot, server.id, tool.name) : tool.choice, pick = (choice) => () => { S.menu = undefined; choose(server, [tool], choice); };
  return [...(whose ? [{ title: "Like every bot", note: `${CHOICE[tool.choice][0]}, right now`, on: !mine, act: pick("") }] : []), ...Object.entries(CHOICE).filter(([choice]) => (choice !== "away" || (whose && tool.reads)) && choice !== (whose ? "ask" : "like")).map(([choice, [title, note]]) => ({ title, note, on: mine === choice, act: pick(choice) }))];
};
export const whoseItems = () => [{ title: "Every bot", on: !page().whose, act: () => { page().whose = ""; } }, ...bots().map(({ bot }) => ({ title: bot.name, side: (bot.tools ?? []).length ? "Has its own" : "", on: page().whose === bot.id, act: () => { page().whose = bot.id; } }))];

/** Whether this bot can have it at all. Every bot is "". */
const fits = (server, bot) => !bot || !server.owner || server.owner === bot;

/** Opens the page with the choices of one bot. */
export function goTools(bot) { page().whose = bot; goSettings("connections"); }
/** What stands on the page of a bot, or nothing if no program is on. */
export function toolsLine(bot) {
  const on = servers().filter((one) => one.on && fits(one, bot.id));
  if (!on.length) return undefined;
  const uses = on.filter((server) => server.tools.some((tool) => choiceOf(bot.id, server, tool) !== "off")).map((one) => one.name);
  return [uses.length ? uses.join(", ") : "It uses none of them", (bot.tools ?? []).length ? "Its own" : "Like every bot"];
}

async function add(event) {
  event.preventDefault();
  const at = page();
  if (!at.paste.trim() || at.busy) return;
  at.busy = "add"; at.problem = ""; render();
  try {
    const { added } = await call("/api/do/server", { server: { what: "add", text: at.paste } });
    at.paste = ""; at.problem = added.problem ? `${added.problem}.` : "";
  } catch (problem) { at.problem = problem.message; }
  at.busy = "";
  await loadHome();
  render();
}

async function switchOn(server) {
  const at = page();
  for (const one of server.env) {
    const key = `${server.id} ${one.name}`, text = (at.values[key] ?? "").trim();
    if (text && !(await tend({ what: "value", id: server.id, name: one.name, text }))) return;
    delete at.values[key];
  }
  at.problem = "";
  await tend({ what: "on", id: server.id });
}
function remove(server) {
  if (S.sure !== `server-${server.id}`) { S.sure = `server-${server.id}`; render(); return; }
  S.sure = "";
  tend({ what: "drop", id: server.id }).then((done) => done && tell(`${server.name} is removed`));
}

function value(server, one) {
  const at = page(), key = `${server.id} ${one.name}`, typed = at.values[key], open = typed !== undefined || !one.ready;
  return h("div.value", { key: one.name }, h("label", { for: `v-${key}` }, server.host && one.name === "Authorization" ? "Token" : one.name), open
    ? h("input.field", { id: `v-${key}`, type: one.secret ? "password" : "text", value: typed ?? "", placeholder: one.secret ? "Paste it here" : "What it should be", autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (event) => { at.values[key] = event.target.value; render(); }, onkeydown: (event) => { if (event.key === "Enter") switchOn(server); } })
    : [h("span.grow.cut", {}, one.secret ? (S.settings?.windows_keeps ? "Windows keeps it" : "Kept with your keys") : one.value), button({ class: "word", onclick: () => { at.values[key] = one.value; render(); } }, "Change")]);
}

/** The sign-in opens in a tab of its own. Browsers allow that only right after a press. */
async function signIn(server) {
  const at = page(), tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  Object.assign(at, { token: "", back: "", backs: "", go: "" });
  try { at.go = (await call("/api/do/server", { path: location.origin, server: { what: "sign-in", id: server.id } })).added.go; at.signs = server.id; } catch (problem) { tell(problem.message); }
  if (at.go && tab) tab.location = at.go; else tab?.close();
  if (at.go) watch(server.id, at.go);
  await loadHome();
  render();
}
/** Says so when the sign-in is done, because the person comes back from another tab. */
let timer;
function watch(id, go) {
  clearTimeout(timer);
  const look = () => {
    const at = page(), now = servers().find((one) => one.id === id);
    if (at.go !== go || !now) return;
    if (now.login === "waits") { timer = setTimeout(look, 500); return; }
    Object.assign(at, { go: "", signs: "", backs: "" });
    if (now.login === "in") tell(`${now.name} is connected`);
    render();
  };
  timer = setTimeout(look, 1500);
}
const cancel = (server) => { Object.assign(page(), { go: "", signs: "", back: "" }); tend({ what: "cancel", id: server.id }); };

/** What the person does in the browser right now, or a field for a token. */
function signing(server) {
  const at = page();
  if (server.login === "waits") {
    // A service sends nobody to an address without https, so there the browser ends on a page that does not open.
    const stuck = server.back && !server.back.startsWith(`${location.origin}/`) && !["localhost", "127.0.0.1"].includes(location.hostname), busy = at.backs === server.id && !server.problem;
    const done = async (event) => { event.preventDefault(); if (!at.back.trim() || busy) return; at.backs = server.id; if (!(await tend({ what: "back", id: server.id, text: at.back }))) at.backs = ""; };
    return h("div.key-form.service-form", { key: "waits" }, h("p.rights", {}, stuck ? "The sign-in is open in another tab. At the end your browser shows a page that does not open. Copy its address and paste it here." : "The sign-in is open in another tab. Come back here when you are done."),
      stuck && h("form.typed", { onsubmit: done }, h("input.field", { value: at.back ?? "", placeholder: "The address of that page", "aria-label": "The address of that page", autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (event) => { at.back = event.target.value; at.backs = ""; render(); } }), h("button.connect", { type: "submit", disabled: busy || !at.back?.trim() }, busy ? "Asking" : "Connect")),
      h("div.hub-acts", {}, at.go && at.signs === server.id && h("a.small", { href: at.go, target: "_blank", rel: "noopener noreferrer" }, "Open it again"), small("Cancel", () => cancel(server))), server.problem && h("p.bad", { role: "alert" }, server.problem));
  }
  if (at.token !== server.id) return undefined;
  const text = at.values[`${server.id} token`] ?? "", close = () => { at.token = ""; delete at.values[`${server.id} token`]; render(); };
  return h("form.key-form.service-form", { key: "token", onsubmit: async (event) => { event.preventDefault(); if (text.trim() && await tend({ what: "token", id: server.id, text })) close(); } },
    h("div.typed", {}, h("input.field", { type: "password", value: text, placeholder: "Paste a token", "aria-label": `Token for ${server.name}`, autocomplete: "off", ref: focused, oninput: (event) => { at.values[`${server.id} token`] = event.target.value; render(); } }), h("button.connect", { type: "submit", disabled: !text.trim() }, "Connect")),
    h("div.form-foot", {}, h("span.grow", {}, S.settings?.windows_keeps ? "Windows keeps it on that computer" : `Stays on ${thatPlace()}`), button({ class: "word", onclick: close }, "Cancel")));
}
// ---------- Gmail and Google Calendar

/** Google sends the browser back to an address with https, or to a program on this computer. */
const onWeb = () => location.protocol === "https:";
const backHere = () => (onWeb() ? `${location.origin}/connect/back` : "");
/** Adds it. Without a client of Google yet, the way there opens first. */
async function knownOn(kind, ready, text = "", secret = "") {
  const at = page();
  if (!ready && !text) { Object.assign(at, { google: { kind, text: "", secret: "", typed: false, problem: "" } }); render(); return; }
  if (at.google) at.google.problem = "";
  let id;
  try { id = (await call("/api/do/server", { server: { what: "google", id: kind, text, secret, back: backHere() } })).added.ids[0]; } catch (problem) { if (at.google) at.google.problem = problem.message; else tell(problem.message); render(); return; }
  at.google = undefined;
  await loadHome();
  render();
  tell("Now sign in there");
  S.sought = undefined;
  requestAnimationFrame(() => document.getElementById(`sign-${id}`)?.focus());
}
/** The way to a client of one's own, because Google lets in only programs that somebody announced there. */
function googleForm() {
  const at = page(), now = at.google, web = onWeb(), able = now.text.trim() && (!now.typed || now.secret.trim()), close = () => { at.google = undefined; render(); };
  const field = (name, props) => h("input.field", { type: "password", value: now[name], autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (event) => { now[name] = event.target.value; now.problem = ""; render(); }, ...props });
  return h("form.key-form.service-form.google-form", { key: "google", onsubmit: (event) => { event.preventDefault(); if (able) knownOn(now.kind, false, now.text, now.secret); } },
    h("p.rights", {}, "Google lets in only programs that somebody announced there. You do that once, for free, and nobody else can use it."),
    h("ol", {},
      h("li", {}, h("div", {}, "Open Google’s page and make a client of the type ", h("b", {}, web ? "Web application" : "Desktop app"), ". Leave “Use this client for an AI-powered agent” on."), h("a.small", { href: S.home.google[web ? 0 : 1], target: "_blank", rel: "noopener noreferrer" }, "Open Google’s page")),
      web && h("li", {}, h("div", {}, "Add this under “Authorized redirect URIs” there: ", h("code", {}, backHere())), small("Copy", () => copyText(backHere()))),
      h("li", {}, h("div", {}, now.typed ? "Paste the client ID and the client secret." : "Download the JSON file at the end, copy everything in it and paste it here."))),
    h("div.typed", { class: now.typed ? "own" : "" }, field("text", { key: "text", type: now.typed ? "text" : "password", placeholder: now.typed ? "Client ID" : "What is in the file", "aria-label": now.typed ? "Client ID" : "What is in the file" }), now.typed && field("secret", { key: "secret", placeholder: "Client secret", "aria-label": "Client secret" }), h("button.connect", { type: "submit", disabled: !able }, "Connect")),
    now.problem && h("p.bad", { role: "alert" }, now.problem),
    h("div.form-foot", {}, button({ class: "word", onclick: () => { Object.assign(now, { typed: !now.typed, text: "", secret: "", problem: "" }); render(); } }, now.typed ? "Paste the file instead" : "Type the ID and the secret instead"), h("span.grow"), button({ class: "word", onclick: close }, "Cancel")));
}
/** The services of Google that are not there yet. */
function knownCard() {
  const at = page(), all = (S.home.known ?? []).filter(() => !at.whose), again = at.google && !all.some((one) => one.kind === at.google.kind);
  if (!all.length && !again) return undefined;
  return h("section.card.reach.known-services", { key: "known", "aria-label": "Google" }, all.map((one) => [h("div.setting.place", { key: one.kind }, icon("globe", 18), h("div.about", {}, h("b", {}, one.name), h("span", {}, one.about)), at.google?.kind !== one.kind && small("Connect", () => knownOn(one.kind, one.ready), true)), at.google?.kind === one.kind && googleForm()]), again && googleForm());
}
/** The one bot that has the mail, and the way to let every bot have it. */
const whoHas = (server) => server.kind && h("div.more-tools.who-has", {}, h("span.grow", {}, server.whose), button({ class: "word", onclick: (event) => openMenu(event, { kind: "only", server }) }, "Change"));
export const onlyItems = ({ server }) => { const pick = (bot) => () => { S.menu = undefined; tend({ what: "only", id: server.id, bot }); }; return [...bots().map(({ bot }) => ({ title: bot.name, shape: bot.shape, on: server.owner === bot.id, act: pick(bot.id) })), { title: "All bots", on: !server.owner, act: pick("") }]; };

const wantsSign = (server) => ["wanted", "again", "more"].includes(server.login);
const tokenWord = (server) => (server.kind ? button({ class: "word", onclick: () => { page().google = { kind: server.kind, text: "", secret: "", typed: false, problem: "" }; render(); } }, "Use another client") : page().token !== server.id && button({ class: "word", onclick: () => { Object.assign(page(), { token: server.id }); render(); } }, server.env.some((one) => one.name === "Authorization") ? "Use another token" : "Use a token instead"));

/** A service on the web that is switched off. Bloody has only asked it what it can do. */
function service(server) {
  const at = page(), looks = server.state === "starting", wants = wantsSign(server), waits = server.login === "waits", empty = server.env.some((one) => !one.ready && !(at.values[`${server.id} ${one.name}`] ?? "").trim());
  // A sign-in takes the place of a token that does not count.
  const values = server.env.filter((one) => !(wants && one.name === "Authorization")), asks = wants && server.problem === "It asks you to sign in";
  const note = waits ? "Waits for you in the browser" : looks ? "Looking at it" : server.problem || (server.login === "wanted" ? "Not signed in yet" : `Switched off${server.tools.length ? ` · ${server.tools.length === 1 ? "1 tool" : `${server.tools.length} tools`}` : ""}`);
  return h("section.card.reach.server", { key: server.id, "aria-label": server.name, ref: found(server) },
    h("div.setting.place", {}, icon("globe", 18), h("div.about", {}, h("b", {}, server.name), h("span", { class: server.problem && !waits && !looks && !asks ? "plain" : "" }, note)), !waits && button({ class: "small", onclick: () => remove(server) }, S.sure === `server-${server.id}` ? "Really?" : "Remove"),
      !waits && !looks && (wants ? button({ class: "small main", id: `sign-${server.id}`, onclick: () => signIn(server) }, "Sign in") : server.problem && !empty && !values.length ? small("Try again", () => tend({ what: "look", id: server.id }), true) : button({ class: "small main", disabled: empty, onclick: () => switchOn(server) }, "Switch on"))),
    h("div.runs", {}, h("p", {}, "This is a service on the web"), h("pre", {}, server.line), !waits && values.length > 0 && h("div.values", {}, values.map((one) => value(server, one))),
      h("p.rights", {}, server.rights),
      wants && !waits && tokenWord(server)),
    whoHas(server),
    signing(server));
}

/** Who brought it, and the only bot that may use it. */
const origin = (server) => (server.plugin ? ` · from the plugin ${server.plugin}${server.only ? `, for ${server.only}` : ""}` : "");

/** What starts, and what it gets. Nothing of it has run before. */
function resting(server) {
  const at = page(), waits = server.env.some((one) => !one.ready && !(at.values[`${server.id} ${one.name}`] ?? "").trim());
  return h("section.card.reach.server", { key: server.id, "aria-label": server.name, ref: found(server) },
    h("div.setting.place", {}, icon("link", 18), h("div.about", {}, h("b", {}, server.name), h("span", { class: server.problem ? "plain" : "" }, server.problem || (server.rests ? "Its plugin is switched off" : `Switched off${origin(server)}`))), !server.plugin && button({ class: "small", onclick: () => remove(server) }, S.sure === `server-${server.id}` ? "Really?" : "Remove"), !server.rests && button({ class: "small main", disabled: waits, onclick: () => switchOn(server) }, "Switch on")),
    h("div.runs", {}, h("p", {}, `This starts on ${thatPlace()}`), h("pre", {}, server.line), server.folder && h("p.where", {}, "In ", h("code", {}, server.folder)), server.env.length > 0 && h("div.values", {}, server.env.map((one) => value(server, one))),
      // Whoever switched it on before has read this.
      !server.checked_ms && h("p.rights", {}, "It is a program like any other and can do everything that you can. Only switch on what you trust")));
}

function toolRow(server, tool) {
  const { whose, seen } = page(), choice = choiceOf(whose, server, tool), like = whose && !own(mate(whose).bot, server.id, tool.name);
  if (tool.change) {
    const key = `${server.id} ${tool.name}`, open = seen.has(key);
    return h("div.setting.new-ways", { key: tool.name }, h("div.about", {}, h("b", {}, `${server.name} changed what “${tool.title}” does`), h("span", {}, open ? `${tool.change}.` : "No bot uses it until you have looked")), h("div.acts", {}, button({ class: "word", onclick: () => tend({ what: "block", id: server.id, name: tool.name }).then((done) => done && tell(`“${tool.title}” is off now`)) }, "Block"),
      open ? small("Use it", () => tend({ what: "keep", id: server.id, name: tool.name }), true) : small("Review", () => { seen.add(key); render(); }, true)));
  }
  return h("div.setting.tool-row", { key: tool.name }, h("div.about", { title: tool.name }, h("b.cut", {}, tool.title), tool.trouble ? h("span", {}, tool.trouble) : tool.note && h("span.cut", {}, tool.note)),
    tool.trouble ? h("span.dim", {}, "Off") : button({ class: `picker short may-${choice} ${like ? "like" : ""}`, "aria-label": `${tool.title}: ${CHOICE[choice][0]}`, onclick: (event) => openMenu(event, { kind: "tool", server, tool }) }, h("span.cut", {}, CHOICE[choice][0]), icon("down", 13)));
}

function running(server) {
  const at = page(), { whose, whole } = at, bot = whose && mate(whose).bot, starting = server.state === "starting" || (!server.checked_ms && !server.problem), waits = server.login === "waits", bad = server.problem && !starting && !waits, again = wantsSign(server);
  const list = [...server.tools.filter((tool) => tool.change), ...server.tools.filter((tool) => !tool.change)], open = whole.has(server.id) || list.length <= FIRST + 1, shown = open ? list : list.slice(0, FIRST);
  const looks = server.tools.filter((tool) => tool.reads && !tool.trouble && !tool.change && ["ask", "like"].includes(choiceOf(whose, server, tool))), mine = bot && (bot.tools ?? []).some((one) => one.server === server.id), off = bot && server.tools.every((tool) => choiceOf(whose, server, tool) === "off");
  const note = waits ? "Waits for you in the browser" : starting ? (server.host ? "Looking at it" : "Starting") : bad ? [server.problem, server.checked_ms && `It last worked ${agoWords(server.checked_ms)}`].filter(Boolean).join(". ") : `${server.tools.length === 1 ? "1 tool" : `${server.tools.length} tools`} · checked ${agoWords(server.checked_ms)}${origin(server)}`;
  return h("section.card.reach.server", { key: server.id, "aria-label": server.name, ref: found(server) },
    h("div.setting.place", {}, icon(server.host ? "globe" : "link", 18), h("div.about", {}, h("b", {}, server.name), h("span", { class: bad ? "plain" : "", role: bad ? "alert" : undefined }, note)), button({ class: "small", onclick: () => tend({ what: "off", id: server.id }).then((done) => done && tell(`${server.name} is off`, () => tend({ what: "on", id: server.id }))) }, "Switch off"), bad && (again ? small(server.login === "wanted" ? "Sign in" : "Sign in again", () => signIn(server), true) : small("Try again", () => tend({ what: "on", id: server.id }), true))),
    signing(server), bad && again && at.token !== server.id && h("div.more-tools", {}, tokenWord(server)),
    server.kind && h("div.runs", {}, h("p.rights", {}, server.rights)), whoHas(server),
    shown.length > 0 && h("div.tool-list", {}, shown.map((tool) => toolRow(server, tool))),
    (!open || looks.length > 0 || bot) && list.length > 0 && h("div.more-tools", {}, !open && button({ class: "word", onclick: () => { whole.add(server.id); render(); } }, `Show all ${list.length}`), h("span.grow"),
      looks.length > 0 && button({ class: "word", title: `${server.name} says that these change nothing`, onclick: () => choose(server, looks, "allow", looks.length === 1 ? "1 tool goes ahead by itself now" : `${looks.length} tools go ahead by themselves now`) }, looks.length === 1 ? "Allow the one that only looks" : `Allow the ${looks.length} that only look`),
      bot && (mine ? button({ class: "word", onclick: () => choose(server, [], "") }, "Like every bot") : !off && button({ class: "word", onclick: () => choose(server, [], "off") }, `Not for ${bot.name}`))));
}

/** The other things that bots look at: folders, the search and the sites that the person named. */
export async function lookAround(choice = "", about) {
  S.checks = about ? `${about.kind} ${about.id}` : "";
  if (about) render();
  try { S.sources = (await call("/api/do/sources", { choice, about })).sources; } catch { S.sources ??= []; }
  S.checks = "";
  render();
}
const SIGNS = { web: "search", site: "globe", folder: "folder" };
/** How many of them stand there before somebody asks for the rest. */
const NEAR = 6;
export function sourceCard() {
  const all = S.sources ?? [], open = page().whole.has("sources") || all.length <= NEAR + 1;
  if (!all.length) return undefined;
  return h("section.card.reach.sources", { key: "sources", "aria-label": "What your bots look at" }, (open ? all : all.slice(0, NEAR)).map((one) => {
    const busy = S.checks === `${one.kind} ${one.id}`;
    return h("div.setting.place", { key: `${one.kind} ${one.id}` }, icon(SIGNS[one.kind], 18), h("div.about", { title: one.address || one.id }, h("b.cut", {}, one.name), h("span", { class: one.bad ? "plain" : "" }, one.note)),
      one.bad && one.kind !== "folder" && button({ class: "word", onclick: () => lookAround("forget", one) }, "Leave out"),
      one.bad && one.address && h("a.small", { href: one.address, target: "_blank", rel: "noopener noreferrer" }, "Open it"),
      one.bad && button({ class: "small", disabled: Boolean(S.checks), onclick: () => lookAround("look", one) }, busy ? "Looking" : "Try again"));
  }), !open && h("div.more-tools", {}, button({ class: "word", onclick: () => { page().whole.add("sources"); render(); } }, `Show all ${all.length}`)));
}

export function serverCards() {
  const at = page(), all = servers(), on = all.some((one) => one.on), bot = at.whose && mate(at.whose).bot, away = S.home.server;
  return [h("div.group-label.whose", {}, h("h2", {}, "Other connections"), on && button({ class: "picker", "aria-label": "Whose choices", onclick: (event) => openMenu(event, { kind: "whose" }) }, h("span.cut", {}, bot ? `For ${bot.name}` : "For every bot"), icon("down", 13))),
    all.filter((one) => fits(one, at.whose)).map((one) => (one.on ? running(one) : one.host ? service(one) : resting(one))),
    knownCard(),
    S.home.farewells.map((one) => h("section.card.reach.server", { key: `gone-${one.id}` }, h("div.setting.place.hub-left", {}, icon("globe", 18), h("div.about", {}, h("p", {}, h("b", {}, one.name), " may still let Bloody in. Take that back in your account there")), small("Done", () => tend({ what: "seen", id: one.id })), h("a.small", { href: one.page, target: "_blank", rel: "noopener noreferrer" }, "Go to its page")))),
    h("form.card.add-server", { key: "add-server", onsubmit: add }, icon("plus", 18), area({ value: at.paste, placeholder: away ? "Paste the address of a service, such as https://example.com/mcp" : "Paste an address, a command or a config", "aria-label": "Address, command or config of an MCP server", autocapitalize: "off", autocomplete: "off", spellcheck: "false", oninput: (event) => { at.paste = event.target.value; at.problem = ""; render(); }, onkeydown: (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) add(event); } }), button({ class: "small main", type: "submit", disabled: !at.paste.trim() || Boolean(at.busy) }, "Add")),
    at.problem ? h("p.hint.bad", { role: "alert" }, at.problem) : h("p.hint", {}, away ? "Any MCP server on the web. Programs do not run on a server yet" : `Any MCP server on the web or on ${thatPlace()}. It stays off until you have seen what it is`)];
}
