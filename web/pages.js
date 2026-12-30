// The frame of the page: the bots and their sessions, the page of a bot, the settings, the first start, and messages.
import { ALT, CTRL, ago, agoWords, area, button, count, dayName, drips, face, focused, folderName, h, icon, iconButton, lasts, SHAPE_NAMES, small, toggle } from "/kit.js";
import { undo, yours, shadesOf, skinFor, capOf, mayUse, checkPlans, tendPlan, pauseAll, showSide, bringGone, dropGone, hideSide, docked, S, act, bots, call, catalogOf, chooseModel, closeDraft, complain, chat, inChat, chooseAssistant, saveBrief, briefNow, sessionsOf, configOf, connect, copyText, deleteJob, deleteSkill, settleCheaper, disconnect, farTime, fitting, forget, fresh, go, goBot, goPage, goSession, goSettings, goWaiting, hasDraft, hasModel, hasRule, info, isUnseen, jobOf, keptName, loadBot, loadHome, loadSettings, makeBot, mate, modelName, moodOf, openBot, phone, rename, render, rewind, saveBot, saveJob, saveNote, saveRules, serviceOf, setPlace, setting, showProvider, shutToast, takeOffer, saveFold, tell, tryCommand, turnOf, turnPage, unlock, thatPlace } from "/app.js";
import { hubCard } from "/hub.js";
import { eventsPage, lookCard, openRule, ruleLines } from "/events.js";
import { inbox, inboxRow } from "/inbox.js";
import { DAYS, HUB, hubNote, TABS, tabs, askFolder, browserOf, chosen, countModels, dayAfter, folderDialog, callsOf, limitsOf, menu, newBot, openMenu, palette, usageBar } from "/menus.js";
import { goTools, serverCards, sourceCard, toolsLine } from "/servers.js";
import { copiesPage, moverLine } from "/copies.js";
import { projectsPage, pullDialog } from "/coding.js";
import { actionCards, actionDialog } from "/making.js";
import { OFF, isOff, offRow, partCards, searches } from "/plugins.js";
import { addedCards } from "/adding.js";
import { alertRows } from "/alerts.js";
import { askCard, serverPage } from "/far.js";
import { shownDialog } from "/shown.js";
import { MODES, approvalsName, approvalsNote, chatRow, chip, flagLine, helps, passages, phoneBotStart, phoneHome, session, start } from "/talk.js";

const search = () => { S.drawer = false; S.palette = { text: "", at: 0, hits: [], notes: [] }; render(); };
const enter = (act) => (event) => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); act(); } };
const field = (props) => h("input.field", { autocomplete: "off", spellcheck: "false", ...props });

// ---------- The sidebar

/** Brings the open bot, or the open page of the settings, into view when another one opens. Only this list scrolls. */
function showOpen(list, fresh) {
  // A new list has no height before it stands on the page.
  if (fresh) { requestAnimationFrame(() => list.isConnected && showOpen(list)); return; }
  const key = `${S.route.bot} ${S.route.tab ?? ""} ${bots().length} ${list.clientHeight}`, row = list.querySelector(".on");
  if (list.shown === key || !row || !list.clientHeight) return;
  list.shown = key;
  const above = row.getBoundingClientRect().top - list.getBoundingClientRect().top, below = above + row.offsetHeight - list.clientHeight;
  // The first line comes with the heading over it.
  if (row.contains(list.querySelector("button"))) list.scrollTop = 0; else if (above < 0) list.scrollTop += above; else if (below > 0) list.scrollTop += below;
}
function botRow(row) {
  const { bot, sessions } = row, on = bot.id === S.route.bot && !inChat() && S.route.page !== "settings" && S.route.page !== "waiting", mood = moodOf(row), turn = S.running.find((one) => one.bot === bot.id), more = (event) => openMenu(event, { kind: "bot", id: bot.id });
  return h("div.row.bot-row", { key: bot.id, class: on ? "on" : "", oncontextmenu: more }, button({ class: "open", "aria-current": on ? "true" : undefined, onclick: () => goBot(bot.id) }, face(bot.shape, 30, mood), h("span.about", {}, h("b.cut", {}, bot.name), bot.job && h("span.cut", {}, bot.job)), h("small", { class: mood === "asks" ? "asks" : "" }, mood === "asks" ? "Asks" : turn ? lasts(turn.began_ms) : sessions[0] && ago(sessions[0].updated_ms))),
    button({ class: "sign more", "aria-label": `More about ${bot.name}`, title: `More about ${bot.name}`, onclick: more }, icon("dots", 16)));
}

function sessionRow(one, bot) {
  if (S.edit?.kind === "rename" && S.edit.id === one.id) return field({ key: `${one.id}-name`, class: "renames", value: S.edit.text, "aria-label": "Name of the session", ref: focused, oninput: (event) => { S.edit.text = event.target.value; }, onkeydown: enter(() => rename(bot, one.id, S.edit.text)), onblur: () => { if (S.edit?.id === one.id) rename(bot, one.id, S.edit.text); } });
  const on = one.id === S.route.id && S.route.page === "talk", turn = turnOf(one.id), waits = S.home.waiting.includes(one.id), unseen = isUnseen(one.id), more = (event) => openMenu(event, { kind: "session", id: one.id, bot });
  return h("div.row.session-row", { key: one.id, class: `${on ? "on" : ""} ${unseen ? "unseen" : ""}`, oncontextmenu: more }, button({ class: "open", "aria-current": on ? "true" : undefined, onclick: () => goSession(bot, one.id) }, h("span.cut.grow", { title: one.title }, one.title), (turn || unseen) && h("i.dot", { class: turn ? "" : "quiet" }), h("small", { class: turn?.asks ? "asks" : "" }, turn ? (turn.asks ? "Asks" : lasts(turn.began_ms)) : waits ? "Waiting" : !on && hasDraft(bot, one.id) ? "Draft" : ago(one.updated_ms))),
    button({ class: "sign more", "aria-label": "Rename or delete", title: "Rename or delete", onclick: more }, icon("dots", 15)));
}

function sidebar() {
  const row = mate(S.route.bot);
  return h("nav.sidebar", { key: "side", "aria-label": "Bots and sessions" },
    h("div.side-head", {}, phone() ? button({ class: "name", onclick: () => go("/") }, "Bloody") : h("span.name", {}, "Bloody"), h("span.grow"), iconButton("search", `Search, ${CTRL} K`, search), phone() ? iconButton("x", "Close", () => { S.drawer = false; render(); }) : iconButton("side", `Hide the sidebar, ${CTRL} B`, hideSide)),
    inboxRow(goWaiting), chatRow(),
    h("div.group", {}, h("span.grow", {}, S.home.paused ? "Bots, paused" : "Bots"), S.home.paused > 0 && button({ class: "small resume", onclick: () => pauseAll(false) }, "Resume"), iconButton("plus", "New bot", newBot, 15)),
    h("div.bots", { ref: showOpen }, bots().map(botRow)),
    h("div.group.second", {}, h("span.cut.grow", {}, `${row.bot.name}’s sessions`), button({ class: "word", "aria-label": `Manage ${row.bot.name}`, onclick: () => goPage(row.bot.id) }, "Manage")),
    button({ class: "row-item", onclick: () => { S.drawer = false; fresh(); } }, icon("plus", 16), h("span.grow", {}, "New session"), !phone() && h("kbd", {}, `${ALT} N`)),
    h("div.sessions", {}, helps(row.bot.id).map(([turn, owner, about]) => h("div.row.session-row", { key: `help-${turn.session}` }, button({ class: "open", title: about, onclick: () => goSession(owner.id, turn.session) }, h("span.cut.grow", {}, `For ${owner.name}`), h("i.dot"), h("small", { class: turn.asks ? "asks" : "" }, turn.asks ? "Asks" : lasts(turn.began_ms))))),
      sessionsOf(row).length || helps(row.bot.id).length ? sessionsOf(row).map((one) => sessionRow(one, row.bot.id)) : h("p", {}, "Nothing yet")),
    button({ class: `row-item ${S.route.page === "settings" ? "on" : ""}`, onclick: () => goSettings() }, icon("gear", 16), "Settings"));
}

// ---------- Parts of the pages with choices

const title = (name, note) => h("header.page-title", {}, h("h1", {}, name), note && h("p", {}, note));
const label = (name, ...acts) => h("div.group-label", {}, h("h2", {}, name), acts);
const word = (name, sign, act) => button({ class: "word-button", onclick: act }, sign && icon(sign, 14), name);
const row = (name, note, control, more = "") => h("div.setting", { class: more }, h("div.about", {}, h("b", {}, name), h("span", {}, note)), control);
const picker = (text, open, more = "") => button({ class: `picker ${more}`, onclick: open }, h("span.cut", {}, text), icon("down", 13));
const segments = (name, all, now, choose) => h("div.segments", { role: "radiogroup", "aria-label": name }, all.map(([id, text]) => button({ role: "radio", "aria-checked": String(id === now), onclick: () => choose(id) }, text)));
const shapes = (now, choose, size) => h("div.shapes", { role: "radiogroup", "aria-label": "Shape", class: size }, SHAPE_NAMES.map((shape) => button({ role: "radio", "aria-checked": String(shape === now), "aria-label": `Shape ${shape}`, onclick: () => choose(shape) }, face(shape, size === "eight" ? 36 : 29, "idle", shape === now ? "" : "dull"))));

