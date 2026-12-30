// Menus, the search over everything, and the picker for a folder. On a phone they come up from the lower edge.
import { ALT, CTRL, ago, face, focused, folderName, h, icon, small } from "/kit.js";
import { chat, goChat, inChat, agentOf, chatAgent, loadWorks, pickFirst, pickWorks, tuneWorks, worker, setAgentFolder, capOf, goMemory, dropGoal, goalOf, writeGoal, S, act, pauseAll, bots, catalogOf, chooseModel, configOf, copyBot, decide, deleteBot, deleteSession, dropPlace, folders, findHere, fitting, fresh, goBot, goFound, goPage, goSession, goSettings, goWaiting, hasModel, info, loadChanges, loadGoes, loadHome, mate, matters, modelName, openBot, openSource, phone, readAs, remind, render, sameChoice, serviceName, saveBot, saveRules, search, setPlace, setTerms, setting, terms, turnOf, wantAllModels } from "/app.js";
import { settleSearch } from "/plugins.js";
import { codeModel } from "/coding.js";
import { whoItems } from "/adding.js";
import { keepItems, madeItems } from "/making.js";
import { onlyItems, toolItems, whoseItems } from "/servers.js";
import { MODES, approvalsName, approvalsNote, name, request } from "/talk.js";

/** The pages of the settings, and the heading that each one stands under, like `tabs` and `tab_group` in the window. */
export const TABS = [["models", "cpu", "Models", "Bots"], ["permissions", "shield", "Permissions", "Bots"], ["memory", "note", "Shared memory", "Bots"], ["skills", "skill", "Skills", "Bots"], ["connections", "link", "Connections", "Bots"], ["projects", "fork", "Projects", "Coding"], ["general", "gear", "General", "App"], ["look", "sun", "Look", "App"], ["web", "globe", "Web access", "Devices"], ["server", "home", "Home server", "Devices"], ["copies", "copy", "Backups", "Data"], ["deleted", "bin", "Recently deleted", "Data"]];
/** A home server has no other home server. */
export const tabs = () => TABS.filter(([id]) => id !== "server" || !S.home?.server);
/** What a bot may do on GitHub, like `hub_choices` in the core. */
export const HUB = { off: ["Off", "Does nothing there"], look: ["Look", "Searches and reads, and never writes"], write: ["Look and write", "Shows you every text before it goes out"] };
/** What a bot does on GitHub, with what it writes there after an event. */
export function hubNote(bot) {
  const way = S.home.hub_after.find((one) => one.bot === bot.id)?.way, writes = bot.github === "write";
  if (way === "posts") return writes ? "Shows you its texts, but posts by itself after events" : "Reads, and posts by itself after events";
  return way === "drafts" && !writes ? "Reads, and drafts something for you after events" : HUB[bot.github || "look"][1];
}
export const DAYS = [["daily", "Every day"], ["weekdays", "Weekdays"], ["hourly", "Every hour"], ["mon", "Mondays"], ["tue", "Tuesdays"], ["wed", "Wednesdays"], ["thu", "Thursdays"], ["fri", "Fridays"], ["sat", "Saturdays"], ["sun", "Sundays"]];


