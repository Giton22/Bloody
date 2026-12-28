// The programs that give the bots more tools: what a person pastes, what starts, and what each bot may do with it.
import { agoWords, area, button, focused, h, icon, small } from "/kit.js";
import { S, act, bots, call, goSettings, loadHome, mate, render, tell, thatPlace } from "/app.js";
import { openMenu } from "/menus.js";

/** Like `choice_title` and `choice_note` in the core. */
export const CHOICE = { away: ["Always", "Without a question, also while you are away"], allow: ["Allow", "Without a question while you are there"], ask: ["Ask", "Shows you what goes out and waits for your yes"], off: ["Off", "Bots do not know that it is there"] };
/** How many tools a card shows before somebody asks for the rest. */
const FIRST = 7;

const page = () => (S.reach ??= { paste: "", problem: "", busy: "", whose: "", values: {}, whole: new Set(), seen: new Set() });
export const servers = () => S.home?.servers ?? [];
/** What the person chose for one bot, or "" if it does what every bot does. */
const own = (bot, server, tool) => (bot.tools ?? []).find((one) => one.server === server && one.tool === tool)?.choice ?? (bot.tools ?? []).find((one) => one.server === server && !one.tool)?.choice ?? "";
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
  return [...(whose ? [{ title: "Like every bot", note: `${CHOICE[tool.choice][0]}, right now`, on: !mine, act: pick("") }] : []), ...Object.entries(CHOICE).filter(([choice]) => choice !== "away" || (whose && tool.reads)).map(([choice, [title, note]]) => ({ title, note, on: mine === choice, act: pick(choice) }))];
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
  return h("div.value", { key: one.name }, h("label", { for: `v-${key}` }, one.name), open
    ? h("input.field", { id: `v-${key}`, type: one.secret ? "password" : "text", value: typed ?? "", placeholder: one.secret ? "Paste it here" : "What it should be", autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (event) => { at.values[key] = event.target.value; render(); }, onkeydown: (event) => { if (event.key === "Enter") switchOn(server); } })
    : [h("span.grow.cut", {}, one.secret ? (S.settings?.windows_keeps ? "Windows keeps it" : "Kept with your keys") : one.value), button({ class: "word", onclick: () => { at.values[key] = one.value; render(); } }, "Change")]);
}

/** Who brought it, and the only bot that may use it. */
const origin = (server) => (server.plugin ? ` · from the plugin ${server.plugin}${server.only ? `, for ${server.only}` : ""}` : "");

/** What starts, and what it gets. Nothing of it has run before. */
function resting(server) {
  const at = page(), waits = server.env.some((one) => !one.ready && !(at.values[`${server.id} ${one.name}`] ?? "").trim());
  return h("section.card.reach.server", { key: server.id, "aria-label": server.name },
    h("div.setting.place", {}, icon("link", 18), h("div.about", {}, h("b", {}, server.name), h("span", { class: server.problem ? "plain" : "" }, server.problem || (server.rests ? "Its plugin is switched off" : `Switched off${origin(server)}`))), server.plugin ? small("Its plugin", () => goSettings("plugins")) : button({ class: "small", onclick: () => remove(server) }, S.sure === `server-${server.id}` ? "Really?" : "Remove"), !server.rests && button({ class: "small main", disabled: waits, onclick: () => switchOn(server) }, "Switch on")),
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
  const { whose, whole } = page(), bot = whose && mate(whose).bot, starting = server.state === "starting" || (!server.checked_ms && !server.problem), bad = server.problem && !starting;
  const list = [...server.tools.filter((tool) => tool.change), ...server.tools.filter((tool) => !tool.change)], open = whole.has(server.id) || list.length <= FIRST + 1, shown = open ? list : list.slice(0, FIRST);
  const looks = server.tools.filter((tool) => tool.reads && !tool.trouble && !tool.change && choiceOf(whose, server, tool) === "ask"), mine = bot && (bot.tools ?? []).some((one) => one.server === server.id), off = bot && server.tools.every((tool) => choiceOf(whose, server, tool) === "off");
  const note = starting ? "Starting" : bad ? [server.problem, server.checked_ms && `It last worked ${agoWords(server.checked_ms)}`].filter(Boolean).join(". ") : `${server.tools.length === 1 ? "1 tool" : `${server.tools.length} tools`} · checked ${agoWords(server.checked_ms)}${origin(server)}`;
  return h("section.card.reach.server", { key: server.id, "aria-label": server.name },
    h("div.setting.place", {}, icon("link", 18), h("div.about", {}, h("b", {}, server.name), h("span", { class: bad ? "plain" : "", role: bad ? "alert" : undefined }, note)), button({ class: "small", onclick: () => tend({ what: "off", id: server.id }).then((done) => done && tell(`${server.name} is off`, () => tend({ what: "on", id: server.id }))) }, "Switch off"), bad && small("Try again", () => tend({ what: "on", id: server.id }), true)),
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
  const at = page(), all = servers(), on = all.some((one) => one.on), bot = at.whose && mate(at.whose).bot;
  if (S.home.server) return [h("div.group-label", {}, h("h2", {}, "Programs with more tools")), h("div.card", {}, h("p.none", {}, "They do not run on a server yet"))];
  return [h("div.group-label.whose", {}, h("h2", {}, "Programs with more tools"), on && button({ class: "picker", "aria-label": "Whose choices", onclick: (event) => openMenu(event, { kind: "whose" }) }, h("span.cut", {}, bot ? `For ${bot.name}` : "For every bot"), icon("down", 13))),
    all.filter((one) => fits(one, at.whose)).map((one) => (one.on ? running(one) : resting(one))),
    h("form.card.add-server", { key: "add-server", onsubmit: add }, icon("plus", 18), area({ value: at.paste, placeholder: "Paste a command or a config, such as npx some-mcp-server", "aria-label": "Command or config of an MCP server", autocapitalize: "off", autocomplete: "off", spellcheck: "false", oninput: (event) => { at.paste = event.target.value; at.problem = ""; render(); }, onkeydown: (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) add(event); } }), button({ class: "small main", type: "submit", disabled: !at.paste.trim() || Boolean(at.busy) }, "Add")),
    at.problem ? h("p.hint.bad", { role: "alert" }, at.problem) : h("p.hint", {}, `Any MCP server that runs on ${thatPlace()}. It stays off until you have seen what it starts`)];
}