const sought = (text) => S.sought?.text === text && S.sought.at === location.hash;
function notes(book, list, empty) {
  const edit = S.edit?.kind === "note" && S.edit.book === book ? S.edit : undefined;
  const open = (old = "") => { S.edit = { kind: "note", book, old, text: old }; render(); }, shut = () => { S.edit = undefined; render(); };
  const form = () => h("div.edit-line", { key: "edit" }, area({ class: "plain", value: edit.text, placeholder: "One fact, in one sentence", "aria-label": "Note", ref: focused, oninput: (event) => { edit.text = event.target.value.replaceAll("\n", " "); render(); }, onkeydown: enter(() => saveNote(book, edit.old, edit.text)) }), small("Save", () => saveNote(book, edit.old, edit.text), true), iconButton("x", "Do not save", shut, 14));
  return { open, card: h("div.card", {}, !list.length && !(edit && !edit.old) && h("p.none", {}, empty),
    list.map((note) => edit?.old === note.text ? form() : h("div.entry", { key: note.text, class: sought(note.text) ? "lit" : "", ref: (node, fresh) => { if (sought(note.text) && (fresh || !S.sought.seen)) { S.sought.seen = true; requestAnimationFrame(() => node.scrollIntoView({ block: "center" })); } } }, button({ class: "open", onclick: () => open(note.text) }, h("span", {}, note.text, note.from && h("em", {}, `From ${note.from}`)), h("small", {}, dayName(note.day))), h("div.on-hover", {}, iconButton("pen", "Change this note", () => open(note.text), 15), iconButton("x", "Forget this", () => forget(book, note), 15)))), edit && !edit.old && form()) };
}

// ---------- The page of a bot