/** A date like "2027-01-14", so many days from today. */
export function dayAfter(days) { const at = new Date(); at.setDate(at.getDate() + days); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`; }

/** What the keyboard is on, and what it was on before that. */
let on, before;
document.addEventListener("focusin", ({ target }) => { if (target !== on && !target.closest(".menu")) { before = on; on = target; } });
const writes = (node) => node?.isConnected && /^(input|textarea)$/i.test(node.tagName);

export function openMenu(event, menu) {
  event.stopPropagation();
  event.preventDefault();
  const anchor = event.currentTarget;
  if (S.menu?.anchor === anchor) { close(); return; }
  // Closed again, the field goes on from where it was, unless a key opened the menu.
  const from = on === anchor ? before : on;
  S.menu = { at: -1, search: "", ...menu, anchor, from: event.detail && !phone() && writes(from) && from };
  if (menu.kind === "model") wantAllModels();
  if (menu.kind === "model" || menu.kind === "first") seeWorks(menu.whose);
  if (menu.kind === "goes") loadGoes();
  // The arrow keys go on from what is chosen now.
  if (!phone()) S.menu.at = items().findIndex((item) => item.on);
  render();
}
/** Asks who can work there, for the first part of the menu. */
function seeWorks(whose) {
  if (whose === "coder") act("works", { bot: S.route.bot, choice: "jobs" }).then((done) => { if (done) { S.jobWorks = { rows: done.works }; render(); } });
  else if (whose === "bot" || !whose) loadWorks();
}
function close() {
  const { anchor, kind } = S.menu ?? {};
  S.menu = undefined;
  render();
  if (kind !== "mention" && anchor?.isConnected) requestAnimationFrame(() => { if (!S.menu && document.activeElement === document.body) anchor.focus({ preventScroll: true }); });
}
let last;
/** After each drawing: puts the keyboard back into the field that a menu took it from. */
export function menuShut() {
  if (last && !S.menu && writes(last.from) && !writes(document.activeElement)) last.from.focus({ preventScroll: true });
  last = S.menu;
}
/** Does what an item says, and closes the menu unless the item needs it. */
const take = (item) => { if (!item.stays) S.menu = undefined; item.act(); render(); };

// ---------- What the menus offer

/** The services whose models can be picked here. A program that is a bot of its own only does coding jobs besides. */
const ready = (whose) => (S.home?.catalogs ?? []).filter((one) => one.models.length && (!serviceName(one.choice).itself || whose === "coder" && serviceName(one.choice).codes));
export const countModels = (whose) => ready(whose).reduce((all, one) => all + one.models.length, 0);

/** The model that somebody uses: [where from, its ID]. */
export function chosen(whose) {
  const every = S.home.config;
  if (whose === "coder" || whose === "reader") return codeModel(whose);
  if (whose === "small") return [{ provider: every.small_provider, base_url: every.small_provider === "compatible" ? every.base_url : "" }, every.small_model];
  const own = whose === "bot" ? openBot() : whose === "draft" ? S.draft : every;
  return [{ provider: own.provider, base_url: own.base_url }, own.model];
}

/** The items that fit what was typed, the best group and the best item first. */
function best(open, query, all) {
  const fit = fitting(open, query, all.map((item) => item.found), all.map((item) => item.group));
  return all.map((item) => ({ ...item, fit: fit(item.found, item.group) })).filter((item) => item.fit).sort((a, b) => a.fit.i - b.fit.i);
}

/** Whether a program works in this chat, which has no goals. */
const worksIn = (id) => !["", "bloody"].includes(info(id)?.terms?.works?.maker ?? "");
const inTalk = () => ["talk", "home"].includes(S.route.page);
/** Who can work in the open chat, as the first part of the menu with the models. A press is a whole choice. */
function workRows(rows, now, pick, group, begun = false) {
  return rows.map((one) => { const on = one.id === (rows.some((row) => row.id === now) ? now : "bloody"), own = one.id === "claude-code" && !one.can && bots().find((row) => row.bot.provider === one.provider);
    return { found: one.name, group, id: one.id, title: one.name, side: one.can ? (begun && !on ? "In a new chat" : one.note) : one.why, on, dim: !one.can && !own, act: () => { if (own) goBot(own.bot.id); else if (!one.can) goSettings("models"); else if (!on) pick(one); } }; });
}
const chatRows = () => (!inTalk() || mate(S.route.bot).agent || S.works?.bot !== S.route.bot ? [] : workRows(S.works.rows, worker().maker, (one) => pickWorks(one.id), "This chat works with", Boolean(S.route.id || S.route.page === "home")));

/** The models of a program, and how hard the chosen one can think. */
function agentModels(agent, text) {
  const own = mate(S.route.bot).agent, query = text.trim(), pick = (one) => ({ found: `${one.name} ${one.id}`, group: "Model", title: one.name, on: one.on, act: () => (own ? saveBot(openBot().id, { model: one.id }) : tuneWorks({ model: one.id })) });
  const all = agent.models.map(pick);
  return query ? best(S.menu, query, all) : [...all, ...agent.efforts.map((one) => ({ ...pick(one), group: "How hard it thinks" }))];
}

function modelItems({ whose, search: text }) {
  const rows = whose === "bot" ? chatRows() : whose === "coder" ? jobRows() : [], asked = text.trim().toLowerCase(), first = rows.filter((one) => one.title.toLowerCase().includes(asked));
  const goes = { group: " ", icon: "globe", title: "Where this goes", side: agentOf()?.runs ?? (serviceName(configOf(openBot())).here ? "This computer" : serviceName(configOf(openBot())).name), stays: true, act: () => { S.menu = { ...S.menu, kind: "goes", at: -1 }; loadGoes(); } };
  if (whose === "bot" && agentOf()) return [...first, ...agentModels(agentOf(), text), inTalk() && !asked && goes].filter(Boolean);
  const [choice, model] = chosen(whose), query = text.trim(), list = [...first], every = S.home.config, program = whose === "coder" && model && serviceName(choice).itself;
  // With a program chosen, only what it offers itself is left to choose.
  if (program && !query) list.push({ group: "Model", title: modelName(choice, "own"), on: model === "own", act: () => chooseModel(whose, choice, "own") });
  if (!query && every.model && !program) {
    if (whose === "bot" || whose === "draft") list.push({ group: rows.length ? `Model, for all of ${openBot().name}’s sessions` : undefined, title: "The same as new bots", side: modelName(every, every.model), on: !model, act: () => chooseModel(whose, {}, "") });
    if (whose === "coder" || whose === "reader") list.push({ group: rows.length ? "Model" : undefined, title: "The bot’s own model", side: "Of the bot that you talk to", on: !model, act: () => chooseModel(whose, {}, "") });
    if (whose === "small") {
      list.push({ title: "None", side: "Titles are the first line", on: !model, act: () => chooseModel(whose, {}, "") });
      for (const from of ready()) { const { small, name } = serviceName(from.choice), one = from.models.find((other) => other.id === small); if (one) list.push({ group: "Small and quick", title: one.name, side: name, on: one.id === model && sameChoice(from.choice, choice), act: () => chooseModel(whose, from.choice, one.id) }); }
    }
  }
  let exact = false, all = [];
  for (const from of ready(whose).filter((one) => whose !== "coder" || Boolean(serviceName(one.choice).itself) === Boolean(program) && (!program || sameChoice(one.choice, choice)))) {
    const { title: group } = serviceName(from.choice), here = from.models, mine = (one) => one.id === model && sameChoice(from.choice, choice);
    exact ||= here.some((one) => one.id === query);
    // The one in use comes first, so that it is easy to find.
    for (const one of [...here.filter(mine), ...here.filter((other) => !mine(other))]) all.push({ found: `${one.name} ${one.id}`, group, title: one.name, side: one.context, on: mine(one), act: () => chooseModel(whose, from.choice, one.id) });
  }
  list.push(...(query ? best(S.menu, query, all) : all));
  if (query && !exact && !/\s/.test(query)) for (const from of ready(whose === "coder" ? "" : whose)) list.push({ group: "Use this ID", title: query, side: serviceName(from.choice).name, act: () => chooseModel(whose, from.choice, query) });
  if (whose === "bot" && inTalk() && !query) list.push(goes);
  list.push({ group: " ", icon: "gear", title: "Providers and keys", act: () => goSettings("models") });
  return list;
}

/** What a person can keep out of a session, below the lines that say where it goes. */
function goesItems() {
  const now = terms(), had = S.route.id && S.talk?.turns.length;
  return [{ title: "Leave out memory", note: "The bot does not see your notes in this session", on: now.no_notes, stays: true, act: () => setTerms({ no_notes: !now.no_notes }) },
    S.home.config.small_model && { title: "Titles from your first line", note: "For every bot, and no other model writes them", act: () => chooseModel("small", {}, "") },
    // Turning this on in the middle would take away what is there already.
    (!had || now.brief) && { title: "Keep nothing", note: "Gone when you leave it, and no notes are saved", on: now.brief, stays: true, act: () => setTerms({ brief: !now.brief }) }].filter(Boolean);
}
const GOES = { talk: "cpu", title: "pen", help: "arrow", file: "file", photo: "image", note: "note", web: "globe", key: "shield" };
const goesLines = () => h("div.goes", {}, S.goes.map((one) => h("div", { key: one.kind }, icon(GOES[one.kind], 14), h("span", {}, one.text, one.to && h("b", {}, one.to), one.rest))));

/** Who can do a coding job, in front of the models for that. */
const jobRows = () => { const [choice, model] = chosen("coder"), { rows = [] } = S.jobWorks ?? {}; return workRows(rows, model ? rows.find((one) => one.provider === choice.provider)?.id : "bloody", async (one) => { if (one.id === "bloody") chooseModel("coder", {}, ""); else if (await act("works", { bot: S.route.bot, text: one.id, choice: "jobs" })) { await loadHome(); chooseModel("coder", { provider: one.provider, base_url: "" }, "own"); } }, "Works with"); };
/** Who works in the new chats of the open bot. */
const firstItems = () => (S.works?.bot === S.route.bot ? workRows(S.works.rows, openBot().first?.maker, (one) => pickFirst(S.route.bot, one.id)) : []);
const setMode = (whose, mode) => { if (whose === "every") setting("approvals", mode); else if (whose === "draft") S.draft.approvals = mode; else saveBot(openBot().id, { approvals: mode }); };
function modeItems({ whose }) {
  const agent = whose === "bot" && agentOf();
  if (agent) return agent.modes.map((one) => ({ title: one.name, note: one.note, on: one.id === agent.mode.id, act: () => (mate(S.route.bot).agent ? saveBot(openBot().id, { agent_mode: one.id }) : tuneWorks({ mode: one.id })) }));
  const own = whose === "bot" ? openBot().approvals : whose === "draft" ? S.draft.approvals : S.home.config.approvals;
  const list = MODES.map((mode) => ({ title: approvalsName(mode), note: approvalsNote(mode), on: mode === own, act: () => setMode(whose, mode) }));
  if (whose !== "every") list.push({ title: "The same as every bot", note: `Now: ${approvalsName(S.home.config.approvals)}`, on: !own, act: () => setMode(whose, "") });
  return list;
}

const limitRows = (own, pick) => S.home.limits.map((one) => ({ title: one.title, note: one.note, on: one.name === own, act: () => pick(one.name) }));
export const limitsOf = (name) => S.home.limits.find((one) => one.name === name) ?? S.home.limits.find((one) => one.name === "normal");
function limitItems({ whose }) {
  if (whose === "job") { const { job } = S.edit, pick = (name) => { job.limits = name; render(); }; return [...limitRows(job.limits ?? "", pick), { title: "The same as its bot", note: `Now: ${limitsOf(configOf(openBot()).limits).title}`, on: !job.limits, act: () => pick("") }]; }
  if (whose === "every") return limitRows(S.home.config.limits, (name) => setting("limits", name));
  const bot = openBot(), pick = (name) => saveBot(bot.id, { limits: name });
  return [...limitRows(bot.limits, pick), { title: "The same as every bot", note: `Now: ${limitsOf(S.home.config.limits).title}`, on: !bot.limits, act: () => pick("") },
    ...S.home.day_limits.map((one) => ({ group: "All its tasks together", icon: "clock", title: one.title, on: bot.day_tokens === one.tokens, act: () => saveBot(bot.id, { day_tokens: one.tokens }) }))];
}

export const callsOf = (name) => S.home.calls.find((one) => one.name === (name || "brief"));
/** A session can be a goal, which lasts until something is finished. */
function goalItems(bot, id) {
  const { state } = goalOf(id)?.goal ?? {};
  if (!state || state === "offered") return [{ icon: "flag", title: "Keep it as a goal", act: () => { S.drawer = false; writeGoal(bot, id); } }];
  return [state !== "done" && { icon: "flag", title: "Change the goal", act: () => { S.drawer = false; writeGoal(bot, id); } }, { icon: "flag", title: "No goal any more", act: () => dropGoal(bot, id) }].filter(Boolean);
}
const browserNow = (bot) => S.home.browsers.find((one) => one.name === (bot.browser || "ask"));
/** What a bot may do in a browser of its own: the note and the name of it. */
export const browserOf = (bot) => { const now = browserNow(bot); return now && [now.note + (bot.forgets && now.name !== "off" ? ", and forgets everything after each task" : ""), now.title]; };
const browserItems = () => {
  const bot = openBot();
  return [...S.home.browsers.map((one) => ({ title: one.title, note: one.note, on: one === browserNow(bot), act: () => saveBot(bot.id, { browser: one.name }) })),
    { group: " ", title: "Forget everything after each task", note: "No logins, no cookies, nothing of the page stays", on: bot.forgets, act: () => saveBot(bot.id, { forgets: !bot.forgets }) }];
};
const capItems = () => [...S.bot.caps.map((n) => ({ title: `Up to ${n} times a day`, on: capOf(S.edit) === n, act: () => { S.edit.cap = n; render(); } })),
  { title: "Ask me each time", on: capOf(S.edit) === 0, act: () => { S.edit.cap = 0; render(); } }];
const callItems = () => S.home.calls.map((one) => ({ title: one.title, note: one.note, on: one.name === (openBot().calls || "brief"), act: () => saveBot(openBot().id, { calls: one.name }) }));

const setFolder = (whose, path) => { if (agentOf() && path && whose !== "job") { if (whose === "bot") act("agent-folder", { bot: S.route.bot, text: path }).then((done) => done && saveBot(openBot().id, { folder: path })); else setAgentFolder(path); } else if (whose === "job") { S.edit.job.folder = path; render(); } else if (whose === "bot") saveBot(openBot().id, { folder: path }); else { S.folder = path; render(); } };
/** Asks where the next session works. */
export const pickHere = () => askFolder(S.folder, (path) => setFolder("", path));
function folderItems({ whose }) {
  const now = (whose === "job" ? S.edit?.job?.folder ?? "" : whose === "bot" ? openBot().folder : S.folder).replaceAll("\\", "/"), list = [];
  if (whose === "job") list.push({ title: "Its usual folder", note: `Now: ${openBot().folder || "the last one that you used"}`, on: !now, act: () => setFolder(whose, "") });
  if (whose === "bot") list.push({ title: "The last one", side: "Whatever you used before", on: !now, act: () => setFolder(whose, "") });
  for (const path of folders()) list.push({ icon: "folder", title: folderName(path), side: path, on: path.toLowerCase() === now.toLowerCase(), act: () => setFolder(whose, path) });
  list.push({ group: " ", icon: "plus", title: "Another folder", act: () => askFolder(now || S.folder, (path) => setFolder(whose, path)) });
  return list;
}

function alwaysItems({ ask }) {
  const q = ask.question, until = "Until you close Bloody";
  if (q.kind === "change") return [{ title: "Every change, in this session", side: until, act: () => decide(ask.id, "changes") }];
  const list = [{ title: "This command, in this session", act: () => decide(ask.id, "command") }], like = S.talk?.asks[0]?.id === ask.id ? S.talk.like : "";
  if (like) list.push({ title: `Commands like this, in ${folderName(q.folder)}`, side: `${like} …`, act: () => decide(ask.id, "like") });
  list.push({ title: "Every command, in this session", side: until, act: () => decide(ask.id, "commands") });
  return list;
}

function changeRule(at, change) { saveRules(S.settings.rules.map((rule, i) => (i === at ? { ...rule, ...change } : rule))); }

const ITEMS = {
  model: modelItems, first: firstItems, goes: goesItems, mode: modeItems, limits: limitItems, cap: capItems, calls: callItems, browser: browserItems, folder: folderItems, always: alwaysItems, tool: toolItems, whose: whoseItems, only: onlyItems,
  mention: ({ list, from, asks }) => asks ? list.map((one) => ({ id: one.id, title: one.name, note: one.note, aside: true, act: () => request(one, from) })) : list.map(({ bot }) => ({ title: bot.name, note: bot.job, shape: bot.shape, aside: true, act: () => name(bot, from) })),
  session: ({ id, bot }) => [
    phone() && S.route.id === id && { icon: "cpu", title: "Model", side: agentOf()?.model ?? modelName(configOf(openBot()), configOf(openBot()).model), stays: true, act: () => { seeWorks("bot"); S.menu = { ...S.menu, kind: "model", whose: "bot", at: -1, search: "" }; wantAllModels(); } },
    phone() && S.route.id === id && { icon: "shield", title: "Permissions", side: agentOf()?.mode.name ?? approvalsName(configOf(openBot()).approvals), stays: true, act: () => { S.menu = { ...S.menu, kind: "mode", whose: "bot", at: -1 }; } },
    S.route.id === id && S.route.page === "talk" && { icon: "search", title: "Find in it", act: () => { S.drawer = false; findHere(); } },
    { icon: "pen", title: "Rename", act: () => { S.edit = { kind: "rename", id, bot, text: info(id)?.title ?? "" }; S.drawer = phone() ? false : S.drawer; } }, ...(agentOf(bot) || worksIn(id) ? [] : goalItems(bot, id)), { icon: "bin", title: "Delete", act: () => deleteSession(bot, id) }].filter(Boolean),
  bot: ({ id }) => [!(S.route.page === "bot" && S.route.bot === id) && { icon: "gear", title: "Manage", act: () => goPage(id) }, { icon: "copy", title: "Copy", act: () => copyBot(id) }, id !== "bloody" && { icon: "bin", title: "Delete", act: () => deleteBot(id) }].filter(Boolean),
  skills: () => {
    const bot = openBot();
    return (S.bot?.skills ?? []).map((skill) => { const on = !bot.skills_off.includes(skill.name); return { title: skill.title, note: skill.description, on, stays: true, act: () => { const { menu } = S; saveBot(bot.id, { skills_off: on ? [...bot.skills_off, skill.name] : bot.skills_off.filter((one) => one !== skill.name) }); S.menu = menu; } }; });
  },
  plug: whoItems,
  made: madeItems,
  keep: keepItems,
  days: () => [...DAYS, ["once", "Once"], ...(S.edit?.job?.every ? [["other", S.edit.when]] : [])].map(([id, title]) => ({ title, on: S.edit?.job?.days === id, act: () => { const { job } = S.edit; job.days = id; if (id === "once") job.day ||= dayAfter(1); } })),
  letters: ({ file, list }) => list.map((one) => ({ title: one.sample, side: one.letters, on: file.charset === one.charset, act: () => readAs(file, one.charset) })),
  later: ({ turn }) => (S.talk?.later ?? []).map((day) => ({ title: day.title, side: day.when, act: () => remind({ session: S.route.id, turn, kind: "reminder", title: S.talk.title, day: day.day }) })),
  place: ({ place }) => (agentOf() ? [["look", "Look", "Reads what is in there"]] : [["look", "Look", "Reads what is in there. Any change asks you first"], ["change", "Look and change", "Changes follow the permissions of this bot"]]).map(([id, title, note]) => ({ title, note, on: place.change === (id === "change"), act: () => setPlace(place.folder, id) }))
    .concat(S.bot?.far_side && !agentOf() ? [{ group: "Errands", title: "Open for errands", note: `${S.bot.far_side} reads there without asking you`, on: place.far, act: () => setPlace(place.folder, place.far ? "near" : "far") }] : [])
    .concat({ group: " ", icon: "x", title: "Remove from the list", act: () => dropPlace(place) }),
  seek: () => S.bot.searches.map(({ name, title, note }) => ({ title, note, on: (openBot().search ?? "") === name, act: () => saveBot(S.route.bot, { search: name }) })),
  instead: () => S.settings.insteads.map(({ name, title, note }) => ({ title, note, on: S.settings.search.instead === name, act: () => settleSearch("instead", name) })),
  list: ({ list }) => list(),
  hub: ({ id }) => Object.entries(HUB).map(([choice, [title, note]]) => ({ title, note, on: (mate(id).bot.github || "look") === choice, act: () => saveBot(id, { github: choice }) })),
  "rule-action": ({ index }) => {
    const now = S.settings.rules[index]?.off ? "off" : S.settings.rules[index]?.action, site = S.settings.rules[index]?.kind === "site";
    return [["allow", "Allow", site ? "Opens without a question" : "Runs without a question"], ["ask", "Ask", "Asks every time, whatever the bot may do"], ["never", "Never", site ? "No bot can open it" : "No bot can run it"], ["off", "Off", "Stays in the list and decides nothing"]].map(([id, title, note]) => ({ title, note, on: now === id, act: () => changeRule(index, id === "off" ? { off: true } : { action: id, off: false }) }))
      .concat({ group: " ", icon: "bin", title: "Delete this rule", act: () => saveRules(S.settings.rules.filter((_, i) => i !== index)) });
  },
  "rule-folder": ({ index }) => {
    const now = S.settings.rules[index]?.folder ?? "";
    return [{ title: "Every folder", on: !now, act: () => changeRule(index, { folder: "" }) }, ...folders().map((path) => ({ icon: "folder", title: folderName(path), side: path, on: path === now, act: () => changeRule(index, { folder: path }) }))];
  },
};
const WIDTH = { first: 340, list: 340, cap: 360, model: 340, goes: 420, mode: 456, limits: 456, calls: 480, browser: 420, folder: 420, always: 480, skills: 420, place: 380, hub: 360, seek: 360, instead: 400, tool: 380, whose: 260, "rule-action": 360, "rule-folder": 380, mention: 340, later: 300, keep: 340, letters: 460, days: 180, session: 190, bot: 190 };
const TITLE = { first: "New chats work with", cap: "How often it may use the plan", model: "Model", goes: "Where this goes", mode: "Permissions", limits: "Limits", calls: "Background notifications", browser: "What it may do in its browser", folder: "Works in", always: "Always allow", skills: "Skills", days: "When", later: "Come back to this", keep: "Keep for next time", made: "Who gets it", plug: "Who gets it", letters: "Which line looks right?", place: "What it may do there", hub: "What it may do on GitHub", seek: "Looks things up with", instead: "If it does not answer", tool: "What a bot may do with it", whose: "Whose choices", "rule-action": "What happens", "rule-folder": "Where it counts" };
const TALL = new Set(["calls", "browser", "mode", "limits", "goes", "skills", "place", "hub", "seek", "instead", "tool", "rule-action"]);

const items = () => ITEMS[S.menu.kind]?.(S.menu) ?? [];

// ---------- How they look

/** The part that was searched for stands out. */
function marked(text, query) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  return at < 0 ? text : [text.slice(0, at), h("strong", {}, text.slice(at, at + query.length)), text.slice(at + query.length)];
}

function itemList(list, at, query, tall, choose) {
  let group = "";
  return list.map((item, i) => {
    const title = item.group && item.group !== group ? (item.group === " " ? h("hr", { key: "cut" }) : h("div.group", { key: `g-${item.group}` }, item.group)) : undefined;
    group = item.group ?? group;
    const high = (tall && !item.icon) || (S.menu?.kind === "list" && item.note) || (phone() && S.menu?.kind === "always" && item.side);
    return [title, h("button", { key: `${item.group ?? ""}-${item.id ?? item.title}-${item.side ?? ""}`, type: "button", class: `item ${i === at ? "lit" : ""} ${high ? "tall" : ""} ${item.group === " " ? "last" : ""} ${item.icon ? "" : "strong"} ${item.wide ? "wide" : ""} ${item.session ? "found" : ""} ${item.dim ? "dim" : ""}`, "aria-current": item.on ? "true" : undefined, tabindex: "-1", ref: i === at ? (node) => { if (node.wasLit !== at) { node.wasLit = at; node.scrollIntoView({ block: "nearest" }); } } : (node) => { node.wasLit = undefined; }, onpointermove: () => { const open = S.menu ?? S.palette; if (open && open.at !== i) { open.at = i; render(); } }, onmousedown: (event) => event.preventDefault(), onclick: () => choose(item) },
      item.shape ? face(item.shape, 22) : item.icon && icon(item.icon, 16),
      high ? h("span.both", {}, h("span.title", {}, item.title), h("span.note", {}, item.note ?? item.side)) : [h("span.title.cut", {}, item.spans ? ["“", item.spans.map((one) => (one.kind ? h("strong", {}, one.text) : one.text)), "”"] : marked(item.title, query)), item.note ? h("span.note.cut", {}, item.note) : h("span.grow"), item.side && h("span.side.cut", {}, item.side)],
      item.on && icon("check", 15))];
  });
}

/** Puts a menu next to what opened it, inside the window. */
function place(node) {
  const { anchor, kind } = S.menu ?? {};
  if (!anchor || phone() && kind !== "mention") { node.style.cssText = ""; return; }
  const box = anchor.isConnected ? anchor.getBoundingClientRect() : node.last;
  if (!box) return;
  node.last = box;
  const wide = Math.min(kind === "days" && S.edit?.job?.every ? 320 : WIDTH[kind] ?? 300, S.wide - 24), above = box.top - 20, below = S.high - box.bottom - 20;
  node.style.width = `${wide}px`;
  node.style.maxHeight = "520px";
  const want = Math.min(node.scrollHeight + [...node.children].reduce((n, kid) => n + kid.scrollHeight - kid.clientHeight, 0), 520);
  const up = (below < Math.min(want, 420) && above > below) || (kind === "mention" && S.route.id && above > want);
  let left = box.left + wide > S.wide - 12 || kind === "always" ? box.right - wide : box.left;
  left = Math.min(Math.max(left, 12), S.wide - wide - 12);
  node.style.maxHeight = `${Math.min(520, up ? above : below)}px`;
  node.style.left = `${left}px`;
  node.style.top = up ? "auto" : `${box.bottom + 8}px`;
  node.style.bottom = up ? `${S.high - box.top + 8}px` : "auto";
  node.dataset.up = up;
}

export function menu() {
  if (!S.menu) return undefined;
  const { kind } = S.menu, list = items(), sheet = phone() && kind !== "mention";
  if (!list.length) return undefined;
  const scoped = S.menu.whose === "bot" && (kind === "model" || kind === "mode"), agent = S.menu.whose === "bot" && agentOf(), usage = kind !== "model" ? [] : agent ? agent.usage : catalogOf(configOf(openBot())).usage;
  return h("div.over-all", { key: "menu", class: `${sheet ? "sheet" : ""} ${kind === "mention" ? "through" : ""}` },
    kind !== "mention" && h("div.veil", { class: sheet ? "dim" : "", onclick: close, oncontextmenu: (event) => { event.preventDefault(); close(); } }),
    h("div.menu", { key: `menu-${kind}`, role: "menu", "aria-label": S.menu.title ?? TITLE[kind] ?? "Menu", "aria-describedby": scoped ? "menu-scope" : undefined, ref: (node) => { place(node); requestAnimationFrame(() => { if (node.isConnected && S.menu) place(node); }); } },
      sheet && h("div.grip", {}, h("b", {}, S.menu.title ?? TITLE[kind] ?? (kind === "bot" ? bots().find((row) => row.bot.id === S.menu.id)?.bot.name : info(S.menu.id)?.title) ?? "")),
      scoped && !list.some((one) => one.group?.startsWith("Model, for all")) && h("p.scope.cut", { id: "menu-scope" }, chatAgent() ? "Only for this chat" : `For all of ${openBot().name}’s sessions`),
      kind === "model" && h("label.find", {}, icon("search", 16), h("input", { value: S.menu.search, placeholder: `Search ${agent ? agent.models.length - 1 : countModels(S.menu.whose)} models`, "aria-label": "Search models", "aria-describedby": scoped ? "menu-scope" : undefined, autocomplete: "off", ref: phone() ? undefined : focused, oninput: (event) => { S.menu.search = event.target.value; S.menu.at = event.target.value ? 0 : -1; render(); } })),
      kind === "goes" && !sheet && h("b.about", {}, TITLE.goes), kind === "goes" && goesLines(),
      h("div.list", {}, itemList(list, S.menu.at, kind === "model" ? S.menu.search.trim() : "", TALL.has(kind), take)),
      usage.length > 0 && h("div.usage", {}, usage.map(usageBar))));
}

export const usageBar = (bar) => h("div.usage-bar", {}, h("div", {}, h("span.grow.cut", {}, bar.label), h("b", {}, `${bar.percent}%`)), h("span.track", {}, h("i", { class: bar.percent >= 90 ? "full" : "", style: `width: ${Math.max(Math.min(bar.percent, 100), 2)}%` })), bar.resets_ms > Date.now() && h("small", {}, `Resets ${momentWords(bar.resets_ms)}`));
/** "at 15:40" for today, or "on Friday at 15:40". */
export const momentWords = (ms) => { const at = new Date(ms), clock = `at ${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`; return at.toDateString() === new Date().toDateString() ? clock : `on ${at.toLocaleDateString("en", { weekday: "long" })} ${clock}`; };

// ---------- The search over everything

function paletteItems() {
  const query = S.palette.text.trim(), bot = openBot(), dark = document.documentElement.dataset.theme === "dark";
  const sessions = bots().flatMap((row) => row.sessions.filter((one) => !inChat(one.id) || one.id === chat().session).map((one) => ({ one, bot: row.bot }))).sort((a, b) => b.one.updated_ms - a.one.updated_ms)
    .map(({ one, bot: whose }) => { const turn = turnOf(one.id); return { found: one.title, group: query ? "Sessions" : "Recent", id: one.id, icon: "note", title: one.title, note: whose.name, session: true, side: turn ? (turn.asks ? "Asks" : "Running") : ago(one.updated_ms), act: () => goSession(whose.id, one.id) }; });
  const mode = hasModel() && S.home ? configOf(bot).approvals : "ask", todo = [
    { icon: "check", title: "Waiting on you", side: matters().length ? String(matters().length) : "", act: goWaiting }, chat() && { icon: "note", title: "Chat with your assistant", act: goChat }, { icon: "plus", title: "New session", side: phone() ? "" : `${ALT} N`, act: fresh }, S.home?.paused ? { icon: "right", title: "Resume all bots", act: () => pauseAll(false) } : { icon: "clock", title: "Pause all bots", note: S.running.length ? `${S.running.length} ${S.running.length === 1 ? "works" : "work"}` : "", act: () => pauseAll(true) }, { icon: "plus", title: "New bot", act: newBot },
    S.route.page === "talk" && S.route.id && { icon: "search", title: "Find in this session", side: phone() ? "" : `${CTRL} F`, act: findHere },
    S.route.id && !agentOf() && goalOf(S.route.id)?.goal.state !== "done" && { icon: "flag", title: ["open", "aside"].includes(goalOf(S.route.id)?.goal.state) ? "Change the goal" : "Keep this as a goal", act: () => writeGoal(S.route.bot, S.route.id) },
    S.route.id && S.talk?.changed.length && { icon: "file", title: "See this session’s changes", act: () => { S.farJob = ""; S.showChanges = true; loadChanges(); } },
    { icon: "gear", title: `Manage ${bot.name}`, act: () => goPage(bot.id) },
    !agentOf() && mode !== "auto" && { icon: "shield", title: `Never ask in ${bot.name}’s sessions`, act: () => setMode("bot", "auto") }, !agentOf() && mode !== "ask" && { icon: "shield", title: `Ask first in ${bot.name}’s sessions`, act: () => setMode("bot", "ask") },
    { icon: "sun", title: dark ? "Use the light look" : "Use the dark look", act: () => setting("theme", dark ? "light" : "dark") },
    { icon: "link", title: "What your bots can use", act: () => goSettings("connections") },
    ...tabs().map(([tab, sign, title]) => ({ icon: sign, title: `Settings, ${title.toLowerCase()}`, act: () => goSettings(tab) })),
  ];
  const does = todo.filter(Boolean).map((item) => ({ found: item.title, group: "Do", ...item }));
  if (!query) return [...sessions.slice(0, 6), ...does.slice(0, 4)];
  const who = bots().map(({ bot: one }) => ({ found: `${one.name} ${one.job}`, group: "Bots", id: one.id, shape: one.shape, title: one.name, note: one.job, act: () => goBot(one.id) }));
  const asks = S.home.actions.map((one) => ({ found: one.name, group: "Quick actions", id: one.id, icon: "right", title: one.name, note: one.note, side: one.plugin, act: () => { if (S.route.page !== "talk") fresh(); request(one); } }));
  // One line for each session is enough to find it.
  // A guess from scattered letters helps only if the word was not said anywhere.
  const guess = S.palette.hits.length + S.palette.notes.length + (S.palette.memory ?? []).length > 0;
  let said = query.length > 1 ? S.palette.hits.slice(0, 5).map((hit) => ({ group: "In your sessions", id: hit.session, icon: "search", title: `“${hit.text}”`, spans: hit.spans, note: `${info(hit.session)?.title ?? hit.title}, ${mate(hit.bot).bot.name}`, side: info(hit.session) && ago(info(hit.session).updated_ms), wide: true, act: () => goFound(hit, query) })) : [], count = 0;
  if (query.length > 1) said.push(...(S.palette.memory ?? []).map((hit) => ({ group: "In memory", id: hit.text, icon: "note", title: `“${hit.text}”`, spans: hit.spans, note: hit.bot ? `${mate(hit.bot).bot.name}’s memory` : "Shared memory", wide: true, act: () => goMemory(hit) })));
  if (query.length > 1) said.push(...S.palette.notes.map((hit) => ({ group: "In your notes", id: hit.to, icon: "file", title: `“${hit.text}”`, spans: hit.spans, note: hit.part, side: hit.name.length > 30 ? `${hit.name.slice(0, 30)}…` : hit.name, wide: true, act: () => openSource(hit.to, hit) })));
  const goals = bots().flatMap((row) => (row.goals ?? []).filter(({ goal }) => goal.state === "open" && info(goal.session)?.title !== goal.title).map(({ goal }) => ({ found: goal.title, group: "Sessions", id: `goal-${goal.session}`, icon: "flag", title: goal.title, note: row.bot.name, side: ago(info(goal.session)?.updated_ms ?? goal.made_ms), act: () => goSession(row.bot.id, goal.session) })));
  const list = [];
  for (const item of best(S.palette, query, [...sessions, ...goals, ...who, ...asks, ...does])) {
    if (guess && item.fit.far > 4) continue;
    // What was said comes before what can be done, unless that is what was typed.
    if (item.group === "Do" && item.fit.far > 3 && !list.some((one) => one.group === "Do")) { list.push(...said); said = []; }
    if (item.group !== "Sessions" || count++ < 6) list.push(item);
  }
  return [...list, ...said];
}
export function newBot() { S.drawer = false; S.palette = S.menu = undefined; S.draft = S.putBy ?? { name: "", shape: "twin", soul: "", job: "", provider: "", base_url: "", model: "", approvals: "" }; if (!S.settings) wantAllModels(); render(); }

const pick = (item) => { S.palette = undefined; S.drawer = false; item.act(); render(); };
export function palette() {
  if (!S.palette) return undefined;
  const list = paletteItems(), query = S.palette.text.trim();
  return h("div.over-all.top", { key: "palette" }, h("div.veil.dim", { onclick: () => { S.palette = undefined; render(); } }),
    h("div.palette", { role: "dialog", "aria-label": "Search" },
      h("label.find", {}, icon("search", 18), h("input", { value: S.palette.text, placeholder: "Search sessions, memory, notes and commands", "aria-label": "Search", autocomplete: "off", ref: focused, oninput: (event) => search(event.target.value) }), phone() ? small("Close", () => { S.palette = undefined; render(); }) : h("kbd", {}, "Esc")),
      h("hr"), list.length ? h("div.list", {}, itemList(list, S.palette.at, query, false, pick)) : h("p.none", {}, S.palette.seeks ? "Looking through your sessions and notes" : `Nothing found for “${query}”`)));
}

// ---------- Choosing a folder on the computer that Bloody runs on

export function askFolder(path, done, why = "Work in this folder") { S.ask = { path: path || "", names: [], done, why }; S.toast = undefined; look(S.ask.path); }
async function look(path) {
  const open = S.ask;
  open.path = path; open.names = []; open.typed = false; open.loading = true; open.problem = "";
  render();
  const found = await act("folders", { text: path });
  if (S.ask !== open) return;
  open.loading = false;
  // A server has no folders but its own, and sends those instead of any other.
  if (found) { open.path = S.home.server ? found.text : found.text || path; open.names = found.left; } else { open.problem = "That folder cannot be read."; S.toast = undefined; }
  render();
  // The end of the path says where one is.
  requestAnimationFrame(() => { const input = document.querySelector(".folders .field"); if (input && !open.typed) { input.scrollLeft = input.scrollWidth; if (document.activeElement === input) input.setSelectionRange(open.path.length, open.path.length); } });
}
const within = (path, more) => !path ? more : `${path.replace(/\/+$/, "")}/${more}`;
export function folderDialog() {
  const open = S.ask;
  if (!open) return undefined;
  const up = open.path.replace(/\/+$/, "").split("/").slice(0, -1).join("/"), shut = () => { S.ask = undefined; render(); };
  return h("div.over-all.top", { key: "folders" }, h("div.veil.dim", { onclick: shut }),
    h("div.dialog.folders", { role: "dialog", "aria-label": open.why }, h("h2", {}, open.why),
      h("form", { onsubmit: (event) => { event.preventDefault(); look(open.path.trim().replaceAll("\\", "/")); } }, h("input.field", { value: open.path, "aria-label": "Folder", spellcheck: "false", autocomplete: "off", autocapitalize: "off", ref: phone() ? undefined : focused, oninput: (event) => { open.path = event.target.value; open.names = []; open.typed = true; render(); } })),
      h("div.list", {}, open.loading ? h("p.none", {}, "Looking") : open.problem ? h("p.none.bad", {}, open.problem) : [
        (up || (S.home.server && open.path)) && h("button.item", { key: "..", type: "button", onclick: () => look(S.home.server || up.includes("/") ? up : `${up}/`) }, icon("up", 16), h("span.title", {}, "The folder above")),
        open.names.map((one) => h("button.item", { key: one, type: "button", onclick: () => look(within(open.path, one)) }, icon("folder", 16), h("span.title.cut", {}, open.path || !S.home.server ? one : folderName(one)), !open.path && S.home.server && h("span.note.cut", {}, one), h("span.grow"), icon("right", 14))),
        !open.names.length && h("p.none", {}, open.typed ? "Press Enter to look into it" : S.home.server && !open.path ? "Your server opens no folder yet. Name them where you start it" : "No folders in here")]),
      h("div.acts", {}, h("span.grow"), small("Cancel", shut), open.path && small(`Use ${folderName(open.path) || "it"}`, () => { const { done } = open, path = open.path.trim().replaceAll("\\", "/").replace(/(?<!:)\/+$/, ""); S.ask = undefined; done(path); render(); }, true))));
}

// ---------- The keyboard works in every list

document.addEventListener("keydown", (event) => {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  const open = S.palette ?? (S.menu && S.menu.kind !== "mention" ? S.menu : undefined);
  if (!open) return;
  const list = S.palette ? paletteItems() : items(), n = list.length;
  if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Tab") { event.preventDefault(); open.at = (event.key === "ArrowUp" || event.shiftKey ? (open.at < 0 ? n : open.at) + n - 1 : open.at + 1) % n; }
  else if (event.key === "Enter" && (list[open.at] || S.menu?.search)) {
    event.preventDefault(); event.stopPropagation();
    // The list on the screen may still be the one for the letters before.
    if (open.wants !== open.has) { open.ranking.then(() => { if (S.palette === open || S.menu === open) { const now = S.palette ? paletteItems() : items(); if (now.length) (S.palette ? pick : take)(now[Math.max(open.at, 0)] ?? now[0]); } }); return; }
    (S.palette ? pick : take)(list[Math.max(open.at, 0)]); return;
  }
  else return;
  event.stopPropagation();
  render();
}, true);