const clockOf = (at) => `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
/** What stands in the form of a job that can be done without a model. */
const cheapWords = (cheap, other) => (other ? "Another task needs a model again" : `Bloody ${cheap.state === "taken" ? "looks" : "can look"} by itself and wake${cheap.state === "taken" ? "s" : ""}${cheap.wakes.slice(4)}`);
function jobForm(cheap, there) {
  const e = S.edit, { payer } = S.bot, pays = payer.id && payer.alone, cap = pays ? capOf(e) : 0, allows = pays && cap > 0 && !mayUse(e.job), hourly = e.job.days === "hourly", other = e.job.id && e.job.text.trim() !== JSON.parse(e.was).text.trim(), put = () => {
    if (!e.job.text.trim()) { e.problem = "Say what it should do."; render(); return; }
    const job = jobOf(e), plan = S.bot.payer.id;
    // Only this button says so.
    saveJob(allows ? { ...job, plans: [...(job.plans ?? []), plan], a_day: cap } : job);
  };
  return h("div.job-form", { key: "edit" }, area({ class: "field", value: e.job.text, placeholder: `What should it do? For example: ${S.home.server ? "Read what is new in this folder and tell me what needs an answer" : "Run the tests and tell me only if one fails"}`, "aria-label": "What should it do", ref: focused, oninput: (event) => { e.job.text = event.target.value; render(); } }),
    h("div.acts", {}, picker(e.job.days === "once" ? "Once" : e.job.days === "other" ? e.when : DAYS.find(([id]) => id === e.job.days)?.[1] ?? "Every day", (event) => openMenu(event, { kind: "days" })), e.job.days === "once" && [h("span", {}, "on"), field({ class: "clock", type: "date", value: e.job.day, min: dayAfter(0), "aria-label": "Day", oninput: (event) => { e.job.day = event.target.value; } })], e.job.days !== "other" && h("span", {}, hourly ? "at minute" : "at"), e.job.days !== "other" && (hourly ? field({ class: "clock", type: "number", min: 0, max: 59, value: e.minute, "aria-label": "Minute", oninput: (event) => { e.minute = event.target.value; } }) : field({ class: "clock", type: "time", value: e.clock, "aria-label": "Time", oninput: (event) => { e.clock = event.target.value; } })), h("span", {}, "in"), picker(e.job.folder ? folderName(e.job.folder) : "Its usual folder", (event) => openMenu(event, { kind: "folder", whose: "job" }))),
    there && h("p.cheap-line", {}, icon("clock", 14), h("span", {}, "Your home server is always on, but does not see the files on this computer"), h("a.word", { href: there, target: "_blank", rel: "noopener noreferrer", onclick: () => tell("Save it there, then switch it off here") }, "Set it up there")),
    cheap && !(other && cheap.state !== "taken") && h("p.cheap-line", {}, icon(cheap.state === "taken" ? "check" : "clock", 14), h("span", {}, cheapWords(cheap, other)), !other && button({ class: "word", onclick: () => settleCheaper(S.route.bot, e.job.id, cheap.state === "taken" ? "no" : "taken", cheap.state) }, cheap.state === "taken" ? "Use a model again" : "Use the cheaper way")),
    pays && h("div.acts.pays", { key: "pays" }, h("span", {}, cap ? `It uses ${payer.words} by itself` : `It uses ${payer.words}`), picker(cap ? `Up to ${cap} times a day` : "After it asked me", (event) => openMenu(event, { kind: "cap" }))),
    h("div.acts", {}, e.job.id && button({ class: "word", onclick: () => deleteJob(e.job) }, "Delete"), picker(e.job.limits ? `Limits: ${limitsOf(e.job.limits).title}` : "Usual limits", (event) => openMenu(event, { kind: "limits", whose: "job" })), h("span.grow"), small("Cancel", () => { S.edit = undefined; render(); }), small(allows ? "Allow and save" : "Save", put, true)), e.problem && h("p.bad", {}, e.problem));
}
export const editJob = (job, when) => { S.edit = { kind: "job", job: { days: "weekdays", at: 480, on: true, text: "", folder: "", ...job }, when, clock: clockOf(!job || job.days === "hourly" ? 480 : job.at), minute: job?.days === "hourly" ? String(job.at) : "0" }; S.edit.was = JSON.stringify(jobOf(S.edit)); render(); };
async function runJob(job) { const { bot } = S.route, done = await act("send", { bot, text: job.text, folder: job.folder || openBot().folder || S.folder, job }); if (done) { await loadHome().catch(() => {}); goSession(bot, done.id); } }
/** Where the bot may look besides the folder of a session. */
const addPlace = () => askFolder(S.folder, (path) => setPlace(path, "look"), `Where may ${openBot().name} look?`);
const places = (none = configOf(openBot()).approvals === "auto" ? "Only the folder of its session. It acts by itself, so it can go elsewhere too when the work needs that" : "Only the folder of its session. It asks before it looks anywhere else", reach = S.home.server ? "Your server opens no other folders than those you named when you started it" : "Commands can reach anything your account can reach, and a bot that acts by itself runs them without asking") => [h("div.card", { key: "places" }, S.bot.places.length ? S.bot.places.map((one) => h("div.setting.place", { key: one.folder }, icon("folder", 16), h("div.about", {}, h("b.cut", {}, folderName(one.folder)), h("span", { class: one.note ? "" : "cut" }, `${one.far && S.bot.far_side ? "Open for errands · " : ""}${one.note || one.folder}`)), picker(one.change ? "Look and change" : "Look", (event) => openMenu(event, { kind: "place", place: one })))) : h("p.none", {}, none)),
  h("p.hint.open", { key: "places-hint" }, icon("shield", 14), h("span", {}, reach))];

/** The morning brief, on the page of the assistant. */
function brief() {
  const now = S.bot.brief;
  if (!now) return undefined;
  const put = (more) => saveBrief({ on: now.on, at: now.at, days: now.days, mail: now.mail.on, dates: now.dates.on, ...more }), ran = now.ran;
  const part = (name, one, key) => row(name, one.note, one.ready ? toggle(name, one.on, () => put({ [key]: !one.on })) : small("Connections", () => goSettings("connections")));
  return h("div.card.brief", { key: "brief" }, row("Morning brief", now.on ? `Comes into the chat${now.pays}` : `In the chat every morning: what needs you, your dates, your mail and what moved${now.pays}`, toggle("Morning brief", now.on, () => put({ on: !now.on }))),
    now.on && [row("When", now.stall || "While nobody talks in the chat", h("div.quiet-hours", {}, segments("On which days", [["daily", "Every day"], ["weekdays", "Weekdays"]], now.days, (days) => put({ days })), field({ class: "clock", type: "time", value: clock(now.at), "aria-label": "At what time", onchange: (event) => { const [hour, minute] = event.target.value.split(":").map(Number); if (event.target.value) put({ at: hour * 60 + minute }); } }))),
      part("Reads your calendar", now.dates, "dates"), part("Reads your mail", now.mail, "mail"),
      h("div.brief-foot", {}, h("span.grow.cut", {}, ran ? `${agoWords(ran.at_ms)}: ${ran.text}` : "It reads only, and has no other tools while it writes"), button({ class: "word", onclick: briefNow }, "Send one now"))]);
}

function jobs() {
  const list = S.bot.jobs, edit = S.edit?.kind === "job" ? S.edit.job.id ?? "" : undefined;
  return [h("div.card", {}, !list.length && edit === undefined && h("p.none", {}, "Nothing. Give it something to do every day"),
    list.map(({ job, when, ran, cheap, there }) => edit === job.id ? jobForm(cheap, there) : [h("div.entry.job", { key: job.id, class: [!job.on && "off", ran && "has-run"].filter(Boolean).join(" ") }, button({ class: "open", onclick: () => editJob(job, when) }, h("span", {}, job.text), h("small", {}, `${when}${cheap?.state === "taken" ? ", without a model" : job.folder ? ` in ${folderName(job.folder)}` : ""}`)),
      ran && button({ class: `ran ${ran.stuck ? "stuck" : ""}`, disabled: !ran.session, onclick: () => goSession(S.route.bot, ran.session) }, h("span.cut", {}, ran.text), h("small", {}, agoWords(ran.at_ms)), ran.session && icon("right", 12)), h("div.on-hover", {}, small("Run now", () => runJob(job))), toggle(job.on ? "On" : "Off", job.on, () => saveJob({ ...job, on: !job.on }))), job.flag && h("div.why-off", { key: `off-${job.id}` }, h("p", {}, "Off until you turn it on. The bot made it after it had read words from outside"), flagLine(job.flag, job.id))]), edit === "" && jobForm()),
    S.bot.stalls && h("p.hint.stalls", {}, icon("shield", 14), S.bot.stalls),
    list.some(({ job }) => job.on) && h("p.hint", {}, S.home.server ? "Your server is always on, so they go on without you. They read, search and write down what they would change" : S.home.config.tray ? "Bloody stays next to the clock when its window is closed, so jobs go on" : "Only while Bloody is open"),
    (list.length > 0 || edit !== undefined) && farTime() && h("p.hint", {}, farTime())];
}

const events = () => h("div.card", { key: "events" }, S.bot.events.length ? ruleLines(S.bot.events, openRule) : h("p.none", {}, "Nothing. Something on GitHub can start it"));

/** If they became something else meanwhile, the first press shows that, and the second one means in its place. */
async function saveSoul() {
  const { bot } = S.route, { edit } = S, { text } = edit;
  if (edit.busy) return;
  edit.busy = true;
  let why = "";
  try { await call("/api/do/change-soul", { bot, old: edit.seen ?? edit.was, text }); } catch (problem) { why = problem.message; }
  edit.busy = false;
  // What was written since the press is not saved, so it stays.
  if (!why) { edit.was = text; edit.seen = undefined; if (S.edit === edit && edit.text === text) S.edit = undefined; }
  await loadBot();
  if (!why) tell("Saved");
  else if (S.edit === edit && soulMoved(edit)) { edit.seen = S.bot.soul; render(); }
  else complain(why);
}
const soulMoved = (edit) => S.bot.soul.trim() !== edit.was.trim();
function soul() {
  const edit = S.edit?.kind === "soul" ? S.edit : undefined, open = () => { S.edit = { kind: "soul", text: S.bot.soul, was: S.bot.soul }; render(); }, shut = () => { S.edit = undefined; render(); };
  return { acts: edit ? [small("Cancel", shut), small(edit.seen !== undefined && edit.seen === S.bot.soul ? "Save mine instead" : "Save", saveSoul, true)] : word("Edit", "pen", open), card: edit ? h("div.soul-edit", { key: "soul-edit" }, soulMoved(edit) && h("div.card.soul.moved", {}, h("b", {}, "Changed somewhere else meanwhile. They say now"), S.bot.soul || "Nothing"), h("div.card.soul.edits", {}, area({ class: "plain", value: edit.text, placeholder: "Tell it what to do and how, the way you would tell a person", "aria-label": "Instructions", ref: focused, oninput: (event) => { edit.text = event.target.value; render(); }, onkeydown: (event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); event.stopPropagation(); saveSoul(); } } }))) : button({ class: "card soul", onclick: open }, S.bot.soul || h("span.dim", {}, "None yet. Tell it what to do and how")) };
}

function name(bot) {
  const save = () => { const text = S.edit?.text.trim(); S.edit = undefined; if (text && text !== bot.name) saveBot(bot.id, { name: text }); render(); };
  if (S.edit?.kind === "name") return field({ class: "bot-name", value: S.edit.text, "aria-label": "Its name", maxlength: 24, ref: focused, oninput: (event) => { S.edit.text = event.target.value; }, onkeydown: enter(save), onblur: save });
  return h("h1", {}, button({ class: `bot-name ${bot.name.length > 9 ? "long" : ""}`, title: "Change its name", onclick: () => { S.edit = { kind: "name", text: bot.name }; render(); } }, h("span.cut", {}, bot.name), icon("pen", 15)));
}

/** The line below the name. */
function whatFor(bot) {
  const save = () => { const text = S.edit?.text.trim(); S.edit = undefined; if (text !== undefined && text !== bot.job) saveBot(bot.id, { job: text }); render(); };
  if (S.edit?.kind === "job-line") return field({ class: "bot-line", value: S.edit.text, placeholder: "In a word or two, such as Code", "aria-label": "What it is for", maxlength: 60, ref: focused, oninput: (event) => { S.edit.text = event.target.value; }, onkeydown: enter(save), onblur: save });
  return button({ class: "bot-line", title: "Change what it is for", onclick: () => { S.edit = { kind: "job-line", text: bot.job }; render(); } }, bot.job || "Does anything you ask");
}

function stateOf(mate) {
  const { bot } = mate, turn = S.running.find((one) => one.bot === bot.id), mood = moodOf(mate), work = turn && info(turn.session)?.title;
  const text = work ? `${turn.asks ? "Asks about" : "Works on"} ${work}` : { asks: "Waits for you", live: "Works", sleep: "Asleep", stuck: "Got stuck" }[mood] ?? "Ready";
  return h(turn ? "button" : "div", { class: `state ${mood}`, type: turn ? "button" : undefined, onclick: turn ? () => goSession(info(turn.session)?.bot ?? bot.id, turn.session) : undefined }, h("i.dot"), h("span.cut", {}, text));
}

/** What the person connected, as far as this bot may use it. */
const linkRows = (bot) => {
  const tools = toolsLine(bot);
  return [...(S.home.github.way ? [isOff("github") ? offRow("GitHub") : ["GitHub", hubNote(bot), HUB[bot.github || "look"][0], { kind: "hub", id: bot.id }]] : []), ...(tools ? [isOff("programs") ? offRow("Connections") : ["Connections", tools[0], tools[1], () => goTools(bot.id)]] : [])];
};
/** Who works in its new chats, where there is a choice. */
const firstRow = (bot) => (S.works?.bot === bot.id && S.works.rows.length > 1 ? [["New chats work with", "You can choose another one where a chat begins", S.works.rows.find((one) => one.id === (bot.first?.maker || "bloody"))?.name ?? "Bloody", { kind: "first" }]] : []);
const choices = (bot) => {
  const config = configOf(bot), all = S.bot.skills, on = all.filter((skill) => !bot.skills_off.includes(skill.name)), browser = browserOf(bot);
  return [["Model", bot.model ? "Its own, whatever the others use" : "The same as new bots", modelName(config, config.model), { kind: "model", whose: "bot" }], ...firstRow(bot), ["Permissions", approvalsNote(config.approvals), approvalsName(config.approvals), { kind: "mode", whose: "bot" }],
    ["Limits", limitsOf(config.limits).note + (bot.day_tokens ? `, and after ${S.home.day_limits.find((one) => one.tokens === bot.day_tokens)?.title ?? `${bot.day_tokens} tokens in a day`}` : ""), limitsOf(config.limits).title, { kind: "limits", whose: "bot" }],
    ["Your assistant", chat()?.bot === bot.id ? "One chat that goes on for good, above your bots" : chat() ? `That is ${mate(chat().bot).bot.name} now` : "Gives you one chat that goes on for good", "", undefined, toggle("Your assistant", chat()?.bot === bot.id, () => chooseAssistant(chat()?.bot === bot.id ? "" : bot.id))],
    ["Background notifications", callsOf(bot.calls).note, callsOf(bot.calls).title, { kind: "calls" }],
    ["Works in", "Where new sessions start", bot.folder ? folderName(bot.folder) : "The last one", { kind: "folder", whose: "bot" }], ["Skills", !all.length ? "Bots save one when something worked and may come up again" : on.length ? on.map((skill) => skill.title).join(", ") : "It uses none of them", all.length ? `${on.length} of ${all.length}` : "None yet", all.length ? { kind: "skills" } : undefined],
    isOff("web") ? offRow("Web search") : ["Web search", mate(bot.id).web, "", undefined, h("div.with-switch", {}, !bot.no_web && picker(S.bot.searches.find((one) => one.name === (bot.search ?? ""))?.title ?? bot.search, (event) => openMenu(event, { kind: "seek" })), toggle("Can search the web", !bot.no_web, () => saveBot(bot.id, { no_web: !bot.no_web })))],
    ...(browser ? [isOff("browser") ? offRow("Browser") : ["Browser", ...browser, { kind: "browser" }]] : []),
    ...linkRows(bot)];
};
/** Those rows for a screen, and for a phone, where the note has no room. */
const choiceRows = (rows) => rows.map(([what, note, now, open, control]) => row(what, note, control ?? (open ? picker(now, (event) => (typeof open === "function" ? open() : openMenu(event, open))) : h("span.dim", {}, now))));
const choiceLines = (rows) => rows.map(([what, note, now, open, control]) => control ? h(`div.choice${note === OFF ? ".two" : ""}`, { key: what }, h("span.about", {}, h("b", {}, what), note === OFF && h("span.cut", {}, OFF)), control) : line(what, "", open && ((event) => (typeof open === "function" ? open() : openMenu(event, open))), now));
const moreAbout = (bot) => button({ class: "small sign-only", "aria-label": `Copy or delete ${bot.name}`, title: `Copy or delete ${bot.name}`, onclick: (event) => openMenu(event, { kind: "bot", id: bot.id }) }, icon("dots", 16));

function botPage() {
  const all = mate(S.route.bot), { bot, agent } = all;
  if (agent) return agentPage(all);
  if (S.bot?.id !== bot.id) return h("div.wait");
  if (S.route.part === "events") return eventsPage({ row, picker, segments, label });
  const text = soul(), own = notes("own", S.bot.notes, "Nothing yet. It notes what it learns while it works");
  if (phone()) return phoneBotPage(all, text, own);
  return h("div.bot-page", { key: `bot-${bot.id}` }, h("section.who-is", {}, h("div.big-face", {}, face(bot.shape, S.high < 640 ? 96 : 132, moodOf(all))), name(bot), whatFor(bot), stateOf(all), shapes(bot.shape, (shape) => saveBot(bot.id, { shape })), h("span.grow"), h("div.acts", {}, small("New session", fresh, true), moreAbout(bot))),
    h("div.scroll", {}, h("div.room", {}, label("Instructions", text.acts), text.card,
      h("div.card.choices", {}, choiceRows(choices(bot))), brief(),
      label("Places", word("Add", "plus", addPlace)), places(), label("Its own memory", word("Add", "plus", () => own.open())), own.card, label("Scheduled jobs", word("Add", "plus", () => editJob())), jobs(), label("Event triggers", word("Add", "plus", () => openRule())), events())));
}

/** What a person can choose for a bot that is a program of its own. Everything else is up to that program. */
function agentPage(all) {
  const { bot, agent } = all, rows = [["Model", "Its models, and how hard they think", agent.model, { kind: "model", whose: "bot" }], ["Permissions", agent.mode.note, agent.mode.name, { kind: "mode", whose: "bot" }], ["Works in", "Where new sessions start", bot.folder ? folderName(bot.folder) : "The last one", { kind: "folder", whose: "bot" }], ...linkRows(bot)], here = S.bot?.id === bot.id;
  if (!phone()) return h("div.bot-page", { key: `bot-${bot.id}` }, h("section.who-is", {}, h("div.big-face", {}, face(bot.shape, S.high < 640 ? 96 : 132, moodOf(all))), name(bot), whatFor(bot), stateOf(all), shapes(bot.shape, (shape) => saveBot(bot.id, { shape })), h("span.grow"), h("div.acts", {}, small("New session", fresh, true), moreAbout(bot))),
    h("div.scroll", {}, h("div.room", {}, h("p.of-agent", {}, agent.note), h("div.card.choices", {}, choiceRows(rows)), here && [label("Places", word("Add", "plus", addPlace)), places(agent.no_places, agent.reach)])));
  if (S.route.part === "look") return subPage("Name and shape", undefined, h("div.look", {}, face(bot.shape, 108, "idle"), name(bot), whatFor(bot)), shapes(bot.shape, (shape) => saveBot(bot.id, { shape }), "eight"));
  if (S.route.part === "places") return here ? subPage("Places", word("Add", "plus", addPlace), places(agent.no_places, agent.reach)) : h("div.wait");
  return h("div.phone-bot", { key: `bot-${bot.id}` }, h("header.head", {}, iconButton("left", "Back", () => goBot(bot.id), 20), h("span.grow"), iconButton("dots", `Copy or delete ${bot.name}`, (event) => openMenu(event, { kind: "bot", id: bot.id }), 20)),
    h("div.scroll", {}, button({ class: "looks", "aria-label": "Change its name and shape", onclick: () => goPage(bot.id, "look") }, face(bot.shape, 108, moodOf(all)), h("h1", {}, h("span.cut", {}, bot.name), icon("pen", 16))), h("p.job", {}, bot.job),
      h("p.of-agent", {}, agent.note), h("div.card", {}, choiceLines(rows)), h("div.card", {}, line("Places", bot.places.length ? bot.places.map((one) => folderName(one.folder)).join(", ") : "Only its folder", () => goPage(bot.id, "places")))),
    h("div.foot", {}, button({ class: "huge", onclick: fresh }, "New session")));
}

const line = (what, note, open, side) => button({ class: side === undefined ? "choice two" : "choice", onclick: open }, h("span.about", {}, h("b", {}, what), side === undefined && h("span.cut", {}, note)), side !== undefined && h("span.side.cut", {}, side), icon("right", 15));
const subPage = (name, act, ...inner) => h("div.sub", { key: `sub-${name}` }, h("header.head", {}, iconButton("left", "Back", () => history.back(), 20), h("b.cut", {}, name), h("span.grow"), act), h("div.scroll", {}, inner));

function phoneBotPage(all, text, own) {
  const { bot } = all, { part } = S.route, list = S.bot.jobs;
  if (part === "soul") return subPage("Instructions", text.acts, text.card);
  if (part === "places") return subPage("Places", word("Add", "plus", addPlace), places());
  if (part === "notes") return subPage("Its own memory", word("Add", "plus", () => own.open()), own.card);
  if (part === "jobs") return subPage("Scheduled jobs", word("Add", "plus", () => editJob()), jobs());
  if (part === "look") return subPage("Name and shape", undefined, h("div.look", {}, face(bot.shape, 108, "idle"), name(bot), whatFor(bot)), shapes(bot.shape, (shape) => saveBot(bot.id, { shape }), "eight"));
  return h("div.phone-bot", { key: `bot-${bot.id}` }, h("header.head", {}, iconButton("left", "Back", () => goBot(bot.id), 20), h("span.grow"), iconButton("dots", `Copy or delete ${bot.name}`, (event) => openMenu(event, { kind: "bot", id: bot.id }), 20)),
    h("div.scroll", {}, button({ class: "looks", "aria-label": "Change its name and shape", onclick: () => goPage(bot.id, "look") }, face(bot.shape, 108, moodOf(all)), h("h1", {}, h("span.cut", {}, bot.name), icon("pen", 16))), h("p.job", {}, bot.job || "Does anything you ask"),
      h("div.card", {}, line("Instructions", S.bot.soul || "None yet", () => goPage(bot.id, "soul")), line("Places", S.bot.places.length ? S.bot.places.map((one) => folderName(one.folder)).join(", ") : "Only the folder of its session", () => goPage(bot.id, "places")), line("Its own memory", S.bot.notes.length ? count(S.bot.notes.length, "thing") : "Nothing yet", () => goPage(bot.id, "notes")), line("Scheduled jobs", list.length ? `${list[0].job.text}, ${list[0].when.toLowerCase()}` : "Nothing yet", () => goPage(bot.id, "jobs")), line("Event triggers", S.bot.events.length ? S.bot.events[0].title : "Nothing yet", () => goPage(bot.id, "events"))),
      h("div.card", {}, choiceLines(choices(bot))), brief()),
    h("div.foot", {}, button({ class: "huge", onclick: fresh }, "New session")));
}

// ---------- Settings

/** The key, and for a service of one's own its name and address. */
function keyForm(one) {
  const a = S.account, own = one.added || one.is_new || a.another, problem = a.problem || (!a.another && catalogOf({ provider: one.id, base_url: one.base_url }).problem);
  const plain = (text) => text.trim().replace(/\/$/, ""), moved = one.added && one.yours && plain(a.address) !== plain(one.address), open = one.yours && a.address.trim().startsWith("http://") && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(a.address.trim());
  const first = !phone() && (a.chosen || !hasModel()), keep = one.added && one.key.saved && !moved;
  return h("form.key-form", { key: `form-${one.id}`, onsubmit: (event) => { event.preventDefault(); if (!a.busy) connect(); } },
    own && h("div.typed.own", {}, field({ value: a.name, placeholder: one.like === "compatible" ? "Name, such as Groq" : "Name", "aria-label": "Name", ref: first && one.is_new ? focused : undefined, oninput: (event) => { a.name = event.target.value; } }),
      one.yours && field({ value: a.address, placeholder: "Address, such as https://api.groq.com/openai/v1", "aria-label": "Address", inputmode: "url", autocapitalize: "off", oninput: (event) => { a.address = event.target.value; render(); } })),
    h("div.typed", {}, field({ type: "password", value: a.key, placeholder: keep ? "Leave this empty to keep the key" : one.key.variable && !a.another ? `Leave this empty to use the key in ${one.key.variable}` : one.free ? "API key, if the server needs one" : "Paste your API key", "aria-label": "API key", autocomplete: "off", ref: first && !one.is_new ? focused : undefined, oninput: (event) => { a.key = event.target.value; } }), h("button.connect", { type: "submit", disabled: a.busy }, a.busy ? "Asking" : one.added && a.change ? "Save" : "Connect")),
    problem && !a.busy && h("p.bad", {}, problem),
    h("div.form-foot", {}, h("span.grow", {}, moved && one.key.saved ? "The key stays with the old address, so paste it again" : open ? "Only for your home, because nothing is encrypted on the way" : one.yours ? "A server of your own needs no key" : S.settings?.windows_keeps ? "Windows keeps it on that computer" : `Stays on ${thatPlace()}`), one.keys_page && h("a", { href: one.keys_page, target: "_blank", rel: "noopener noreferrer" }, one.keys_words)));
}

/** What stands beside a service in a list, and whether a click opens it or begins with it. */
function beside(one) {
  const { models, problem } = catalogOf({ provider: one.id, base_url: one.base_url });
  return one.is_new ? [one.brief, "plus"] : models.length ? ["Connected", "right"] : one.yours || one.added ? [problem ? "It does not answer" : "Asking", "right"] : [one.key.variable ? `A key is on ${thatPlace()}` : one.brief, "plus"];
}

/** A sign-in on a server: a page and a code for any device, or what to type in the other container. */
const codeCard = (one) => h("div.sign-on", {}, h("p", {}, "Open this page on any device, sign in and type the code. ", h("a", { href: one.link, target: "_blank", rel: "noopener noreferrer" }, one.link.replace("https://", ""))), h("div.to-type", {}, h("b", {}, one.code), word("Copy", "copy", () => copyText(one.code)), h("span.grow"), h("span", {}, `Good until ${new Date(one.code_ends_ms).toTimeString().slice(0, 5)}`)), h("p.hint", {}, "If ChatGPT says that codes are off, allow them there under Settings, Security first. Type a code only that you asked for yourself."));
const howCard = (one) => h("div.sign-on", {}, h("p", {}, "Open the shell of the container bloody-agents on your server and type this:"), h("div.to-type", {}, h("b.command.grow", {}, one.command), word("Copy", "copy", () => copyText(one.command))), h("p.hint", {}, `It shows an address. Sign in there and paste the code that you get back into that shell, never into Bloody. This page notices when you are done. To pay for each use at the Anthropic Console in the place of a plan, put --console behind it.`));

/** What people pay for anyway, through the programs of the makers. */
function plansCard(itself = false) {
  return h("div.card", { key: itself ? "wholes" : "plans" }, S.settings.plans.filter((one) => one.itself === itself).map((one) => h("div.payer", { key: one.id },
    h("div.setting", {}, h("div.about", {}, h("b", {}, one.name), h("span", {}, one.note)),
      one.used && one.state === "ready" && !one.itself && !hasModel() ? small("Pick a model", () => tendPlan(one, "pick"), true) : one.act === "get" ? h("a.small", { href: one.page, target: "_blank", rel: "noopener noreferrer" }, one.button) : one.act ? small(one.button, () => tendPlan(one), ["use", "sign-in", "add", "how"].includes(one.act)) : one.used && !one.busy && h("span.side", {}, "Connected")),
    one.trouble && h("p.trouble-line", {}, one.trouble), one.code && codeCard(one), one.act === "how" && S.how === one.id && howCard(one),
    one.used && one.state === "ready" && one.usage.length > 0 && h("div.usage", {}, one.usage.map(usageBar)),
    one.version && one.used && !one.busy && S.route.page === "settings" && h("p.sort-of", {}, `${one.runs} ${one.version}`, word("Look for a newer one", undefined, async () => { await tendPlan(one, "add"); })),
    one.more && one.state === "ready" && h("div.more-cost", {}, h("p", {}, one.more, " ", h("a", { href: one.more_page, target: "_blank", rel: "noopener noreferrer" }, "Look there")), word("Got it", undefined, () => tendPlan(one, "know"))))));
}
const annexLine = () => !S.settings.annex && h("p.hint", { key: "annex" }, "Claude Code and Codex can work on this server too, in a container of their own. ", h("a", { href: "https://github.com/Giton22/Bloody/blob/main/docs/homelab.md#claude-code-and-codex", target: "_blank", rel: "noopener noreferrer" }, "How to add it"));
/** Programs that stay whole and work in single chats. A first start only shows those that are there. */
const wholes = (all) => S.settings.plans.some((one) => one.itself && (all || one.state !== "missing")) && [label("Or a program with its own tools"), plansCard(true)];
const plansLabel = () => label("Use a plan you already have", word("Check again", undefined, () => checkPlans("check").then(loadSettings)));

function models() {
  const a = S.account, own = S.settings.providers.filter((p) => !p.runs), one = own.find((p) => p === serviceOf(a)) ?? own[0], { key } = one, choice = { provider: one.id, base_url: one.base_url }, config = S.home.config;
  const catalog = catalogOf(choice), has = !a.another && (key.saved || (Boolean(key.variable) && (one.asks || catalog.models.length > 0)) || (one.free && !one.is_new && catalog.models.length > 0)), opened = a.change || a.another, [small1, small2] = chosen("small");
  const where = one.yours && one.added ? `At ${one.address.replace(/^https?:\/\//, "")}.` : "";
  const said = [where, key.saved ? (key.hint ? `Key ends in ${key.hint}.` : "Key saved.") : key.variable ? `Uses the key in ${key.variable}.` : "", catalog.loading ? "Asking for the models" : catalog.problem ? "It does not work." : catalog.models.length ? `It works${one.yours && !key.saved ? " without a key" : ""}, with ${count(catalog.models.length, "model")}.` : ""].filter(Boolean).join(" ");
  const others = own.filter((p) => (p !== one || a.another) && !(p.plan && !p.added)).map((p) => [p, ...beside(p)]), line = (list) => list.map(([p, side, sign]) => button({ key: p.id + p.base_url, class: "choice provider", onclick: () => showProvider({ provider: p.id, base_url: p.base_url }, true) }, h("b.grow.cut", {}, p.name), h("span.side", {}, side), icon(sign, 15)));
  return [title("Models"), 
    (countModels() > 0 || hasModel()) && h("div.card.uses", {}, row("New bots use", "Every bot can have its own model", picker(config.model ? modelName(config, config.model) : "Pick a model", (event) => openMenu(event, { kind: "model", whose: "every" }))), row("Titles and summaries use", small2 ? "Names sessions, sums up long ones and may search the web" : "Titles are the first line, and each bot sums up its own", picker(small2 ? modelName(small1, small2) : "None", (event) => openMenu(event, { kind: "model", whose: "small" })))),
    S.settings.plans.length > 0 && [plansLabel(), plansCard(), annexLine(), wholes(true)], label("With an API key"), h("div.card.account", {}, h("div.line-1", {}, h("div.about", {}, h("b", {}, a.another ? `Another ${one.kind} account` : one.name), h("span", { class: has && catalog.problem ? "bad" : "" }, has ? said : where || one.note)),
      opened ? small("Cancel", () => showProvider(choice)) : has && small(one.added ? "Change" : key.saved ? "Change key" : "Use another key", () => { a.change = true; a.problem = ""; render(); }), !opened && (one.can_go || (has && key.saved)) && small(S.sure === "key" ? "Really?" : one.can_go ? "Remove" : "Disconnect", disconnect)),
    !has || opened ? keyForm(one) : catalog.problem && h("p.trouble-line", {}, catalog.problem), key.trouble && !opened && h("p.trouble-line", {}, key.trouble), has && catalog.usage.length > 0 && h("div.usage", {}, catalog.usage.map(usageBar)),
    has && !opened && !one.yours && h("div.another", {}, word("Another account", "plus", () => showProvider({ provider: one.like }, true, true)))),
    h("div.card.rest", {}, line(others.filter(([, , sign]) => sign === "right")), line(others.filter(([p, , sign]) => sign !== "right" && !p.is_new)), line(others.filter(([p]) => p.is_new)))];
}

async function notify() {
  const on = S.home.config.notify && globalThis.Notification?.permission === "granted";
  if (on) { setting("notify", "off"); return; }
  if (!globalThis.Notification) { tell("This browser only allows it over https"); return; }
  if ((await Notification.requestPermission()) !== "granted") { tell("Your browser does not allow it"); return; }
  setting("notify", "on");
}
const clock = (at) => `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
function quietHours() {
  const { quiet, quiet_from: from, quiet_to: to } = S.home.config, time = (name, at, says) => field({ class: "clock", type: "time", value: clock(at), "aria-label": says, onchange: (event) => { if (event.target.value) setting(name, event.target.value); } });
  return row("Quiet hours", quiet ? ["No notifications, except for what you send then", farTime()].filter(Boolean).join(". ") : "Off, so a notification can come at any time", h("div.quiet-hours", {}, quiet && [time("quiet_from", from, "Quiet from"), h("span", {}, "to"), time("quiet_to", to, "Quiet until")], toggle("Quiet hours", quiet, () => setting("quiet", quiet ? "off" : "on"))));
}
/** Like `site_of` in the core. */
const siteName = (text) => { const site = text.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[/?#:]/)[0].replace(/^\*\./, "").replace(/^www\./, ""); return site === "*" || /^[^\s@*.][^\s@*]*\.[^\s@*]*[^\s@*.]$/.test(site) ? site : ""; };
const goodRule = (rule) => rule.off ? "Off" : ({ allow: "Allow", ask: "Ask", never: "Never" })[rule.action];
const WOULD = { allow: "would allow it", ask: "would ask", never: "would refuse it" };
/** Rules that came from somewhere else wait switched off. A person can take or drop them all at once. */
function resting(own) {
  const all = S.settings.rules, off = own.filter(({ rule }) => rule.off).map(({ rule }) => rule);
  if (off.length < 2) return undefined;
  const put = (rules, said) => { saveRules(rules); tell(said, () => saveRules(all)); };
  return h("div.rule.rest", { key: "rest" }, h("span.every", {}, `${off.length} are switched off`), small("Delete them", () => put(all.filter((rule) => !off.includes(rule)), "They are gone")), small("Switch them on", () => put(all.map((rule) => (off.includes(rule) ? { ...rule, off: false } : rule)), "They count now")));
}
function permissions() {
  const { rules } = S.settings, now = S.home.config.approvals;
  const listed = (kind, holder, name, none) => {
    const edit = S.edit?.kind === "rule" && (S.edit.of ?? "") === kind ? S.edit : undefined, own = rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => (rule.kind ?? "") === kind);
    const put = () => { const text = kind ? siteName(edit.text) : edit.text.trim(); if (kind && !text && edit.text.trim()) complain("Write a site like docs.rs, or * for every site"); else if (hasRule(text, kind)) complain(`There is a rule for “${text}” already. Change that one.`); else if (text) saveRules([...rules, { text, kind, action: "allow", folder: "" }]); };
    return h("div.card", {}, edit ? h("div.edit-line", { key: "new" }, h("input.plain.mono", { value: edit.text, placeholder: holder, "aria-label": name, autocapitalize: "off", spellcheck: "false", ref: focused, oninput: (event) => { edit.text = event.target.value; }, onkeydown: enter(put) }), small("Add", put, true), iconButton("x", "Do not add it", () => { S.edit = undefined; render(); }, 14)) : !own.length && h("p.none", {}, none),
      own.map(({ rule, index }) => h("div.rule", { key: `${index}-${rule.text}`, class: rule.off ? "off" : "" }, rule.text === "*" && kind ? h("span.cut.every", {}, "Every site") : h("code.cut", { title: rule.text }, rule.text, kind && ["exa.ai", "openai.com", "anthropic.com", ...S.settings.search.rows.map((one) => one.site)].includes(rule.text) && h("span.dim", {}, "  looks things up")), rule.off && h("span.would", {}, WOULD[rule.action]), !kind && picker(rule.folder ? folderName(rule.folder) : "Every folder", (event) => openMenu(event, { kind: "rule-folder", index }), "quiet"), picker(goodRule(rule), (event) => openMenu(event, { kind: "rule-action", index }), "short"))), resting(own));
  };
  const add = (of) => { S.edit = { kind: "rule", of, text: "" }; render(); };
  return [title("Permissions", "What bots may do without asking you first. A bot can have its own answer, on its page."),
    h("div.modes", { role: "radiogroup", "aria-label": "Permissions" }, MODES.map((mode) => button({ role: "radio", "aria-checked": String(mode === now), onclick: () => setting("approvals", mode) }, h("b", {}, approvalsName(mode)), h("span", {}, approvalsNote(mode))))),
    !S.home.server && h("p.hint", {}, "Messages to others, payments, releases and what a service deletes for good wait for your yes, however a bot works. Once a bot has read a page, a mail or a document, sending something to a place that you did not name waits too, and so does a job that it makes. Private words inside of an address or a search, and a script or a package that sends by itself, still get through. A command can do whatever you can do on this computer. Undo covers files in the folder of the session, but not what a command did elsewhere. A rule with “Never” always counts."),
    S.home.server ? [label("Commands"), h("div.card", {}, h("p.none", {}, "Bots run no commands on a server yet"))] : [label("Commands", small("Add a rule", () => add(""))), listed("", "The words a command starts with, such as git push", "Command", "None. “Always allow” in a question makes one too"),
    h("div.card.try", {}, h("input.plain.mono", { value: S.trial?.text ?? "", placeholder: "Try a command to see what happens", "aria-label": "Try a command", autocapitalize: "off", autocomplete: "off", spellcheck: "false", oninput: (event) => tryCommand(event.target.value) }), S.trial?.action && h("p", { role: "status" }, h("b", {}, S.trial.action), S.trial.because))],
    label("Websites", small("Add a site", () => add("site"))), listed("site", "docs.rs, or * for every site", "Site", now === "auto" ? "None. Bots that act by themselves read every site that you do not forbid here" : "None. A bot asks before it reads a site for the first time"),
    h("div.card.alone", {}, row("Limits for one task", limitsOf(S.home.config.limits).note, picker(limitsOf(S.home.config.limits).title, (event) => openMenu(event, { kind: "limits", whose: "every" }))))];
}

/** When Bloody speaks up. What the window has below that is only for the computer it runs on. */
const general = () => [title("General"), label("Notifications"),
  h("div.card", {}, row("Tell me when a bot waits or is done", globalThis.Notification ? "A notification, if this page is not in front" : "This browser only allows it over https", toggle("Notifications", S.home.config.notify && globalThis.Notification?.permission === "granted", notify)), alertRows(row, toggle), quietHours())];

function memory() {
  const user = notes("user", S.settings.user_notes, "Nothing yet. For example: Prefers short answers"), work = notes("work", S.settings.work_notes, "Nothing yet. For example: The app uses PostgreSQL 18");
  return [title("Shared memory", "What every bot knows about you. Each bot also has its own memory, on its page."), label("About you", word("Add", "plus", () => user.open())), user.card, label("About your work", word("Add", "plus", () => work.open())), work.card, moverLine(word, () => goSettings("copies")), h("p.hint", {}, `Plain text in ${S.settings.home}/memory`)];
}
function skillPage() {
  const v = S.shelf, back = !phone() && h("div.back-line", {}, word("All skills", "left", () => go("/settings/skills")));
  if (!v?.read) return [back, title(S.route.part)];
  if (!v.text) return [back, title(v.skill || S.route.part), h("div.card", {}, h("p.none", {}, "This skill is gone"))];
  const edit = () => { S.skill = { offer: { name: v.skill, session: "", turn: 0 }, saved: true, name: v.skill, description: v.description, body: v.text }; render(); };
  return [back, title(v.ours ? "About Bloody" : v.skill, v.description), v.ours ? label("What it says") : label("What it says", word("Delete", undefined, () => deleteSkill(v.skill)), word("Edit", "pen", edit)), h("div.card.told.work", {}, h("div.said", {}, passages(v.body)))];
}
const skills = () => S.route.part ? skillPage() : [title("Skills", "Ways to do something that worked before. A bot reads one when a task fits, and saves new ones itself."),
  h("div.card", {}, S.settings.skills.length ? S.settings.skills.map((skill) => button({ class: "setting open", key: skill.name, onclick: () => go(`/settings/skills/${skill.name}`) }, h("span.about", {}, h("b", {}, skill.title), h("span", {}, skill.description)), icon("right", 15))) : h("p.none", {}, "None yet. Ask a bot to save how it did something")), h("p.hint", {}, `A folder with a SKILL.md in ${S.settings.home}/skills is a skill`), moverLine(word, () => goSettings("copies")), actionCards(label, word)];

/** Puts a look on, with what it sets besides the colours. While Bloody follows the system it is the one for its half of the day. */
export function wear(one) {
  Object.assign(S.home.config, { [one.dark ? "night" : "day"]: one.id }, S.home.config.theme !== "system" && { theme: one.dark ? "dark" : "light" }, one.size && { text_size: one.size }, one.density && { density: one.density });
  setting("look", one.id);
}
const FALLS = '<path d="M0 0V10H4V22a6 6 0 0 0 12 0V10H24V34a6 6 0 0 0 12 0V10H44V18a6 6 0 0 0 12 0V10H64V42a6 6 0 0 0 12 0V10H84V28a6 6 0 0 0 12 0V10H104V36a6 6 0 0 0 12 0V10H120V0Z"/>';
/** A small picture of Bloody in a look. */
export const mini = (one) => h("div.mini", { "data-theme": one.dark ? "dark" : "light", "aria-hidden": "true", style: shadesOf(one).map(([name, value]) => `${name}: ${value}`).join("; ") }, h("div.mini-side", {}, h("svg", { width: 12, height: 12, viewBox: "0 0 24 24", html: '<path d="M9 0h6v9.2a7.5 7.5 0 1 1-6 0z"/>' }), h("i"), h("i"), h("i")), h("div.mini-page", {}, h("svg", { viewBox: "0 0 120 50", preserveAspectRatio: "none", html: FALLS }), h("i")));
function look() {
  const { theme, text_size: size, density, steps, motion } = S.home.config, follows = theme === "system", now = document.documentElement.dataset.theme === "dark";
  const group = (name, all) => h("div.themes", { key: name, role: "radiogroup", "aria-label": name }, all.map((one) => button({ key: one.id, role: "radio", "aria-checked": String(one.id === skinFor(follows ? one.dark : now).id), title: one.note, onclick: () => wear(one) }, h("div.frame", {}, mini(one)), h("span.cut", {}, one.name), one.plugin && h("small.cut", {}, one.plugin))));
  return [title("Look"), h("div.card.follows", {}, row("Follow the system", "One look by day and another one at night", toggle("Follow the system", follows, () => setting("theme", follows ? (now ? "dark" : "light") : "system")))),
    follows ? [label("By day"), group("By day", S.home.looks.filter((one) => !one.dark)), label("At night"), group("At night", S.home.looks.filter((one) => one.dark))] : group("Look", S.home.looks),
    h("div.card.sizes", {}, row("Density", "How close the rows stand", segments("Density", [["normal", "Normal"], ["compact", "Compact"]], density, (id) => setting("density", id))), row("Text size", "In sessions", segments("Text size", [["small", "Small"], ["normal", "Normal"], ["large", "Large"]], size, (id) => setting("text_size", id))), row("Steps", "How much of the work you see", segments("Steps", [["hidden", "Hidden"], ["short", "Short"], ["full", "Full"]], steps, (id) => setting("steps", id))), row("Motion", "Off as well if your system asks for less", segments("Motion", [["off", "Off"], ["on", "On"]], motion ? "on" : "off", (id) => setting("motion", id)))), !S.settings?.paired && h("p.hint", {}, "The window on your computer looks the same")];
}
/** What other devices can open. The address of this computer means another computer over there. */
const reachable = () => (/^(127\.|localhost$|\[::1\]$)/.test(location.hostname) ? S.settings.address : location.origin);
/** A picture of the address for the camera of a phone. It is black on white in every look, or a camera would not read it. */
const squareOf = (grid) => { const n = grid.length + 8, path = grid.flatMap((row, y) => [...row].map((dot, x) => (dot === "1" ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join(""); return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`)}`; };
const invite = async () => { const made = await act("invite", { text: location.origin }); if (made) { S.invite = { code: made.text, grid: made.grid, until: Date.now() + 300000, known: S.settings.devices.map((one) => one.id) }; render(); } };
const dropDevice = async (one) => { const id = one?.id ?? "", sure = `device-${id}`; if (S.sure !== sure) { S.sure = sure; render(); return; } S.sure = ""; if (!(await act("drop-device", { text: id }))) return; if (!id || one.here) location.reload(); else { await loadSettings(); tell(`${one.name} can’t come in any more`); } };
/** The devices of a server. Each one has a key of its own. */
const devices = () => {
  const all = S.settings.devices;
  if (S.invite && (S.invite.until <= Date.now() || all.some((one) => !S.invite.known.includes(one.id)))) S.invite = undefined;
  const open = S.invite;
  return [title("Web access", "Bloody runs on your server. Only the devices below can open it, each with a key of its own."),
    h("div.card", {}, all.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b.cut", {}, one.name), h("span", {}, one.here ? "This device" : one.pc ? `A computer with a Bloody of its own, ${S.awake?.includes(one.id) ? "awake" : "asleep or closed"}` : `Added ${agoWords(one.since_ms)}, last here ${agoWords(one.seen_ms)}`)), button({ class: "word", onclick: () => dropDevice(one) }, S.sure === `device-${one.id}` ? "Really?" : one.here ? "Forget this device" : "Remove"))),
      !open && row("Add a device", "It gets a code that works once", small("Add", invite, true))),
    open && h("div.card.pad.invite", { key: "invite" }, open.grid.length > 0 && h("img", { src: squareOf(open.grid), alt: "The address with the code, for a camera" }), h("div", {}, h("b", {}, "Point the camera of the other device here"), h("p", {}, "Or open ", h("span.address", {}, location.origin), " there and type"), h("p.code", {}, open.code), h("p", {}, "It works once, for the next 5 minutes"), h("p", {}, "To connect a Bloody on your computer, copy the link and paste it there, in Settings, Home server"), h("div.pair-acts", {}, small("Copy the link", () => copyText(`${location.origin}/#pair=${open.code}`)), button({ class: "word", onclick: () => { S.invite = undefined; render(); } }, "Done")))),
    all.length > 1 && button({ class: "word all-out", onclick: () => dropDevice() }, S.sure === "device-" ? "Really? This device too" : "Remove all devices"),
    S.settings.pcs.map((pc) => [label(`${pc.name} may ask`), askCard(pc.name, pc.asks, toggle, async (choice, text) => { if (await act("may-ask", { path: pc.id, text, choice })) await loadSettings(); })]),
    S.settings.pcs.length > 0 && h("p.hint", {}, "For errands from the bots on that computer. They start without your notes and old chats, and can use only files. Open folders for them on the page of a bot, under Places")];
};
const web = () => S.settings.paired ? devices() : [title("Web access", "You use Bloody in a browser right now, with the same bots and sessions as on your computer."),
  h("div.card", {}, reachable() ? row("Use another device too", "The address holds the key, so treat it like a password", small("Copy the address", () => copyText(`${reachable()}/#${S.token}`), true)) : row("Use another device too", "Only this computer can open Bloody now. Turn on “Phones and other computers” in the window, under Web access"), row("Forget this browser", "It then needs the address with the key again", small(S.sure === "leave" ? "Really?" : "Forget it", () => { if (S.sure !== "leave") { S.sure = "leave"; render(); return; } localStorage.removeItem("bloody.token"); location.reload(); }))), h("p.hint", {}, "You turn web access off in the window on your computer")];

const deleted = () => [title("Recently deleted", "Bots, sessions and skills stay here until you delete them for good."),
  h("div.card", {}, S.gone?.length ? S.gone.map((one) => { const sure = S.sure === `gone-${one.id}`; return h("div.setting.gone", { key: one.id }, one.shape ? face(one.shape, 26, "idle") : icon(one.kind === "skill" ? "skill" : "note", 18), h("div.about", {}, h("b.cut", {}, one.title), h("span.cut", {}, [one.about, `deleted ${agoWords(one.at_ms)}`].filter(Boolean).join(" · "))), button({ class: "word", onclick: () => (sure ? dropGone(one) : (S.sure = `gone-${one.id}`, render())) }, sure ? "Really?" : "Delete for good"), small("Bring back", () => bringGone(one))); }) : h("p.none", {}, "Nothing here"))];

/** What the bots can use besides their model, and when it last worked. */
function connections() {
  return [title("Connections", "What your bots can use besides their model, and when it last worked."), addedCards(label), S.settings.added.rows.length > 0 && label("Comes with Bloody"), partCards(row), S.sources?.length > 0 && label("When it last worked"), sourceCard(), !S.sources?.length && h("div.apart"), hubCard(label, row, picker, word, [lookCard()]), serverCards(), h("div.known-links", { key: "known-links" }, word(S.known ? "Close" : "What each one can do", undefined, () => { S.known = !S.known; render(); }),
    S.known && h("div.card", {}, S.settings.known.map((one) => h("div.setting.known-link", { key: one.name }, h("b", {}, one.name), h("dl", {}, [["Reads", one.reads], ["Changes", one.changes], ["Events", one.events], ["Sign-in", one.signs]].map(([what, text]) => [h("dt", {}, what), h("dd", {}, text)])))))),
    searches(label, row, picker), h("p.hint.ask", {}, "Ask a bot for something new, such as “Add Kagi as a search” or “Make me a look in dark green”")];
}

const PAGES = { models, permissions, connections, memory, skills, general, look, web, server: () => serverPage(title, label, row, toggle), copies: () => copiesPage(title, label, row, word), projects: () => projectsPage(title, label, row, word, toggle), deleted };
/** The pages under their headings: [heading, its pages]. */
const tabGroups = () => [...new Set(tabs().map(([, , , group]) => group))].map((name) => [name, tabs().filter(([, , , group]) => group === name)]);
function settings() {
  const { tab } = S.route, ready = S.settings && S.account, inner = ready && tab ? (PAGES[tab] ?? models)() : undefined;
  if (phone()) {
    if (tab === "skills" && S.route.part) return subPage(S.shelf?.ours ? "About Bloody" : S.route.part, undefined, h("div.settings-inner", { key: S.route.part }, inner));
    if (tab) return subPage(TABS.find(([id]) => id === tab)?.[2] ?? "Settings", undefined, h("div.settings-inner", { key: tab }, inner));
    return h("div.sub", { key: "settings" }, h("header.head", {}, iconButton("left", "Back", () => go("/"), 20), h("b", {}, "Settings")), h("div.scroll", {}, tabGroups().map(([name, all]) => [h("h2.tab-group", { key: `group-${name}` }, name), h("div.card", { key: name }, all.map(([id, sign, text]) => button({ class: "choice", onclick: () => goSettings(id) }, icon(sign, 18), h("b.grow", {}, text), icon("right", 15))))])));
  }
  return h("div.settings", { key: "settings" }, h("nav", { "aria-label": "Settings" }, h("h1", {}, !docked() && iconButton("side", `Show the sidebar, ${CTRL} B`, showSide), "Settings"), h("div.tabs", { ref: showOpen }, tabGroups().map(([name, all]) => [h("h2.tab-group", { key: `group-${name}` }, name), all.map(([id, sign, text]) => button({ key: id, class: id === tab ? "on" : "", "aria-current": id === tab ? "page" : undefined, onclick: () => goSettings(id) }, icon(sign, 16), text))]))), h("div.scroll", { key: `${tab}/${S.route.part ?? ""}` }, h("div.settings-inner", {}, inner)));
}

// ---------- The first start, and a page without its key

const sleepy = Array.from({ length: 34 }, (_, i) => 30 + ((i * 37) % 23) + (i === 21 ? 46 : 0));
function setup() {
  if (!S.settings || !S.account) return h("div.wait");
  const a = S.account, wide = S.wide - 16, deep = Math.min(Math.max(118 + (S.high - 820) * 0.3, 80), 150), catalog = catalogOf({ provider: a.provider, base_url: a.base_url }), choose = catalog.models.length > 0 && !a.change;
  const typed = (a.find ?? "").trim(), fit = typed && choose ? fitting(a, typed, catalog.models.map((one) => `${one.name} ${one.id}`)) : undefined;
  const found = fit ? catalog.models.map((one) => [one, fit(`${one.name} ${one.id}`)]).filter(([, at]) => at).sort((x, y) => x[1].i - y[1].i).map(([one]) => one) : catalog.models;
  return h("div.setup", { key: "setup" }, drips(phone() ? S.wide : wide, deep, phone() ? sleepy.slice(12, 25) : sleepy, { shape: "drop", mood: choose ? "idle" : "sleep", size: 88, key: "drips" }), h("div.inner", { style: `padding-top: ${deep + 66}px` },
    h("h1", {}, choose ? "Pick a model" : "Bring a model"), h("p", {}, choose ? "Bloody is awake. This is what every new bot thinks with, and you can change it at any time." : `Bloody lives on ${yours()} and sleeps until it has a model to think with. Every bot you add later can have its own.`),
    choose ? [h("div.card.pad", {}, h("label.find", {}, icon("search", 16), h("input", { value: a.find ?? "", placeholder: `Search ${catalog.models.length} models`, "aria-label": "Search models", ref: phone() ? undefined : focused, oninput: (event) => { a.find = event.target.value; render(); }, onkeydown: (event) => { if (event.key === "Enter" && a.find?.trim()) { event.preventDefault(); chooseModel("every", catalog.choice, found[0]?.id ?? a.find.trim()); } } })), h("div.list", {}, found.map((one, i) => button({ key: one.id, class: `item strong ${i === 0 && a.find?.trim() ? "lit" : ""}`, onclick: () => chooseModel("every", catalog.choice, one.id) }, h("span.title.cut", {}, one.name), h("span.grow"), h("span.side", {}, one.context))), !found.length && button({ class: "item strong", onclick: () => chooseModel("every", catalog.choice, a.find.trim()) }, `Use the model ID “${a.find.trim()}”`))), word("Another provider or key", "undo", () => { a.change = true; render(); })]
      : [S.settings.plans.length > 0 && [plansLabel(), plansCard(), annexLine(), wholes(false)], label(S.settings.plans.length ? "Or with an API key" : "With an API key"), h("div.card.pad", {}, S.settings.providers.filter((one) => !one.runs).map((one) => one === serviceOf(a) ? h("div.opened", { key: one.id }, h("div.line-1", {}, h("b.grow", {}, one.name), h("span", {}, a.busy ? "Asking for the models" : one.brief)), keyForm(one)) : button({ key: one.id, class: "choice", onclick: () => showProvider({ provider: one.id, base_url: one.base_url }, true) }, h("b.grow", {}, one.name), h("span.side", {}, one.brief), icon("right", 14))))]));
}

function locked() {
  const put = (event) => { event.preventDefault(); if (!unlock(event.target.elements[0].value)) { S.badKey = S.paired ? "That is no code. It looks like K7QF-3MXP" : "That has no key in it. Copy the whole address."; render(); } };
  if (S.paired) return h("div.setup.locked", { key: "locked" }, drips(S.wide, 96, phone() ? sleepy.slice(12, 25) : sleepy, { shape: "drop", mood: S.pairing ? "work" : "sleep", size: 88, key: "drips" }), h("div.inner", { style: "padding-top: 162px" }, h("h1", {}, S.pairing ? "One moment" : "Let this device in"), h("p", {}, S.pairing ? "This device gets a key of its own." : "On a device that is in already, open Settings, then Web access, and choose Add a device. On the server itself, run bloody-gateway pair."),
    !S.pairing && h("form.typed", { onsubmit: put }, field({ placeholder: "The code, such as K7QF-3MXP", "aria-label": "Code", autocapitalize: "characters", autocomplete: "off", spellcheck: false, ref: phone() ? undefined : focused }), h("button.connect", { type: "submit" }, "Let it in")), S.badKey && h("p.bad", { role: "alert" }, S.badKey)));
  return h("div.setup.locked", { key: "locked" }, drips(S.wide, 96, phone() ? sleepy.slice(12, 25) : sleepy, { shape: "drop", mood: "sleep", size: 88, key: "drips" }), h("div.inner", { style: "padding-top: 162px" }, h("h1", {}, "It needs the key"), h("p", {}, "In Bloody on your computer, open Settings, then Web access, and copy the address. The key is the part after #."),
    h("form.typed", { onsubmit: put }, field({ placeholder: "Paste the whole address", "aria-label": "Address with the key", autocapitalize: "off", ref: focused }), h("button.connect", { type: "submit" }, "Open")), S.badKey && h("p.bad", { role: "alert" }, S.badKey)));
}

// ---------- A new bot, and what else lies on top

function draft() {
  const d = S.draft;
  if (!d) return undefined;
  const text = d.name.trim(), shut = closeDraft, config = configOf(d);
  return h("div.over-all.top", { key: "draft" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.new-bot", { role: "dialog", "aria-label": "New bot" },
    h("div.top-line", {}, face(d.shape, phone() ? 80 : 104, "idle"), h("label", {}, h("span", {}, "New bot"), h("input", { value: d.name, placeholder: "Its name", maxlength: 24, autocomplete: "off", ref: focused, oninput: (event) => { d.name = event.target.value; render(); }, onkeydown: enter(makeBot) })), iconButton("x", "Close", shut, 16)),
    shapes(d.shape, (shape) => { d.shape = shape; render(); }, "eight"), h("h2", {}, "What is it for?"),
    area({ class: "field", value: d.soul, placeholder: "Tell it what to do and how, the way you would tell a person", "aria-label": "What is it for", oninput: (event) => { d.soul = event.target.value; render(); } }),
    h("div.from", {}, h("span", {}, "Or start with"), (S.settings?.templates ?? []).map((one) => button({ class: "pill", onclick: () => { const { soul, job, shape, name } = d; if (soul.trim() && !S.settings.templates.some((other) => other.soul === soul)) tell("Replaced what you wrote", () => { Object.assign(d, { soul, job, shape, name }); render(); }); Object.assign(d, { name: d.name.trim() && !S.settings.templates.some((other) => other.name === d.name) ? d.name : one.name, shape: one.shape, job: one.job, soul: one.soul }); render(); } }, one.title))),
    d.problem && h("p.bad", {}, d.problem),
    h("div.dialog-foot", {}, chip("cpu", modelName(config, config.model), (event) => openMenu(event, { kind: "model", whose: "draft" }), true, "model"), chip("shield", approvalsName(config.approvals), (event) => openMenu(event, { kind: "mode", whose: "draft" })), h("span.grow"), button({ class: "create", disabled: !text || d.busy, onclick: makeBot }, h("span.cut", {}, text ? `Create ${text}` : "Create it")))));
}

/** What a bot reads instead of the older messages. */
function foldDialog(d) {
  const shut = () => { S.skill = undefined; render(); }, { name } = openBot();
  return h("div.over-all.top", { key: "fold" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.skill", { role: "dialog", "aria-label": "Summary of the earlier messages" }, h("h2", {}, "Summary of the earlier messages"),
    h("p", {}, `${name} reads this instead of the ${d.fold.messages} messages above it`),
    area({ class: "field", value: d.text, placeholder: `What ${name} has to know about them`, "aria-label": "Summary", ref: phone() ? undefined : focused, oninput: (event) => { d.text = event.target.value; render(); } }),
    h("div.acts", {}, h("span.grow"), small("Cancel", shut), small("Save", saveFold, true))));
}

/** An offered skill, to change it before it is saved. */
function skillDialog() {
  const d = S.skill;
  if (!d) return undefined;
  if (d.fold) return foldDialog(d);
  if (d.pull) return pullDialog(d);
  const shut = () => { S.skill = undefined; render(); }, put = () => takeOffer(d.offer, d), type = (name) => (event) => { d[name] = event.target.value; d.problem = ""; render(); };
  return h("div.over-all.top", { key: "skill" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.skill", { role: "dialog", "aria-label": "Edit the skill" }, h("h2", {}, "Edit the skill"),
    !d.saved && h("label", {}, "Name", field({ value: d.name, autocapitalize: "off", ref: focused, oninput: type("name"), onkeydown: enter(put) })), h("label", {}, "When to use it", field({ value: d.description, ref: d.saved ? focused : undefined, oninput: type("description"), onkeydown: enter(put) })), h("label", {}, "What to do", area({ class: "field", value: d.body, oninput: type("body") })),
    d.problem && h("p.bad", {}, d.problem), h("div.acts", {}, h("span.grow"), small("Cancel", shut), small("Save skill", put, true))));
}

/** The place in a document that an answer points to. */
function sourceDialog() {
  const d = S.source;
  if (!d) return undefined;
  const shut = () => { S.source = undefined; render(); }, quote = d.words.trim();
  const page = /^https?:/.test(d.path);
  const note = d.old ? "The file changed or moved since the bot read it. This is what the bot read." : !d.found ? `The bot quotes “${quote}”, which is not word for word on this ${d.paged ? "page" : "part"}.${d.seen ? " It was read from a picture, so there may be mistakes." : ""}` : d.seen ? "Read from a picture, so there may be mistakes" : "";
  return h("div.over-all.top", { key: "source" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.source-page", { role: "dialog", "aria-label": d.name },
    h("header", {}, icon(page ? "globe" : "file", 16), h("h2.cut", { title: d.path }, d.name), h("span.grow"), page && h("a.word", { href: d.path, target: "_blank", rel: "noopener noreferrer" }, "Open the page"), iconButton("x", "Close", shut)),
    note && h("p.note", {}, note),
    h("div.paper.work", { key: `page-${d.page}`, tabindex: 0, ref: (node, fresh) => { focused(node, fresh); if (fresh) requestAnimationFrame(() => node.querySelector("mark")?.scrollIntoView({ block: "center" })); } }, d.passages.length ? passages(d.passages) : h("p.none", {}, "There is no text here")),
    d.count > 1 && h("footer", {}, h("span", {}, `${d.paged ? "Page" : "Part"} ${d.page} of ${d.count}`), h("span.grow"), iconButton("left", "Previous", () => turnPage(-1), 16, d.page === 1 ? "off" : ""), iconButton("right", "Next", () => turnPage(1), 16, d.page === d.count ? "off" : ""))));
}

function renameDialog() {
  const e = S.edit;
  if (e?.kind !== "rename" || docked() || (S.drawer && !phone())) return undefined;
  const put = () => rename(e.bot, e.id, e.text), shut = () => { S.edit = undefined; render(); };
  return h("div.over-all.top", { key: "rename" }, h("div.veil.dim", { onclick: shut }), h("div.dialog", { role: "dialog", "aria-label": "Rename" }, h("h2", {}, "Name of the session"), field({ value: e.text, "aria-label": "Name of the session", ref: focused, oninput: (event) => { e.text = event.target.value; }, onkeydown: enter(put) }), h("div.acts", {}, h("span.grow"), small("Cancel", shut), small("Rename", put, true))));
}

/** Going back in a session takes files along, so it says which ones. */
function rewindDialog() {
  const turn = S.rewind;
  if (!turn) return undefined;
  const shut = () => { S.rewind = undefined; render(); }, files = S.talk.changed.filter((file) => !file.locked && file.turns.some((at) => at >= turn.at_ms)), after = S.talk.turns.filter((one) => one.at_ms >= turn.at_ms);
  const ran = (pieces) => pieces.some((piece) => piece.Do?.did.tool === "run_command" || (piece.Help && ran(piece.Help.pieces)));
  return h("div.over-all.top", { key: "rewind" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.asks-first", { role: "alertdialog", "aria-label": "Rewind to before this message?" }, h("h2", {}, "Rewind to before this message?"),
    h("p", {}, files.length === 1 ? "This file goes back to how it was:" : `These ${files.length} files go back to how they were:`), h("ul.paths", {}, files.slice(0, 6).map((file) => h("li.cut", {}, file.label)), files.length > 6 && h("li", {}, `and ${files.length - 6} more`)),
    h("p", {}, `${after.some((one) => ran(one.work)) ? "What commands did to files that Git leaves out stays as it is. " : ""}What was said since is kept in “${keptName()}”, so nothing is lost.`),
    h("div.acts", {}, h("span.grow"), small("Cancel", shut), button({ class: "small main", ref: focused, onclick: () => rewind(turn, true) }, "Rewind"))));
}

/** An undo of what a command changed says first what it does. */
function undoDialog() {
  if (!S.undoing) return undefined;
  const { plan, path, turn } = S.undoing, shut = () => { S.undoing = undefined; render(); }, title = plan.rows.length === 1 ? "Undo this change?" : `Undo these ${plan.rows.length} changes?`;
  return h("div.over-all.top", { key: "undoing" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.asks-first.undoing", { role: "alertdialog", "aria-label": title }, h("h2", {}, title), h("p", {}, plan.about),
    h("ul.paths", {}, plan.rows.map((row) => h("li", { key: row.path, class: row.state === "stays" ? "stays" : "" }, h("span.cut", { title: row.path }, row.label), row.note && h("small", {}, row.note), row.state === "changes" && row.added > 0 && h("small.add", {}, `+${row.added}`), row.state === "changes" && row.removed > 0 && h("small.del", {}, `−${row.removed}`)))),
    h("p", {}, plan.rest), h("div.acts", {}, h("span.grow"), small("Cancel", shut), button({ class: "small main", ref: focused, onclick: () => undo(path, turn, true) }, "Undo"))));
}

function toast() {
  const t = S.toast;
  if (!t) return undefined;
  return h("div.toast", { key: "toast", role: t.bad ? "alert" : "status", class: t.bad ? "bad" : "" }, t.bot ? face(mate(t.bot).bot.shape, 24, t.mood) : t.bad && icon("x", 16, { heavy: true }), h("span.words", { class: t.title ? "two" : "" }, t.title && h("b.cut", {}, t.title), t.title ? h("span.cut", {}, t.text) : t.text), t.undo && small(t.word ?? "Undo", () => { shutToast(); t.undo(); }), t.open && small("Open", () => { shutToast(); t.open(); }), iconButton("x", "Close this message", shutToast, 14));
}

export function page() {
  if (S.locked) return locked();
  if (!S.home) return h("div.wait", { key: "wait" }, S.away && h("p", {}, "Cannot reach Bloody. Is it still open on your computer?"));
  const small = phone(), { page: which, id } = S.route, top = [renameDialog(), rewindDialog(), undoDialog(), draft(), skillDialog(), actionDialog(), sourceDialog(), shownDialog(), folderDialog(), palette(), menu(), toast(), S.away && h("div.toast.away", { key: "away", role: "status" }, h("i.dot"), "Cannot reach Bloody. Trying again")];
  if (!hasModel()) { if (!S.settings || !S.account) import("/app.js").then((app) => { if (!S.asking) { S.asking = true; app.loadSettings().finally(() => { S.asking = false; }); } }); return [h("main.panel.alone", { key: "panel" }, setup()), ...top]; }
  const inner = which === "waiting" ? inbox() : which === "settings" ? settings() : which === "bot" ? botPage() : which === "home" ? phoneHome() : id ? session() : small ? phoneBotStart() : start();
  return [docked() && sidebar(), S.wide < 960 && S.drawer && h("div.drawer", { key: "drawer" }, h("div.veil.dim", { onclick: () => { S.drawer = false; render(); } }), sidebar()), h("main.panel", { key: "panel", class: !small && !docked() ? "alone" : "" }, inner, which === "bot" && !small && !docked() && h("div.show-side.plain", { key: "show-side" }, iconButton("side", `Show the sidebar, ${CTRL} B`, showSide))), ...top];
}
