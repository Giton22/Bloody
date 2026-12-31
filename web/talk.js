// The start page and a session: what was said, what was done, and the field for the next message.
import { ends, slide, wary } from "/slide.js";
import { ALT, CTRL, ago, agoWords, area, bleeding, button, count, drips, face, focused, folderName, h, icon, iconButton, lasts, small } from "/kit.js";
import { canRead, readOut } from "/aloud.js";
import { asker } from "/far.js";
import { eventInTalk } from "/events.js";
import { stopStay, chat, goChat, inChat, isUnseen, sessionsOf, tell, dropAgain, ownReply, refuse, agentOf, configHere, worker, askAgentFolder, goOnLater, signIn, toBook, go, settleCheaper, ruleStep, beginGoal, dropGoal, goalOf, turnGoal, pauseAll, pageWide, showSide, docked, S, asksAboutLines, dropRemark, goOnWith, isOpenRemark, keepRemark, remarkOn, saysInstead, startRemark, stopHelp, again, edit, fork, findNext, findText, stopFind, review, rewind, attach, bots, busy, cancelRedo, configOf, copyText, decide, dropOffer, earlier, focusWrite, forget, goBot, goConnection, goPage, goSession, goSettings, goWaiting, info, loadChanges, mate, matters, modelName, moodOf, openBot, phone, render, roomy, saveNote, scrolled, send, stop, turnOf, undo, unfold, unfoldEnd, unqueue, sendWaiting, tellWaiting, suggest, terms, takeOffer, openSource, openProof, checkAgain, openPage, pageShows, shutPage, takePage, saveAs, shrink, readings, toCalendar, remind, dropPlan, setting } from "/app.js";
import { inboxRow, matterTitle } from "/inbox.js";
import { newBot, openMenu, pickHere } from "/menus.js";
import { isShown, shot, shots } from "/shown.js";
import { madeCard } from "/making.js";
import { codeCard, ownJob } from "/coding.js";

// ---------- The field for messages

const APPROVALS = { ask: "Asks first", edits: "Edits freely", auto: "Acts by itself" };
/** The usual one first. */
export const MODES = ["auto", "edits", "ask"];
export const approvalsName = (mode) => APPROVALS[mode] ?? APPROVALS.ask;
export const approvalsNote = (mode) => ({ edits: "Changes files in its places. Asks before commands.", auto: "Works without questions, with all of your rights" })[mode] ?? "Reads in its places. Asks before every change and command.";

export const chip = (name, text, menu, more = true, room = "") => button({ class: `chip ${room}`, title: text, "aria-label": more ? undefined : text, onclick: menu }, icon(name, 15), text && h("span.cut", {}, text), more && icon("down", 12));

/** The requests that fit what follows a "/" at the start. Their names have spaces. */
function command(before) {
  if (!/^\/[^\n]{0,39}$/.test(before)) return undefined;
  const words = ` ${before.slice(1).trim().toLowerCase()}`, list = S.home.actions.filter((one) => ` ${one.name.toLowerCase()}`.includes(words));
  return list.length ? { from: before.length, list, asks: true } : undefined;
}
/** The blanks of the request in the field that nobody filled in yet, such as "[text]". */
const openBlanks = () => (S.blanks ?? []).filter((blank) => S.text.includes(blank));
/** Marks the next open blank, or the one that is asked for. False if there is no other one. */
export function fillNext(only) {
  const node = document.getElementById("write"), list = only ? [only] : openBlanks();
  if (!node || !list.length) return false;
  const find = (from) => list.map((blank) => [S.text.indexOf(blank, from), blank.length]).filter(([at]) => at >= 0).sort((x, y) => x[0] - y[0])[0], next = find(node.selectionEnd) ?? find(0);
  if (!next || (next[0] === node.selectionStart && next[0] + next[1] === node.selectionEnd && document.activeElement === node)) return false;
  node.focus(); node.setSelectionRange(next[0], next[0] + next[1]);
  return true;
}
/** A press on a blank marks all of it, so that typing takes its place. */
function markBlank(node) {
  const at = node.selectionStart;
  if (at !== node.selectionEnd) return;
  for (const blank of openBlanks()) for (let from = node.value.indexOf(blank); from >= 0; from = node.value.indexOf(blank, from + 1)) if (from < at && at < from + blank.length) { node.setSelectionRange(from, from + blank.length); return; }
}
const bare = (blank) => blank.slice(1, -1);
const FILE_WORDS = /^(files?|text|documents?|doc|attachment|pictures?|photos?|image|screenshot|pdf|pages?|message|mail|email|letter|report|receipt|invoice|contract|table|spreadsheet|notes|article|paper|transcript)$/i;
/** The blank that a file stands for, as `blank_of_file` in core/plugins.blood says. */
const fileBlank = () => { const open = openBlanks(); if (S.blanks?.length === 1) return open[0]; const fits = open.filter((blank) => bare(blank).split(" ").some((word) => FILE_WORDS.test(word))); return fits.length === 1 ? fits[0] : undefined; };
const stillOpen = (files) => { const filled = files ? fileBlank() : undefined; return openBlanks().filter((blank) => blank !== filled); };
/** A request that goes with a file is about that file where its blank is. */
export const aboutFiles = (text) => { const blank = fileBlank(); return blank ? text.replaceAll(blank, "(see what is attached)") : text; };
/** True once for a message with an open blank, which is marked then. A file fills the one that is about it. */
export function wantsBlank(file) {
  const [first] = stillOpen(file);
  if (!first) return false;
  // It was sent again, so that is settled.
  if (S.asIs === S.text) { S.toast = undefined; return false; }
  S.asIs = S.text;
  fillNext(first);
  tell(`“${bare(first)}” is not filled in yet. Send again to leave it like that`);
  return true;
}
const blankChips = () => { const open = stillOpen(S.files.length > 0); return S.blanks?.length > 1 && open.length > 0 && h("div.blanks", { key: "blanks" }, h("span", {}, "Still to fill in"), open.map((blank) => button({ key: blank, onclick: () => fillNext(blank) }, h("span.cut", {}, bare(blank)))), !phone() && h("kbd", {}, "Tab")); };
/** Puts a request into the field, with the first blank marked. What was written after `from` goes into it. */
export function request(one, from = 0) {
  // A request in which nothing was filled in makes room for another one.
  const open = S.home.actions.some((other) => other.blank && `${other.before}${other.blank}${other.after}`.trim() === S.text.trim());
  const rest = open ? "" : S.text.slice(from).trim(), text = rest && !one.blank ? `${one.before} ${rest}` : `${one.before}${rest || one.blank}${one.after}`;
  const next = rest || !one.blank ? /\[[^\]\n]{2,60}\](?!\()/.exec(one.blank ? one.after : "") : undefined, start = rest && one.blank ? one.before.length + rest.length : 0;
  const mark = !rest && one.blank ? [one.before.length, one.before.length + one.blank.length] : next ? [start + next.index, start + next.index + next[0].length] : [text.length, text.length];
  S.menu = undefined; S.text = text; S.asIs = "";
  S.blanks = [...new Set(`${one.before}${one.blank}${one.after}`.match(/\[[^\]\n]{2,60}\](?!\()/g) ?? [])];
  render();
  requestAnimationFrame(() => { const node = document.getElementById("write"); node?.focus(); node?.setSelectionRange(...mark); });
}
/** The bot whose name begins before the caret, after an "@", or a request after a "/". */
function mention(node) {
  const before = node.value.slice(0, node.selectionStart), found = /(^|\s)@([^\s@]{0,24})$/.exec(before);
  if (node.selectionStart !== node.selectionEnd) return undefined;
  if (!found) return command(before);
  const list = bots().filter((row) => row.bot.id !== S.route.bot && row.bot.name.toLowerCase().startsWith(found[2].toLowerCase()) && row.bot.name.toLowerCase() !== found[2].toLowerCase());
  return list.length ? { from: before.length - found[2].length - 1, list } : undefined;
}
function follow(node) {
  const found = mention(node);
  if (found) S.menu = { kind: "mention", at: Math.min(S.menu?.kind === "mention" ? S.menu.at : 0, found.list.length - 1), anchor: node.closest(".composer"), ...found };
  else if (S.menu?.kind === "mention") S.menu = undefined;
}
/** Writes the name of a bot in place of the "@" at `from`, and of what is typed after it. */
export function name(bot, from) {
  const node = document.getElementById("write");
  S.text = `${node.value.slice(0, from)}@${bot.name} ${node.value.slice(node.selectionStart)}`;
  const to = from + bot.name.length + 2;
  S.menu = undefined;
  render();
  requestAnimationFrame(() => { node.focus(); node.setSelectionRange(to, to); });
}

function typed(event) {
  if (event.isComposing) return;
  if (S.menu?.kind === "mention" && ["ArrowUp", "ArrowDown", "Enter", "Tab"].includes(event.key)) {
    event.preventDefault();
    const n = S.menu.list.length;
    if (event.key === "ArrowUp") S.menu.at = (S.menu.at + n - 1) % n;
    else if (event.key === "ArrowDown") S.menu.at = (S.menu.at + 1) % n;
    else if (S.menu.asks) { request(S.menu.list[S.menu.at], S.menu.from); return; } else { name(S.menu.list[S.menu.at].bot, S.menu.from); return; }
    render();
    return;
  }
  if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && fillNext()) { event.preventDefault(); return; }
  // On a phone the key on the keyboard makes a new line, and the round button sends.
  if (event.key === "Enter" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !matchMedia("(pointer: coarse)").matches) { event.preventDefault(); if (event.altKey) tellNow(); else send(); }
  if (event.key === "ArrowUp" && !S.text && !S.redo && S.talk?.queue.length) { event.preventDefault(); unqueue(S.talk.queue.at(-1).id, true); }
}

export const fileChips = (files, open) => files.length > 0 && h("div.files", { key: "files" }, files.map((file, i) => h("div.file", { class: `${open ? "open" : ""} ${file.loading ? "loading" : ""} ${file.state === "large" || file.state === "unread" ? "off" : ""}` },
  open && isShown(file) ? shot(file, files.filter(isShown), "", "tiny") : icon(file.picture ? "image" : "file", 14), h("span.cut", { title: file.path }, file.name), file.about && (open && file.charset && file.charset !== "utf-8" ? button({ class: "letters", "aria-label": `${file.about}. Pick other letters`, onclick: async (event) => { const { currentTarget } = event, list = await readings(file).catch(() => []); if (list.length) openMenu({ currentTarget, stopPropagation() {}, preventDefault() {} }, { kind: "letters", file, list }); } }, file.about, icon("down", 11)) : h("span.about", {}, file.about)), open && file.state === "large" && button({ class: "word", onclick: () => shrink(file) }, "Send a smaller copy"), open && !file.loading && iconButton("x", `Leave out ${file.name}`, () => { S.files = S.files.filter((_, k) => k !== i); render(); }, 12, "tiny"))));

function pickFiles() {
  const field = Object.assign(document.createElement("input"), { type: "file", multiple: true });
  field.onchange = () => attach([...field.files]);
  field.click();
}

/** What was written about lines of the changes, where it is about to be sent. */
const remarkChips = () => S.remarks.length > 0 && h("div.files", { key: "remarks" }, S.remarks.map((one) => { const place = `${one.label.split("/").pop()}:${one.line}`; return h("div.file.open.about-line", { key: `${one.path}:${one.mark}${one.line}` }, button({ class: "place", title: `${one.label}:${one.line}`, onclick: () => startRemark(one) }, icon("pen", 13), h("code.cut", {}, place), h("span.cut", {}, one.text.trim())), iconButton("x", `Leave out the remark about ${place}`, () => dropRemark(one), 12, "tiny")); }));

const tellNow = () => send(undefined, undefined, false, undefined, true);

/** A click beside the buttons is meant for the field. */
const toWrite = (event) => { if (!event.target.closest("button, a, input, textarea, .file")) focusWrite(); };

function composer(tall) {
  const bot = openBot(), config = configOf(bot), works = busy(), narrow = phone(), slim = narrow && S.route.id;
  const said = !asksAboutLines() && remarkChips(), ready = Boolean(S.text.trim() || S.files.length || said);
  const hint = works ? (narrow ? "Add something" : "Add something, for now or for later") : S.route.page === "home" && chat() ? `Message ${mate(chat().bot).bot.name}` : S.route.id ? `Reply to ${bot.name}` : narrow ? `Ask ${bot.name}` : `Ask ${bot.name} to do something`;
  const round = works
    ? button({ class: "round lit", "aria-label": "Stop", title: "Stop, Esc", onclick: stop }, h("i.square"))
    : button({ class: `round ${ready ? "lit" : ""}`, disabled: !ready, "aria-label": "Send", title: "Send, Enter", onclick: () => send() }, icon("up", narrow ? 19 : 17, { heavy: true }));
  const write = area({ key: "write", id: "write", class: "write", value: S.text, placeholder: hint, "aria-label": "Message", style: tall && !narrow ? "min-height: 48px" : "", enterkeyhint: "enter", oninput: (event) => { S.text = event.target.value; follow(event.target); render(); }, onkeydown: typed, onclick: (event) => { markBlank(event.target); follow(event.target); render(); } }), blanks = blankChips();
  const redo = S.redo && h("div.redo", { key: "redo" }, icon("pen", 14), h("span.cut.grow", {}, S.redo.waited ? "Changes a message that waits" : S.redo.says), button({ class: "small", onclick: cancelRedo }, "Cancel", !narrow && !S.talk?.asks.length && h("kbd", {}, "Esc")));
  const rests = S.home.paused > 0 && h("div.redo.rests", { key: "paused" }, icon("clock", 14), h("span.cut.grow", {}, `All bots are paused${S.running.length ? `, ${S.running.length} still ${S.running.length === 1 ? "stops" : "stop"}` : ""}`), button({ class: "small", onclick: () => pauseAll(false) }, "Resume"));
  const now = terms(), kept = (now.brief || now.no_notes) && !S.redo && h("div.redo", { key: "terms" }, icon("shield", 14), h("span.cut.grow", {}, now.brief ? (now.no_notes ? "Keeps nothing, and memory is left out" : narrow ? "Gone when you leave it" : "Keeps nothing, gone when you leave it") : "Memory is left out"), button({ class: "small", onclick: (event) => openMenu(event, { kind: "goes" }) }, "Change"));
  const agent = agentOf(), bare = agent && !S.folder, news = agent && !mate(bot.id).sessions.some((one) => mate(bot.id).agent || one.terms?.works?.maker === worker().maker), wrong = !bare && agent?.problem;
  const says = bare ? h("div.redo.rests", { key: "agent" }, icon("folder", 14), h("span.cut.grow", {}, `Choose the folder that ${agent.runs} works in`), button({ class: "small", onclick: askAgentFolder }, phone() ? "Choose" : "Choose a folder"))
    : wrong && !mate(bot.id).agent ? h("div.redo.rests", { key: "agent" }, icon("folder", 14), h("span.grow", {}, wrong), button({ class: "small", onclick: askAgentFolder }, "Choose"))
    : agent && !S.route.id && h("div.redo.rests.agent", { key: "agent" }, icon("shield", 14), h("span.grow", {}, news ? `${agent.mode.note}. ${agent.note}` : agent.mode.note));
  if (works && ready) {
    // Where it works and with what is settled by now. Only when it hears this is open.
    const later = button({ class: "later", onclick: () => send() }, innerWidth < 430 ? "After this" : "When this is done", !narrow && h("kbd", {}, "Enter")), now = button({ class: "later now", onclick: tellNow }, "Tell it now", !narrow && h("kbd", {}, `${ALT} Enter`));
    const foot = h("div.tools", { key: "tools" }, chip("clip", narrow ? "" : "Attach", pickFiles, false, "plain"), h("span.grow"), button({ class: "round halt", "aria-label": "Stop", title: "Stop, Esc", onclick: stop }, h("i.square")), later, now);
    return h("div.composer", { key: "composer", onclick: toWrite }, rests, redo, kept, said, fileChips(S.files, true), write, blanks, foot);
  }
  // On a phone one line is enough until somebody types more than that.
  if (slim) return h("div.composer.slim", { key: "composer" }, rests, says, redo, kept, said, fileChips(S.files, true), h("div.one", {}, iconButton("clip", "Attach", pickFiles, 20), write, round), blanks);
  return h("div.composer", { key: "composer", onclick: toWrite }, rests, says, redo, kept, said, fileChips(S.files, true), write, blanks,
    h("div.tools", { key: "tools" },
      chip("clip", narrow ? "" : "Attach", pickFiles, false, "plain"),
      chip("folder", bare ? "No folder" : folderName(S.folder), (event) => openMenu(event, { kind: "folder" })),
      !narrow && chip("shield", agent?.mode.name ?? approvalsName(config.approvals), (event) => openMenu(event, { kind: "mode", whose: "bot" })),
      h("span.grow"),
      chip("cpu", agent?.model ?? modelName(config, config.model), (event) => openMenu(event, { kind: "model", whose: "bot" }), true, "model"),
      round));
}

// ---------- The start page

const quiet = (n, long) => Array.from({ length: n }, (_, i) => 30 + ((i * 37) % 23) + (i === long ? 46 : 0));

/** What a session is about right now, and when. */
function gist(one) {
  const turn = turnOf(one.id);
  const what = turn?.asks || (turn ? "Works on it" : one.state === "failed" ? "Could not finish" : one.state === "stopped" ? "Stopped by you" : one.last);
  return { turn, what, note: turn?.asks ? "Asks" : turn ? lasts(turn.began_ms) : ago(one.updated_ms) };
}

/** Work of a bot in the sessions of others: [the turn, whose session, its title]. */
export const helps = (bot) => S.running.filter((turn) => turn.bot === bot && (info(turn.session)?.bot ?? bot) !== bot).map((turn) => [turn, mate(info(turn.session).bot).bot, info(turn.session).title]);

/** What the bots did while nobody looked: the end of jobs, questions, and what went wrong. */
const awayNews = () => matters().filter((one) => one.kind !== "held");
function away(news, shown) {
  return h("div.again.away", { key: "away" }, h("div.over", {}, h("h2.grow", {}, "While you were away"), button({ class: "word", onclick: goWaiting }, news.length > shown ? `See all ${news.length}` : "See all")),
    news.slice(0, shown).map((one) => { const bot = asker(one, mate), mood = { approval: "asks", failed: one.halt?.kind === "limit" ? "idle" : "stuck", cut: "idle" }[one.kind] ?? "done"; return button({ key: `${one.kind}-${one.session || one.job}`, class: "pick", onclick: () => (one.session && !one.far ? goSession(one.owner, one.session) : goWaiting()) }, h("span.sign-of", {}, (one.by_itself && one.kind === "done") || one.kind === "missed" ? icon("clock", 16) : face(bot.shape, 20, mood)), h("b.cut", {}, matterTitle(one)), h("span.what.cut", {}, one.kind === "approval" ? (one.ask.question.kind === "run" ? one.ask.question.detail : one.title) : one.kind === "cut" ? one.title : one.text), one.kind === "approval" && h("i.dot"), h("small", {}, one.at_ms ? ago(one.at_ms) : "")); }));
}

function pickUp(row, most, told = []) {
  const others = helps(row.bot.id), goals = (row.goals ?? []).filter((one) => one.goal.state === "open"), goalIn = (id) => goals.find((one) => one.goal.session === id);
  const bare = S.home.bare.some((one) => one.toLowerCase() === S.folder.toLowerCase());
  if (!row.sessions.length && !others.length) return h("div.again", {}, h("div.over", {}, h("span.grow", {}, "Something to begin with"), bare && button({ class: "word", onclick: pickHere }, "Pick a folder to work in")), (bare ? row.bare_ideas : row.ideas).map((idea) => button({ class: "pick", onclick: () => suggest(idea) }, h("b", {}, idea))));
  const steps = row.days.reduce((a, b) => a + b, 0), fresh = sessionsOf(row).filter((one) => !told.includes(one.id)), quietOnes = fresh.filter((one) => !turnOf(one.id)), order = [...fresh.filter((one) => turnOf(one.id)), ...goals.map(({ goal }) => quietOnes.find((one) => one.id === goal.session)).filter(Boolean), ...quietOnes.filter((one) => !goalIn(one.id))];
  if (!order.length && !others.length) return undefined;
  return h("div.again", {}, h("div.over", {}, h("span.grow", {}, "Pick up again"), steps > 0 && `28 days, ${count(steps, "step")}`),
    others.map(([turn, owner, title]) => button({ key: `help-${turn.session}`, class: `pick ${turn.asks ? "asks" : ""}`, onclick: () => goSession(owner.id, turn.session) }, h("b.cut", {}, `For ${owner.name}`), h("span.what.cut", {}, turn.asks || title), h("i.dot"), h("small", {}, turn.asks ? "Asks" : lasts(turn.began_ms)))),
    order.slice(0, Math.max(most - others.length, 0)).map((one) => { const { turn, what, note } = gist(one), aim = !turn && goalIn(one.id); return button({ key: one.id, class: `pick ${turn?.asks ? "asks" : ""}`, onclick: () => goSession(row.bot.id, one.id) }, aim && h("span.sign-of", { title: "A goal" }, icon("flag", 15)), h("b.cut", {}, aim ? aim.goal.title : one.title), h("span.what.cut", {}, aim ? aim.brief : what), turn && h("i.dot"), h("small", {}, note)); }));
}

export function start() {
  const row = mate(S.route.bot), steps = row.days.reduce((a, b) => a + b, 0), wide = pageWide(), high = S.high - 16;
  const deep = Math.min(Math.max(262 + (high - 804) * 0.55, 116), 380);
  const days = [...(steps ? row.days : quiet(28, 19)), 0], small = wide < 568;
  const news = awayNews(), all = high - deep - 104 - 82 - 122 - 70 - (S.home.config.acts_news ? 132 : 0), shown = Math.min(news.length, 3, Math.max(Math.floor(all / 40), 0)), room = all - (shown && 54 + 40 * shown);
  return h("div.start", { key: `start-${row.bot.id}` }, drips(wide, deep, days, { shape: row.bot.shape, mood: "idle", size: 84, key: "drips" }),
    !docked() && h("div.show-side", {}, iconButton("side", `Show the sidebar, ${CTRL} B`, showSide)),
    h("div.column", { style: `padding-top: ${deep + 104}px` }, h("h1", { class: small ? "smaller" : "" }, "What needs doing?"), composer(true), actsNews(), shown > 0 && away(news, shown), room >= 40 && pickUp(row, Math.min(Math.floor(room / 40), 5), news.slice(0, shown).map((one) => one.session))));
}

/** Says once that the bots of this home stopped asking. The words are the ones of core/config.blood. */
const actsNews = () => S.home.config.acts_news && h("section.plan.acts-news", { key: "acts-news", "aria-label": "Bots act by themselves now" }, h("div.grow", {}, h("b", {}, "Bots act by themselves now"), h("p", {}, "They work without asking first, with all of your rights, for as long as it takes, and stop when several tries bring nothing new. Messages to others, payments, releases and what a service deletes for good still wait for your yes.")),
  h("div.acts", {}, small("Ask me first again", () => setting("acts_news", "ask")), small("Fine", () => setting("acts_news", "fine"), true)));

/** A phone begins with every bot. */
export function phoneHome() {
  const row = mate(S.route.bot), days = row.days.reduce((a, b) => a + b, 0) ? row.days.slice(-12) : quiet(12, 7);
  if (!Math.max(...days)) days.splice(0, 12, ...quiet(12, 7));
  return h("div.phone-start", { key: "home" }, drips(S.wide, Math.min(178, S.high * 0.21), days, { shape: row.bot.shape, mood: "idle", size: 76, solid: 50, bar: 96, key: `drips-${row.bot.id}` }),
    h("div.scroll", {}, h("h1", {}, "What needs doing?"), actsNews(), matters().length > 0 && inboxRow(goWaiting), chatRow("phone"),
      bots().map((one) => {
        const own = sessionsOf(one), last = own.find((s) => turnOf(s.id)) ?? own[0], turn = S.running.find((t) => t.bot === one.bot.id && !inChat(t.session)), mood = moodOf(one), now = last && gist(last);
        return button({ key: one.bot.id, class: "who", onclick: () => (turn ? goSession(info(turn.session)?.bot ?? one.bot.id, turn.session) : goBot(one.bot.id)) }, face(one.bot.shape, 40, mood),
          h("span.about", {}, h("b.cut", {}, one.bot.name), h("span.cut", {}, turn ? turn.asks || `Works on ${info(turn.session)?.title ?? "it"}` : now ? now.what : one.bot.job || "Nothing to do yet")), h("small", { class: mood === "asks" ? "asks" : "" }, turn?.asks ? "Asks" : turn ? lasts(turn.began_ms) : now?.note));
      }),
      button({ class: "who new", onclick: newBot }, h("span.ring", {}, icon("plus", 18)), h("span.about", {}, h("b", {}, "New bot")))),
    h("div.foot", {}, composer()), h("div.corner", {}, iconButton("search", "Search", () => { S.palette = { text: "", at: 0, hits: [], notes: [] }; render(); }, 20), iconButton("gear", "Settings", () => goSettings(), 20)));
}

/** One bot on a phone: its sessions, and the field for a new one. */
export function phoneBotStart() {
  const row = mate(S.route.bot), some = row.days.slice(-12), days = Math.max(0, ...some) ? some : quiet(12, 7);
  return h("div.phone-start.of-bot", { key: `start-${row.bot.id}` }, drips(S.wide, Math.min(190, S.high * 0.23), days, { shape: row.bot.shape, mood: "idle", size: 76, solid: 56, key: "drips" }),
    h("div.on-red", {}, iconButton("menu", "Bots and sessions", () => { S.drawer = true; render(); }, 20), h("b.cut", {}, row.bot.name), h("span.grow"), button({ class: "word", "aria-label": `Manage ${row.bot.name}`, onclick: () => goPage(row.bot.id) }, "Manage")),
    h("div.scroll", {}, pickUp(row, 40)), h("div.foot", {}, composer()));
}

// ---------- What a bot says

/** Whether this is the place that the search points at. */
const isNow = (to) => Boolean(to && S.find && S.find.places[S.find.at] === to);
const safe = (to) => (/^(https?:|mailto:)/i.test(to) ? to : undefined);
const spans = (list) => list.map(({ text, kind, to }) => {
  if (kind === "bold") return h("strong", {}, text);
  if (kind === "em") return h("em", {}, text);
  if (kind === "code") return h("code", {}, text);
  if (kind === "mark") return h("mark", { class: isNow(to) ? "now" : "" }, text);
  if (kind === "source") return button({ class: "source", title: "Show the place", onclick: () => openSource(to) }, text);
  if (kind === "link") return safe(to) ? h("a", { href: to, target: "_blank", rel: "noopener noreferrer" }, text) : h("u", {}, text);
  return kind ? h("span", { class: kind }, text) : text;
});
const codeBox = (name, text, lines, swap) => h("div.code", {}, h("div.code-head", {}, h("span.grow.cut", {}, name || "Code"), swap && button({ class: "word", onclick: swap }, "Show the diagram"), iconButton("copy", "Copy the code", () => copyText(text), 14)), h("pre", {}, lines.map((line, i) => [i > 0 && "\n", spans(line)])));

/** The amounts of a table or of a pie as bars. The first row is the heading, which they do not need. */
const amounts = (rows, bars) => rows.slice(1).map((row, r) => h("div", { class: bars[r] === 1000 ? "most" : "" }, h("span.cut", {}, spans([row[0]])), h("span.track", {}, h("i", { style: `width: ${Math.max(bars[r] / 10, 0.6)}%` })), h("span.value", {}, row[1].text)));

/** One mark of a diagram. core/diagrams.blood says what the numbers mean. */
function mark({ kind, tone, at, thick, dash }) {
  const look = `t-${tone.toLowerCase()}`, line = { class: look, "stroke-width": thick, "stroke-dasharray": dash ? `${dash / 2} ${dash / 2}` : undefined };
  if (kind === "Box") return h("rect", { class: look, x: at[0], y: at[1], width: at[2], height: at[3], rx: at[4] });
  if (kind === "Corner") return h("path", { class: look, d: `M${at[0]} ${at[1]}L${at[2]} ${at[3]}L${at[4]} ${at[5]}Z` });
  if (kind === "Line") return h("path.stroke", { ...line, d: `M${at[0]} ${at[1]}L${at[2]} ${at[3]}` });
  if (kind === "Curve") return h("path.stroke", { ...line, d: `M${at[0]} ${at[1]}Q${at[2]} ${at[3]} ${at[4]} ${at[5]}` });
  // A whole circle has no way of its own to go, so an arc is two halves.
  const [x, y, r, from, to] = at, spot = (turn) => `${x + r * Math.cos(turn)} ${y + r * Math.sin(turn)}`, way = `A${r} ${r} 0 0 ${to > from ? 1 : 0}`;
  return h("path.stroke", { ...line, d: `M${spot(from)}${way} ${spot((from + to) / 2)}${way} ${spot(to)}` });
}
const said = (word) => h("text", { class: `${word.left ? "left" : ""} t-${word.tone.toLowerCase()}`, x: word.left ? word.x : word.x + word.w / 2, y: word.y + word.h / 2, "font-size": word.size }, word.text);

/** A diagram, or the amounts of a pie. Its code is one press away. */
function picture(one, swap) {
  const { drawing } = one, pie = drawing.bars.length > 0;
  return h("div.code.picture", {}, h("div.code-head", {}, h("span.grow.cut", {}, pie ? drawing.about || "Shares" : "Diagram"), button({ class: "word", onclick: swap }, "Show code"), iconButton("copy", "Copy the code", () => copyText(one.text), 14)),
    pie ? h("div.bars", {}, amounts(drawing.rows, drawing.bars))
      : h("div.drawn", {}, h("svg", { viewBox: `0 0 ${drawing.wide} ${drawing.high}`, style: `--wide: ${drawing.wide}`, role: "img", "aria-label": drawing.about }, drawing.marks.map(mark), drawing.words.map(said))));
}

/** A cell that a spreadsheet would run as a formula, with the sign in front that makes it text again. */
const unready = (cell) => (/^\s*([=@]|[-+](?=.*[^\d .,%]))/.test(cell) ? `'${cell}` : cell);
const cells = (table, by) => table.lines.map((row) => row.map((cell) => { const text = unready(cell.text.replace(/[\n\t]/g, " ")); return by === "," && /[",]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; }).join(by)).join("\r\n");
const tableActs = (table) => h("div.table-acts", {}, button({ class: "word", onclick: () => copyText(cells(table, "\t")) }, "Copy for Excel"), button({ class: "word", onclick: () => toBook(table) }, "Save as Excel"), button({ class: "word", onclick: () => saveAs(`${S.talk?.title || "Table"}.csv`, `\uFEFF${cells(table, ",")}\r\n`, "text/csv") }, "Save as CSV"));

/** A mail that the person may send. */
function letter(one, acts) {
  const to = one.spans[0]?.to.includes("@") ? one.spans[0].to : "", link = `mailto:${to}?subject=${encodeURIComponent(one.mark)}&body=${encodeURIComponent(one.text.replaceAll("\n", "\r\n"))}`;
  return h("section.letter", { "aria-label": "A letter to send" }, (one.mark || to) && h("header", {}, one.mark && h("b", {}, one.mark), to && h("small", {}, `To ${to}`)), h("div.words", {}, one.text), acts && h("div.acts", {}, small("Copy", () => copyText(one.text)), link.length < 1900 && h("a.small", { href: link }, "Open in mail")));
}

export function passages(all, lead, acts) {
  return all.map((one, i) => {
    switch (one.shape) {
      case "Heading": return h(`h${Math.min(one.depth + 2, 5)}`, {}, spans(one.spans));
      case "Item": return h("div.point", { style: `padding-left: ${one.depth * 24}px` }, h("span.mark", {}, /^\d/.test(one.mark) ? one.mark.replace(/[.)]/g, "") : one.mark === "•" || !one.mark ? h("i") : one.mark), h("span", {}, spans(one.spans)));
      case "Quote": return h("blockquote", {}, spans(one.spans));
      case "Code": { const key = `code:${one.text}`, found = one.lines.some((row) => row.some((span) => span.kind === "mark")), swap = () => unfold(key); return one.drawing && !found && !S.unfolded.has(key) ? picture(one, swap) : codeBox(one.mark, one.text, one.lines, one.drawing && !found && swap); }
      case "Rule": return h("hr");
      case "Letter": return letter(one, acts);
      case "Table": {
        const [head, ...rows] = one.lines;
        const line = (row) => h("tr", {}, row.map((cell) => h("td", {}, spans([cell]))));
        return h("div.with-acts", {}, one.bars.length ? h("div.bars", {}, amounts(one.lines, one.bars)) : h("div.table", {}, h("table", {}, h("thead", {}, h("tr", {}, (head ?? []).map((cell) => h("th", {}, cell.text)))), h("tbody", {}, rows.map(line)))), acts && tableActs(one));
      }
      default: return h("p", { class: `${lead && i === 0 && one.text.length < 260 ? "lead" : ""} ${i > 0 && one.spans.length === 1 && one.spans[0].kind === "bold" ? "topic" : ""}` }, spans(one.spans));
    }
  });
}

const TOOL = { thought: "dots", earlier: "dots", costs: "clock", looks: "search", write_calendar: "pen", write_spreadsheet: "pen", open_page: "globe", use_page: "globe", hand_over: "globe", github_search: "branch", github_read: "branch", github_mine: "branch", github_write: "branch", run_command: "term", read_document: "file", offer_date: "clock", search_files: "search", search_notes: "search", search_sessions: "search", write_file: "pen", edit_file: "pen", photo_details: "image", look_at_pictures: "image", delete_files: "bin", move_files: "arrow", search_web: "globe", read_pages: "globe", remember: "note", forget: "note", read_skill: "skill", save_skill: "skill", add_job: "clock", fold: "note", held: "shield", told: "up", again: "right", hint: "chat", ask_person: "chat", look_again: "clock", end_quietly: "check", check_work: "check" };

function did(one) {
  if (one.parts?.length) {
    const open = S.unfolded.has(one.id);
    return [
      h("button", { key: one.id, class: "step more", type: "button", "aria-expanded": String(open), onclick: () => unfold(one.id) }, h("span.pic", {}, icon(TOOL.looks, 15), icon(open ? "down" : "right", 15, { class: "fold" })), h("b", {}, one.title), h("span.what-for.cut.said-it", {}, one.label), h("small", {}, one.time)),
      open && h("div.parts", { key: `${one.id}-parts` }, one.parts.map(did)),
    ];
  }
  const no = one.state === "declined", more = no ? "" : one.output.trim(), there = !more && one.path && S.talk?.changed.some((file) => file.path === one.path), live = one.state === "live" || one.state === "asks", open = more && (live || S.unfolded.has(one.id)), folds = more && !live, bad = one.state === "failed";
  // Its own words are no output of a tool, and they open only when somebody wants to read them.
  if (one.tool === "thought") return thought(one, more);
  const lines = open ? more.replaceAll("\r", "").split("\n") : [];
  return [
    h(folds || there ? "button" : "div", { key: one.id, class: `step ${live ? "live" : ""} ${bad ? "bad" : ""} ${no ? "no" : ""} ${folds ? "more" : there ? "there" : ""}`, type: folds || there ? "button" : undefined, title: there ? "Show the change" : undefined, "aria-expanded": folds ? String(open) : undefined, onclick: folds ? () => unfold(one.id) : there ? () => { S.farJob = ""; S.showChanges = true; S.openedChanges = false; S.file = one.path; loadChanges(); render(); } : undefined },
      h("span.pic", {}, icon(bad || no ? "x" : TOOL[one.tool] ?? (one.tool.includes("__") ? "link" : "file"), 15), folds && icon(open ? "down" : "right", 15, { class: "fold" })), h("b", {}, one.tool === "told" ? `Told ${openBot().name}` : one.title), h("span.what-for.cut", { class: one.tool === "told" ? "said-it" : "" }, one.label), one.instead && h("span.said-no.cut", {}, `“${one.instead}”`), one.waited && h("small.waited", {}, one.waited), h("small", {}, one.added + one.removed > 0 ? [h("span.add", {}, `+${one.added}`), one.removed > 0 && h("span.del", {}, ` −${one.removed}`)] : live ? lasts(one.at_ms) : one.time)),
    open && h("pre.output", { key: `${one.id}-output` }, lines.slice(0, 200).map((line, i) => [i > 0 && "\n", /error|failed|cannot find/i.test(line) ? h("span.del", {}, line) : line]), lines.length > 200 && h("span.dim", {}, `\n… and ${lines.length - 200} more lines`)),
    flagLine(one.flag, one.id),
  ];
}

function thought(one, more) {
  const live = one.state === "live", open = more && S.unfolded.has(one.id);
  return [
    h(more ? "button" : "div", { key: one.id, class: `step thought ${live ? "live" : ""} ${more ? "more" : ""}`, type: more ? "button" : undefined, "aria-expanded": more ? String(Boolean(open)) : undefined, onclick: more ? () => unfold(one.id) : undefined },
      h("span.pic", {}, icon(TOOL.thought, 15), more && icon(open ? "down" : "right", 15, { class: "fold" })), h("b", {}, one.title), h("span.what-for.cut.said-it", {}, one.label), h("small", {}, live ? lasts(one.at_ms) : "")),
    open && h("div.thinking", { key: `${one.id}-output` }, more.replaceAll("**", "").split("\n").filter((line) => line.trim()).map((line, i) => h("p", { key: i }, line))),
  ];
}

/** `place` says where it stands: "end" is the last bot that works, and "past" comes below it. */
function help(one, place) {
  const who = mate(one.bot).bot, live = one.state === "live" || one.state === "asks", folded = !S.unfolded.has(one.id);
  const mood = { live: "live", asks: "asks", failed: "stuck", stopped: "idle" }[one.state] ?? "done", end = one.pieces.at(-1), result = !live && end?.Say;
  return h("div.help", { key: one.id, class: `${live ? "live" : ""} ${place}` },
    live && h("svg.branch", { width: 40, height: 40, viewBox: "0 0 40 40", "aria-hidden": "true", html: '<path d="M3 0V14A18 18 0 0 0 21 32H34" stroke-width="6"/>' }),
    h("div.who-face", {}, face(who.shape, 34, mood)),
    h("div.help-row", {}, button({ class: "help-head", "aria-expanded": String(!folded), onclick: () => unfold(one.id) }, h("b", {}, who.name), h("span.cut.grow", {}, one.task), icon(folded ? "right" : "down", 13), h("small", {}, live ? lasts(one.at_ms) : one.state === "stopped" ? `Stopped after ${one.time}` : one.time)), live && button({ class: "word", "aria-label": `Stop ${who.name}`, onclick: () => stopHelp(one.id) }, "Stop")),
    live && h("div.help-now", {}, h("span.cut", {}, one.now), one.count > 0 && h("small", {}, one.count === 1 ? "1 step" : `${one.count} steps`)),
    live ? !folded && pieces(one.pieces) : [!folded && pieces(result ? one.pieces.slice(0, -1) : one.pieces), result && h("div.result.said", {}, folded && one.brief ? h("p.brief", {}, one.brief) : passages(result.passages), one.brief && button({ class: "word", "aria-expanded": String(!folded), onclick: () => unfold(one.id) }, folded ? "Show all" : "Show less")), one.goes_on && h("div.acts", {}, small(`Continue with ${who.name}`, () => goOnWith(one.id, one.bot)))]);
}

const helps_now = (piece) => piece.Help?.state === "live" || piece.Help?.state === "asks";
const pieces = (list, end = list.findLastIndex(helps_now)) => list.map((piece, i) => piece.Say ? h("div.said", { key: piece.Say.id }, passages(piece.Say.passages)) : piece.Do ? did(piece.Do.did) : help(piece.Help, end < 0 || i < end ? "" : i === end ? "end" : "past"));

/** A message with the bots that it names. */
function named(text) {
  const names = bots().map((row) => row.bot).sort((a, b) => b.name.length - a.name.length);
  if (!names.length || !text.includes("@")) return text;
  const parts = text.split(new RegExp(`((?:^|(?<=\\s))@(?:${names.map((bot) => bot.name.replace(/[^\p{L}\p{N}]/gu, "\\$&")).join("|")})(?![\\p{L}\\p{N}]))`, "giu"));
  return parts.map((part) => { const bot = part.startsWith("@") && names.find((one) => `@${one.name}`.toLowerCase() === part.toLowerCase()); return bot ? h("span.at", {}, face(bot.shape, 15), bot.name) : part; });
}

const sentShots = (files) => files.length > 0 && h("div.sent-shots", { key: "sent", class: files.length === 1 ? "one" : "" }, files.map((file) => shot(file, files)));

function mine(turn) {
  // It went on by itself, so there is nothing that the person said.
  if (turn.went) return h("div.mine", {}, h("small", {}, turn.went));
  const long = turn.text.length > 900 || turn.text.split("\n").length > 14, open = S.unfolded.has(turn.id);
  const free = !busy(), tool = (name, text, does) => button({ class: "tool", onclick: () => { S.tapped = ""; does(turn); } }, icon(name, 14), text);
  // A mouse finds these by moving over the message, a finger by a tap on it.
  const tools = turn.at_ms > 0 && (free || !S.sent) && h("div.tools-of", { role: "group", "aria-label": "This message" }, free && tool("pen", "Edit", edit), free && tool("undo", "Rewind to here", (one) => rewind(one)), tool("fork", "Fork from here", fork));
  return h("div.mine", { class: S.tapped === turn.id ? "tapped" : "", onclick: (event) => { if (matchMedia("(hover: none)").matches && !event.target.closest("button, a")) { S.tapped = S.tapped === turn.id ? "" : turn.id; render(); } } }, turn.by_itself && !turn.event && h("small", {}, "Did this by itself"), turn.asked_by && h("small", {}, `Asked by ${mate(turn.asked_by).bot.name}`), turn.far && h("small.from-far", {}, icon(turn.code ? "fork" : "home", 12), turn.far), turn.event && h("small.from-far", {}, icon("branch", 12), turn.event), sentShots(turn.files.filter(isShown)), fileChips(turn.files.filter((file) => !isShown(file))), h("div.bubble", {}, h("div", { class: long && !open ? "folded" : "" }, turn.said?.length ? spans(turn.said) : named(turn.text)), long && !open && button({ class: "word", onclick: () => unfold(turn.id) }, "Show all of it")), tools);
}

/** The way back from what one turn changed, if it changed something. */
function undoOf(turn) {
  const made = S.talk.changed.filter((file) => !file.locked && file.turns.includes(turn.at_ms));
  return made.length > 0 && small(`Undo ${made.length === 1 ? made[0].path.replaceAll("\\", "/").split("/").pop() : countOf(made)}`, () => undo("", turn.at_ms));
}

/** What helps most when a plan has nothing left or nobody is signed in, or nothing. */
export const haltActs = (halt, bot, session, main = true) => halt.kind === "limit"
  ? halt.waits ? small("Don’t go on by itself", () => goOnLater(bot, session, halt, false)) : halt.when && halt.back_ms > Date.now() && small(`Continue ${halt.when}`, () => goOnLater(bot, session, halt), main)
  : halt.kind === "payer" ? small("Open Models", () => goSettings("models"), main) : small("Sign in", () => signIn(halt.plan), main);

function ending(turn, last) {
  const free = last && !busy();
  if (turn.state === "failed" && turn.halt) {
    const halt = turn.halt, did = turn.happened, here = [S.route.bot, S.route.id], config = configHere();
    // Somebody who picked a model from elsewhere does not want to wait any more.
    const moved = config.model && halt.provider && config.provider !== halt.provider && small(`${did ? "Continue now" : "Try now"} with ${modelName(config, config.model)}`, () => did ? send("Go on.", []) : again(), true), first = haltActs(halt, ...here, !moved);
    return h(`div.trouble${halt.kind === "limit" ? ".calm" : ""}`, {}, icon(halt.kind === "limit" ? "clock" : "x", 18, { heavy: true }), h("div", {}, h("b", {}, halt.title), h("p", {}, halt.line), did && h("p.so-far", {}, did),
      free && h("div.acts", {}, moved, first, small("Use another model", (event) => openMenu(event, { kind: "model", whose: "bot" }), !first && !moved), !halt.waits && !moved && (did ? small(first && halt.kind === "limit" ? "Continue now" : "Continue", () => send("Go on.", [])) : small(first && halt.kind === "limit" ? "Try now" : "Try again", again)), did && small("Review what happened", () => review(turn)))));
  }
  if (turn.state === "failed") {
    const key = /key/i.test(turn.error), did = turn.happened, model = small("Use another model", (event) => openMenu(event, { kind: "model", whose: "bot" }));
    return h("div.trouble", {}, icon("x", 18, { heavy: true }), h("div", {}, h("b", {}, "This did not work"), h("p", {}, turn.error ? `${turn.error} Your message is still here.` : "Nobody said why. Your message is still here."),
      did && h("p.so-far", {}, did),
      free && h("div.acts", {}, key && small("Change key", () => goSettings("models"), true), did ? [small("Continue from here", () => send("Go on.", []), !key), small("Review what happened", () => review(turn)), small("Start over", again)] : small("Try again", again, !key), model)));
  }
  if (turn.state === "stopped" || turn.state === "cut") return h("div.stopped", {}, h("p", {}, turn.state === "cut" ? turn.error || "Cut short, because Bloody closed" : turn.error || "Stopped by you"), turn.happened && h("p.so-far", {}, turn.happened), free && turn.unclear.map(unclear), free && !turn.ask && h("div.acts", {}, small("Go on", () => send("Go on.", []), !turn.unclear.length), !turn.undo && undoOf(turn)));
  return [turn.error && h("p.quiet", {}, turn.error), turn.unfinished && free && h("div.acts.go-on", {}, small("Go on", () => send("Go on.", []), true), !phone() && h("kbd", {}, `${CTRL} Enter`)), !turn.answer_text && !turn.error && h("p.quiet", {}, "Done, without a word"), sums(turn),
    h("div.after", {}, iconButton("copy", "Copy the answer", () => copyText(turn.answer_text), 15), canRead() && turn.answer_text && iconButton(S.reads === turn.id ? "halt" : "sound", S.reads === turn.id ? "Stop reading" : "Read it out", () => readOut(turn), 15), free && iconButton("retry", "Try again", again, 15), free && iconButton("pen", "Edit your message", () => edit(turn), 15), last && !turn.plans.some((one) => one.plan.kind === "reminder") && iconButton("clock", "Follow this up", (event) => openMenu(event, { kind: "later", turn: turn.at_ms }), 15), free && turn.text && iconButton("skill", "Keep for next time", (event) => openMenu(event, { kind: "keep", text: turn.text }), 15), h("small.cut", {}, `${turn.model ? `${modelName(configHere(), turn.model)}, ` : ""}${turn.spent ? `${turn.spent}, ` : ""}${agoWords(turn.ended_ms)}`))];
}

/** What a long run came to, and the way back from all of it. */
function sums(turn) {
  if (!turn.sum?.length) return undefined;
  const made = turn.undo ? S.talk.changed.filter((file) => !file.locked && file.turns.includes(turn.undo)) : [];
  return h("section.proof.sums", { key: "sums", "aria-label": "What this came to" }, h("dl", {}, turn.sum.map((one, i) => h("div", { key: i }, h("dt", {}, one.label), h("dd", {}, one.text)))),
    made.length > 0 && !busy() && h("div.acts", {}, small(`Undo ${made.length === 1 ? made[0].path.replaceAll("\\", "/").split("/").pop() : `all ${countOf(made)}`}`, () => undo("", turn.undo))));
}

/** What a turn saved to a notebook. */
function learned(one, turn) {
  const e = S.edit, bot = one.bot || S.route.bot;
  if (e?.kind === "note" && e.at === turn.id && e.old === one.text) {
    const put = () => saveNote(one.book, one.text, e.text), shut = () => { S.edit = undefined; render(); };
    return h("form.learned.edits", { key: `learned-${one.text}`, onsubmit: (event) => { event.preventDefault(); put(); } }, icon("note", 15), h("input.field", { value: e.text, "aria-label": "Note", enterkeyhint: "done", ref: focused, oninput: (event) => { e.text = event.target.value; }, onkeydown: (event) => { if (event.key === "Escape") { event.stopPropagation(); shut(); } } }), small("Save", put, true), small("Cancel", shut));
  }
  return h("div.learned", { key: `learned-${one.text}` }, icon("note", 15), h("p", {}, h("span", {}, `Remembered in ${one.place}: `), one.text), button({ class: "word", onclick: () => { S.edit = { kind: "note", at: turn.id, bot, book: one.book, old: one.text, text: one.text }; render(); } }, "Edit"), button({ class: "word", onclick: () => forget(one.book, { text: one.text, day: "" }, bot) }, "Undo"));
}

/** Something for the calendar, or a reminder. */
function planned({ plan, when, files }) {
  const key = `plan-${plan.kind}-${plan.title}-${plan.day}`, more = [when, plan.place].filter(Boolean).join(" · ");
  if (plan.kind === "event") return h("section.plan", { key, "aria-label": "A date" }, icon("clock", 16), h("div.grow", {}, h("b", {}, plan.title), h("p", {}, more)), small("Add to calendar", () => toCalendar(plan)), iconButton("x", "Leave it out", () => dropPlan(plan), 13));
  if (plan.job) return h("div.learned", { key }, icon("clock", 15), h("p", {}, h("span", {}, "Comes back to you: "), plan.title, h("span", {}, `, ${when}`)), button({ class: "word", onclick: () => dropPlan(plan) }, "Undo"));
  return h("section.plan", { key, "aria-label": "A reminder" }, icon("clock", 16), h("div.grow", {}, h("b", {}, "Follow this up?"), h("p", {}, `${plan.title}. ${when}${files.length ? `, with ${files.length === 1 ? files[0] : count(files.length, "file")}` : ""}.`)), small("Remind me", () => remind(plan)), iconButton("x", "Leave it out", () => dropPlan(plan), 13));
}

/** What the bot left for the person to finish. */
function readyCard() {
  const { page } = S.talk;
  return h("section.plan.unclear", { key: "ready", "aria-label": "Ready for you" }, icon("globe", 16), h("div.grow", {}, h("b", {}, "Ready for you"), h("p", {}, `I stopped before ${page.ready} on ${page.site}${phone() ? ". The page is open on your computer" : ""}`),
    h("div.acts", {}, phone() ? small("Look at it", openPage, true) : small("Open the page", takePage, true), small("Change something", focusWrite))));
}

/** A step that Bloody closed in the middle of. Nothing does it again by itself. */
function unclear(one) {
  const { bot, id } = S.route;
  return h("section.plan.unclear", { key: `unclear-${one.step}`, "aria-label": "A step with an unknown outcome" }, icon("clock", 16), h("div.grow", {}, h("b", {}, "Outcome unknown"), h("p", {}, "Bloody closed while this ran, so nobody knows whether it was done"), h("code", {}, one.label),
    h("div.acts", {}, small("Check what happened", () => send(one.check, []), true), small("Don’t run it again", () => ruleStep(bot, id, one.turn, one.step, "no")))));
}

/** A goal that the bot would keep the session for. */
function wanted({ goal, watches }) {
  const { bot, id } = S.route;
  return h("section.plan.wanted", { key: "goal-offer", "aria-label": "A goal to keep" }, icon("flag", 16), h("div.grow", {}, h("b", {}, "Keep this as a goal?"), h("p", {}, `${goal.title}. Finished when ${goal.finish}.${watches ? ` ${watches}.` : ""}`)), small("Keep it", () => beginGoal(bot, id, goal.title, goal.finish)), iconButton("x", "Leave it out", () => dropGoal(bot, id), 13));
}

/** A job that can be done without a model. Once it is, this is one line. */
function cheaper(one) {
  const { bot, id } = S.route, key = `cheap-${id}`, open = S.unfolded.has(key), to = (state) => () => settleCheaper(bot, one.job, state, one.state);
  if (one.state === "taken") return h("section.goal-line", { key: "cheap", "aria-label": "Done without a model" }, icon("check", 15), h("p", {}, h("b", {}, one.sleeps)), button({ class: "word", onclick: to("offered") }, "Use a model again"));
  return h("section.goal.cheap", { key: "cheap", "aria-label": "A cheaper way" }, h("h3", {}, "I can do this without a model"), h("p", {}, one.why),
    h("div.how", {}, one.steps.map((line, i) => h("p", { key: line, class: i ? "" : "when" }, line)), h("p", {}, h("b", {}, one.wakes)),
      open && one.place && h("p.place", {}, one.place), open && h("dl", {}, one.spots.map((spot) => h("div", { key: `${spot.place} ${spot.name}` }, h("dt", {}, h("span", {}, spot.name), spot.place && h("small", {}, spot.place)), h("dd", {}, spot.value))))),
    one.now && h("p.costs", {}, h("span", {}, "Now ", h("b", {}, one.now)), h("span", {}, "Then ", h("b", {}, "0, unless something changes"))),
    h("div.acts", {}, small("Use the cheaper way", to("taken"), true), small(open ? "Hide how it works" : "See how it works", () => unfold(key)), h("span.grow"), button({ class: "word", onclick: to("no") }, "Keep it as it is")));
}

/** The finish line, in the words of the person. */
function goalForm() {
  const e = S.edit, shut = () => { S.edit = undefined; render(); }, put = () => beginGoal(e.bot, e.id, e.title.trim() || S.talk?.title || "", e.finish);
  const field = (name, key, holder, first) => h("label", {}, h("span", {}, name), h("input.field", { value: e[key], placeholder: holder, enterkeyhint: "done", autocomplete: "off", ref: first ? focused : undefined, oninput: (event) => { e[key] = event.target.value; if (e.problem) { e.problem = ""; render(); } }, onkeydown: (event) => { if (event.key === "Escape") { event.stopPropagation(); shut(); } } }));
  return h("form.goal.form", { key: "goal-form", "aria-label": "A goal", onsubmit: (event) => { event.preventDefault(); put(); } }, field("What you want", "title", "Get my deposit back"), field("Finished when", "finish", "600 EUR arrive on the account", true),
    h("p.bad", { role: "alert" }, e.problem), h("div.acts", {}, h("button.small.main", { type: "submit" }, "Keep it"), h("span.grow"), button({ class: "word", onclick: shut }, "Not now")));
}

/** Where the goal of this session stands. It is one line while somebody works on it, and all of it when they come back. */
function goalCard({ goal, since, news, moves, watches }, ended) {
  const { bot, id } = S.route, key = `goal-${id}`, seen = `moves-${id}`, over = goal.state !== "open", fresh = Date.now() - ended < 3600000, open = !over && fresh === S.unfolded.has(key);
  const finish = h("span", {}, "Finished when ", h("b", {}, goal.finish));
  if (over) return h("section.goal-line", { key: "goal", "aria-label": "The goal" }, icon(goal.state === "done" ? "check" : "flag", 15), h("p", {}, h("b", {}, goal.state === "done" ? since : "Put aside"), h("span", {}, goal.state === "done" ? news : `Finished when ${goal.finish}`)), button({ class: "word", onclick: () => turnGoal(bot, id, "open") }, goal.state === "done" ? "Open it again" : "Take it up again"));
  if (!open) return h("section.goal-line", { key: "goal", "aria-label": "The goal" }, icon("flag", 15), h("p", {}, finish), button({ class: "word", "aria-expanded": "false", onclick: () => unfoldEnd(key) }, "Show"), button({ class: "word", onclick: () => turnGoal(bot, id, "done") }, "It’s done"));
  return h("section.goal", { key: "goal", "aria-label": "The goal" }, h("header", {}, h("h3", {}, goal.title), h("small", {}, since)), h("p.finish", {}, finish), h("p.news", {}, news, watches && h("span", {}, `. ${watches}`)),
    S.unfolded.has(seen) && moves.length > 0 && h("div.moves", { key: seen }, moves.map((one, i) => h("div", { key: i }, h("small", {}, one.day), h("span", {}, one.text)))),
    h("div.acts", {}, small(goal.next || "Go on with it", () => send(goal.next || "Go on with this goal.", []), true), moves.length > 0 && small(S.unfolded.has(seen) ? "Hide progress" : "See progress", () => unfoldEnd(seen)), small("It’s done", () => turnGoal(bot, id, "done")), h("span.grow"), button({ class: "word", onclick: () => turnGoal(bot, id, "aside") }, "Put it aside")));
}

/** A skill that the bot would like to keep. Nobody has to answer. */
function offered({ offer, preview, replaces }) {
  const key = `offer-${offer.name}`, open = S.unfolded.has(key), long = preview.length > 6;
  return h("section.offer", { key, "aria-label": "A skill to save" }, h("h3", {}, "Save this as a skill?"), h("p", {}, `${offer.description.replace(/[.\s]+$/, "")}.${replaces ? ` It replaces the skill ${offer.name} that you have.` : ""}`),
    h("div.preview.said", {}, h("small", {}, offer.name), passages(open || !long ? preview : preview.slice(0, 4)), long && button({ class: "word", onclick: () => unfold(key) }, open ? "Show less" : "Show all of it")),
    h("div.acts", {}, small("Save skill", () => takeOffer(offer), true), small("Edit first", () => { S.skill = { offer, name: offer.name, description: offer.description, body: offer.body }; render(); }), h("span.grow"), button({ class: "word", onclick: () => dropOffer(offer) }, "Not now")));
}

/** The pages that the answer points to, with the numbers that stand in it. */
const sites = (list) => list.length > 0 && h("div.sites", { key: "sites", role: "group", "aria-label": "Where this comes from" }, list.map((one) => h(one.address ? "a" : "span", { key: one.n, title: one.address, ...(one.address && { href: one.address, target: "_blank", rel: "noopener noreferrer" }) }, h("i", {}, one.n), h("b", {}, one.title), one.site && h("small", {}, one.site))));

/** Command words stand in code letters. */
const marked = (text) => text.split("`").map((part, i) => (i % 2 ? h("code", {}, part) : part));
const outputBox = (text) => { const lines = text.trim().split("\n"); return h("pre.output", {}, lines.slice(-60).map((line, i) => [i > 0 && "\n", /error|failed|cannot find/i.test(line) ? h("span.del", {}, line) : line])); };

/** What Bloody checked itself after the work, and what nobody checked. The bot cannot tick a line here. */
function proof(turn, last) {
  const { proofs, missed } = turn, looked = proofs.filter((one) => one.state !== "open"), left = proofs.filter((one) => one.state === "open");
  if (!proofs.length && !missed.length) return undefined;
  const row = (one, i) => {
    const key = `${turn.id}-proof-${one.state}-${i}`, open = one.output && S.unfolded.has(key);
    return [h("div.proof-row", { key, class: one.state }, icon(one.state === "right" ? "check" : one.state === "wrong" ? "x" : "dots", 15), h("p", {}, marked(one.text)),
      one.output ? button({ class: "word", "aria-expanded": String(open), onclick: () => unfold(key) }, open ? "Hide" : "Show") : one.path && button({ class: "word", onclick: () => openProof(one.path) }, "Open it")),
      open && h("div.proof-output", { key: `${key}-output` }, outputBox(one.output))];
  };
  const again = proofs.some((one) => one.check), ask = last && !busy() && turn.next_label, at = S.proving === turn.at_ms;
  return h("section.proof", { key: "proof", "aria-label": "What was checked" },
    looked.length > 0 && [h("h3", {}, turn.proven_ms ? `Checked again ${agoWords(turn.proven_ms)}` : "Checked"), looked.map(row)],
    left.length + missed.length > 0 && [h("h3", {}, "Not checked"), left.map(row), missed.map((one) => h("div.proof-row", { key: `${one.kind} ${one.id}` }, icon("dots", 15), h("p", {}, h("b", {}, one.name), h("span", {}, one.problem)),
      one.kind === "site" && one.address ? h("a.word", { href: one.address, target: "_blank", rel: "noopener noreferrer" }, "Open it") : button({ class: "word", onclick: () => goConnection(one.name) }, "Connections")))],
    (ask || again) && h("div.acts", {}, ask && small(turn.next_label, () => send(turn.next_ask, []), true), again && h("button.small", { type: "button", disabled: at, onclick: () => checkAgain(turn.at_ms) }, at ? "Checking" : "Check again")));
}

/** Where the bot begins to read, and what it knows about the rest. */
function foldRow(fold) {
  const open = () => { S.skill = { fold, session: S.route.id, text: fold.text ?? "", was: fold.text ?? "" }; render(); }, good = fold.covers === fold.turns;
  return h("div.earlier-row", { key: "fold" }, icon("note", 15), h("p", {}, good ? `${fold.messages} earlier messages are folded into a summary` : `${openBot().name} does not see ${fold.messages} earlier messages, because the summary did not work`), button({ class: "word", onclick: open }, fold.text ? "Open it" : "Write one"));
}

/** Whether the bot writes something right now, which says enough about what it does. A text that stands still for a while is over. */
let wrote = { size: 0, at: 0 };
function writing(turn, end) {
  const size = turn.answer.length ? JSON.stringify(turn.answer).length : end?.Say ? JSON.stringify(end.Say).length : 0;
  if (size !== wrote.size) wrote = { size, at: Date.now() };
  return size > 0 && Date.now() - wrote.at < 2500;
}

/** Where the bot is in its own list of steps. It is one line that changes, and a press shows all of it. */
function todoList(turn, live) {
  const key = `${turn.id}-todos`, open = S.unfolded.has(key), { line, items } = turn.todos;
  return h("div.todos", { key: "todos" }, button({ class: "todo-line", "aria-expanded": String(open), onclick: () => unfold(key) }, h("span.cut", {}, line), icon(open ? "down" : "right", 13)),
    open && h("ol", { "aria-label": "The steps" }, items.map((one, i) => h("li", { key: i, class: live && one.state === "doing" ? "doing" : one.state === "done" ? "done" : "" }, h("span.mark", { role: "img", "aria-label": one.state === "done" ? "Done" : one.state === "doing" ? "At work" : "Open" }, one.state === "done" ? icon("check", 13) : h("i")), h("span", {}, one.text)))));
}

/** Whether a piece shows although the work is folded away, like `TurnView.keeps` in the core. */
const keeps = (turn, piece) => piece.Say?.kept || piece.Do?.did.tool === "told" || (piece.Do?.did.tool === "thought" && !turn.took);

function turnView(turn, last) {
  const live = turn.state === "live", asks = turn.state === "asks", done = !live && !asks, steps = S.home.config.steps, key = `${turn.id}-work`;
  const shows = !done || steps === "full" || S.unfolded.has(key), end = turn.work.at(-1);
  const helped = turn.work.some(helps_now), want = goalOf(S.route.id);
  const writes = live && writing(turn, end);
  const work = steps === "hidden" && !done ? turn.work.filter((piece) => !piece.Do || piece.Do.did.state === "live" || piece.Do.did.tool === "told") : turn.work;
  return h("article.turn", { key: turn.id, id: turn.id, class: `${turn.state} ${helped ? "helped" : ""}` }, turn.fold && foldRow(turn.fold), mine(turn), turn.aside && h("p.aside", { key: "aside" }, turn.aside),
    h("div.work", {}, !done && h("i.vein"), live && !helped && h("div.at-end", {}, face(openBot().shape, 26, "live")),
      // What the person said in between is a part of the talk, also when the work is folded.
      !shows && turn.work.some((piece) => keeps(turn, piece)) && h("div.steps", {}, pieces(turn.work.filter((piece) => keeps(turn, piece)))),
      done && turn.took && steps !== "full" && button({ class: "took", "aria-expanded": String(shows), onclick: () => unfold(key) }, turn.took, icon(shows ? "down" : "right", 13)),
      shows && turn.work.length > 0 && h("div.steps", {}, pieces(work)),
      turn.todos?.line && (shows || turn.todos.left > 0) && todoList(turn, live),
      h("div.said", {}, passages(turn.answer, true, done)),
      // It stays from the first moment to the first words of the answer, whatever the bot does in between.
      live && !writes && h("div.thinks", { key: "thinks" }, bleeding("Working", `${S.route.id} ${turn.id}`), h("span", {}, S.talk?.waits || lasts(S.talk?.began_ms || turn.at_ms))),
      done && sites(turn.sites), done && turn.codes.map(codeCard), done && shots(turn.pictures, turn.ended_ms), done && flagLine(turn.flag, turn.id), done && proof(turn, last), done && turn.learned.map((one) => learned(one, turn)), done && turn.offers.map(offered), done && turn.made.map((one) => madeCard(one, turn)), done && turn.plans.map(planned), done && last && !busy() && S.talk?.page?.ready && readyCard(), done && want?.goal.state === "offered" && want.goal.turn === turn.at_ms && !(S.edit?.kind === "goal") && wanted(want), done && S.talk?.cheap?.turn === turn.at_ms && S.talk.cheap.state !== "no" && cheaper(S.talk.cheap), done && ending(turn, last), done && turn.state !== "done" && sums(turn)));
}

// ---------- A question that waits for the person

const span = (s) => (s < 60 ? `${s} seconds` : s < 120 ? "1 minute" : `${Math.floor(s / 60)} minutes`);

export const answers = ({ question: q }) => q.yes || (q.kind === "run" ? "Run it" : q.title.startsWith("Create ") ? "Create it" : q.kind === "change" || q.diff.lines.length ? "Change it" : "Allow it");

/** Every file that a question is about: what goes and how large it is, or what goes where. */
export const itemList = (q) => [h("div.items", { class: q.items[0].to ? "moves" : "", key: "items", tabindex: q.items.length > 6 ? "0" : undefined, "aria-label": "The files" }, q.items.map((one) => h("div", { title: one.path }, icon(one.folder ? "folder" : "file", 14), h("span.was.cut", {}, one.label),
  one.to ? [icon("arrow", 14), h("span.becomes.cut", {}, one.to)] : [q.items.length > 1 && h("i.bar", {}, h("i", { style: `width:${Math.max(one.share, 1)}%` })), h("span.amount", {}, one.amount)]))),
  q.spared.length > 0 && h("p.spared", { key: "spared" }, `Stay as they are, because it is not sure: ${q.spared.join(" · ")}`)];

/** An answer that stands next to the yes, like `Way.near` in core/tools.blood. */
const near = (way) => ["one", "another", "time"].includes(way.choice);
/** What the person chose and wrote, as words. A copy of `picked_words` in the core. */
const pickedWords = (points, picks, own) => [...points.map((point, i) => picks[i] && (points.length === 1 ? picks[i] : `${point.ask} ${picks[i]}`)), own.trim()].filter(Boolean).join("\n");
/** The questions of a bot with their answers. They are only words, so nothing here is red, and nothing is a yes. */
export function pointList(key, { points }, { own, change, send, skip }) {
  const picks = S.picks[key] ?? [], one = points.length === 1, words = pickedWords(points, picks, own), go = (chosen) => { const said = pickedWords(points, chosen, own); if (said) { delete S.picks[key]; send(said); } };
  return [h("div.points", {}, points.map((point, i) => h("div.point", { key: i, role: "group", "aria-label": point.ask }, !one && h("h3", {}, point.ask), h("div.picks", {}, point.picks.map((pick) => button({ key: pick, class: `pick-one ${picks[i] === pick ? "on" : ""}`, "aria-pressed": one ? undefined : `${picks[i] === pick}`, onclick: () => { if (one) return go([pick]); S.picks[key] = points.map((_, at) => (at === i ? (picks[i] === pick ? "" : pick) : picks[at] ?? "")); render(); } }, pick)))))),
    h("form.instead", { onsubmit: (event) => { event.preventDefault(); go(picks); } }, h("input", { id: key.startsWith("ask-") ? "instead" : undefined, value: own, placeholder: one ? "Or write your own answer" : "Anything to add", "aria-label": "Your own answer", autocomplete: "off", enterkeyhint: "send", oninput: (event) => { change(event.target.value); render(); } }),
      button({ class: "word", type: "button", onclick: () => { delete S.picks[key]; skip(); } }, "Skip"), (!one || own.trim()) && button({ class: "small main", type: "submit", disabled: !words }, "Send"))];
}
/** How many things a bot wants to know, or the one thing. */
const pointsTitle = (q) => (q.points.length > 1 ? `${q.points.length} questions` : q.title);

function wantCard(ask) {
  const q = ask.question, who = openBot(), more = S.talk.asks.length;
  return h("section.ask.wants", { key: `ask-${ask.id}`, "aria-label": q.title }, h("i.thread"), h("div.asker", {}, face(who.shape, phone() ? 48 : 36, "asks")),
    h("h2", {}, h("span.grow", {}, pointsTitle(q)), more > 1 && h("small", {}, `1 of ${more}`)), q.why && h("p", {}, q.why),
    pointList(`ask-${ask.id}`, q, { own: S.instead, change: (text) => { S.instead = text; }, send: (said) => { S.instead = said; decide(ask.id, "no"); }, skip: () => refuse(ask) }));
}

/** One calm line that says that words from outside may have told a bot what to do. It opens for the words, as plain text, for where they stood and for what would go where. */
export function flagLine(flag, about) {
  if (!flag?.title) return undefined;
  const key = `flag-${about}`, open = S.unfolded.has(key), page = (one) => (/^https?:\/\//.test(one.link) ? h("a.word", { href: one.link, target: "_blank", rel: "noopener noreferrer" }, h("span.cut", {}, one.name), icon("globe", 13)) : one.link.startsWith("source:") ? button({ class: "word", title: "Show the place", onclick: () => openSource(one.link.slice(7)) }, h("span.cut", {}, one.name), icon("file", 13)) : h("p", {}, one.name));
  return h("div.flagged", { key }, button({ class: "flag-line", "aria-expanded": String(open), onclick: () => unfold(key) }, icon("flag", 14), h("span", {}, flag.title), icon(open ? "down" : "right", 12)),
    open && h("div.flag-more", {}, flag.orders.map((one) => [h("small", {}, one.name ? `${one.how}: ${one.name}` : one.how), h("p", {}, `“${one.words}”`)]), flag.from.length > 0 && [h("small", {}, "What it read before"), flag.from.map(page)], flag.goes && [h("small", {}, "Would go"), h("p", {}, flag.goes)], h("p.flag-foot", {}, "This mark only informs. Where it is missing, that does not mean that something is safe")));
}

function askCard(ask) {
  if (ask.question.kind === "ask") return wantCard(ask);
  const q = ask.question, run = q.kind === "run", diff = q.diff.lines.length > 0, who = q.bot ? mate(q.bot).bot : openBot(), narrow = phone(), inside = diff && !roomy();
  const offers = !q.strict && (run || q.kind === "change"), own = ownReply(q), yes = own ? "Send my answer" : answers(ask), no = q.no || "Don’t", agree = () => decide(ask.id, own ? "no" : "once"), doubt = wary(q) && !own;
  // To try one is a step on the way, and the others are for those who look for them.
  const ways = q.ways.map((way) => {
    // For good is for good, so on a phone this one takes a second press.
    const key = `way-${ask.id}`, twice = narrow && way.choice === "forever", sure = S.sure === key;
    return button({ key: way.choice, class: near(way) ? "big" : "always", onclick: () => { if (twice && !sure) { S.sure = key; render(); } else { S.sure = ""; decide(ask.id, way.choice); } } }, twice && sure ? "Press again to delete for good" : way.label);
  });
  const always = offers && button({ class: "always", onclick: (event) => openMenu(event, { kind: "always", ask }) }, "Always allow", icon("down", 13));
  const instead = !["key", "limit", "plan"].includes(q.kind) && [asksAboutLines() && remarkChips(), h("form.instead", { onsubmit: (event) => { event.preventDefault(); if (saysInstead()) decide(ask.id, "no"); } }, h("input", { id: "instead", value: S.instead, placeholder: q.other || "Or say what to do instead", "aria-label": "Say what to do instead", autocomplete: "off", enterkeyhint: "send", oninput: (event) => { S.instead = event.target.value; render(); } }), saysInstead() && !own ? button({ class: "small main", onclick: () => decide(ask.id, "no") }, "Tell it") : !narrow && h("kbd", {}, "Enter"))];
  return h("section.ask", { key: `ask-${ask.id}`, "aria-label": q.title }, !q.bot && h("i.thread"), h("div.asker", {}, face(who.shape, narrow ? 48 : 36, "asks")),
    h("h2", {}, h("span.grow", {}, q.bot ? `${who.name}: ${q.title}` : q.title), S.talk.asks.length > 1 && h("small", {}, `1 of ${S.talk.asks.length}`)), q.why && h("p", {}, q.why),
    h("div.about-it", {}, q.items.length ? itemList(q) : q.detail && !diff && h("pre", {}, q.detail), inside && diffView(q.diff),
    h("div.facts", {}, diff ? [h("span.add", {}, `+${q.diff.added}`), q.diff.removed > 0 && h("span.del", {}, `−${q.diff.removed}`), S.showChanges && !inside ? "Shown on the right" : button({ class: "word", onclick: () => { S.farJob = ""; S.showChanges = true; S.file = ""; loadChanges(); render(); } }, inside ? "Show it larger" : "Show the change")]
      : [q.sum && h("span.sum", {}, q.sum), q.folder && h("span", {}, icon("folder", 14), folderName(q.folder)), q.note && h("span", {}, icon(["hand", "press"].includes(q.kind) ? "globe" : "undo", 14), q.note), run && q.shell && h("span", {}, icon("term", 14), `${q.shell}${q.stays ? ", runs until you stop it" : q.timeout_s ? `, stops after ${span(q.timeout_s)}` : ""}`)], q.because && h("span.because", {}, icon("shield", 14), q.because)), flagLine(q.flag, `ask-${ask.id}`)),
    narrow ? [h("div.acts", {}, ends(q) && slide({ id: ask.id, question: q, act: () => decide(ask.id, "once") }), button({ class: `big ${doubt ? "main" : ""}`, onclick: () => refuse(ask) }, no), !ends(q) && button({ class: `big ${doubt ? "" : "yes"}`, onclick: agree }, yes)), ways, always, instead]
      : [h("div.acts", {}, doubt ? [button({ key: "no", class: "big main", onclick: () => refuse(ask) }, no, h("kbd", {}, "Esc")), button({ key: "yes", class: "big", onclick: agree }, yes)] : button({ key: "yes", class: "big yes", onclick: agree }, yes, (own || !saysInstead()) && h("kbd", {}, `${CTRL} Enter`)), ways.filter((_, i) => near(q.ways[i])), !doubt && button({ key: "no", class: "big", onclick: () => refuse(ask) }, no, h("kbd", {}, "Esc")), h("span.grow"), ways.filter((_, i) => !near(q.ways[i])), always), instead]);
}

// ---------- The files that a session changed

/** With `about`, the person can say something about each line. */
export const diffView = (diff, about) => h("div.diff", { class: about ? "talks" : "" }, about && h("p.tip", {}, "Tap a line to say something about it"), h("div", {}, diff.lines.map((line) => {
  if (line.mark === "…") return h("div.gap", {}, "…");
  const here = about && line.line > 0 && { path: about.path, label: about.label, line: line.line, mark: line.mark, code: line.text };
  // Who selects text does not want to write.
  const row = h("div", { class: line.mark === "+" ? "add" : line.mark === "-" ? "del" : "", onclick: here ? () => { if (getSelection().isCollapsed) startRemark(here); } : undefined }, h("i", {}, line.line || ""), h("b", {}, line.mark === "-" ? "−" : line.mark), h("span", {}, line.text), here && h("em", { "aria-hidden": "true" }, "Comment"));
  return here ? [row, remarkRow(here)] : row;
})));

/** The remark about a line, or the field for one. */
function remarkRow(line) {
  const old = remarkOn(line);
  if (isOpenRemark(line)) return h("form.remark", { key: "remark", onsubmit: (event) => { event.preventDefault(); keepRemark(); } }, h("input.field", { value: S.remark.text, placeholder: "What about this line?", "aria-label": `About line ${line.line}`, autocomplete: "off", enterkeyhint: "done", ref: focused, oninput: (event) => { S.remark.text = event.target.value; render(); } }), small(old ? "Save" : "Add", () => keepRemark(), true));
  return old && h("div.remark", { key: `said-${line.mark}${line.line}` }, button({ class: "said-here", onclick: () => startRemark(line) }, icon("pen", 13), h("span.cut", {}, old.text.trim())), iconButton("x", "Take the remark back", () => dropRemark(line), 12, "tiny"));
}

/** What was moved or deleted may be a folder. */
const countOf = (files) => count(files.length, files.some((file) => ["moved", "deleted"].includes(file.state)) ? "change" : "file");

/** Too long, it loses its beginning, because the name is at its end. */
const pathOf = (text) => h("span.path.cut", {}, h("bdi", { dir: "ltr" }, text));

function changesPanel() {
  const ask = S.talk.asks[0]?.question, waits = ask?.diff.lines.length ? ask : undefined;
  const files = [waits && { path: waits.path, label: waits.path.replaceAll("\\", "/").replace(`${(S.talk.folder || "").replaceAll("\\", "/")}/`, ""), note: "Waits for you", diff: waits.diff, waits: true }, ...(S.changes ?? []).filter((one) => one.path !== waits?.path).map((one) => ({ ...one, note: { new: "New", gone: "Gone", moved: one.to?.includes("/") ? "Moved" : "Renamed", deleted: "Deleted", unreadable: "Cannot be read" }[one.state] ?? "Changed" }))].filter(Boolean);
  const open = files.find((file) => file.path === S.file) ?? files[0], covers = !roomy(), shut = () => { S.farJob = ""; S.showChanges = S.openedChanges = false; render(); };
  const plain = open?.about && !open.diff.lines.length;
  const doubt = waits && wary(waits), yes = (key) => button({ class: `big ${doubt ? "" : "yes"}`, onclick: () => decide(S.talk.asks[0].id, "once") }, answers(S.talk.asks[0]), key), no = button({ class: `big ${doubt ? "main" : ""}`, onclick: () => decide(S.talk.asks[0].id, "no") }, saysInstead() ? "Tell it" : "Don’t");
  return h("aside.changes", { key: "changes", class: `${covers ? "covers" : ""} ${plain ? "plain" : ""}`, "aria-label": "Changes" }, h("header", {}, h("b", {}, "Changes"), h("span.grow", {}, S.farJob && !files.length ? S.farWaits ? "On their way from your computer" : "Nothing changed" : countOf(files)), !S.farJob && S.talk.changed.some((file) => !file.locked) && button({ class: "word", onclick: () => undo() }, icon("undo", 14), S.sure === "undo" ? "Undo all of them?" : "Undo all"), iconButton("x", "Close the changes", shut, phone() ? 18 : 14)),
    h("div.names", {}, files.map((file) => h("div.name", { key: file.path, class: `${file === open ? "on" : ""} ${file.to ? "moves" : ""}` }, button({ class: "open", onclick: () => { S.file = file.path; render(); } }, file.waits ? h("i.dot") : icon("check", 13), file.to ? h("span.both", {}, pathOf(file.label), pathOf(`→ ${file.to}`)) : pathOf(file.label), h("span", {}, file.note), file.diff.added > 0 && h("small.add", {}, `+${file.diff.added}`), file.diff.removed > 0 && h("small.del", {}, `−${file.diff.removed}`)), !file.waits && !file.locked && iconButton("undo", `Undo ${file.label}`, () => undo(file.path), 14)))),
    open && h("div.lines", { key: open.path }, plain ? h("p.about", {}, open.about) : diffView(open.diff, open)),
    // The question lies below, so its answers come along.
    covers && waits && h("div.acts", {}, phone() ? [no, yes()] : [doubt ? [no, yes()] : [yes(!saysInstead() && h("kbd", {}, `${CTRL} Enter`)), no], h("span.grow"), small("Back to the question", shut)]));
}

// ---------- The page that the bot has open

/** What the bot sees in its browser. While the person has the page, nobody looks at it, so there is nothing to show. */
function pagePanel() {
  const { page } = S.talk, bot = openBot(), yours = page.whose === "you", sight = !yours && S.sight?.url;
  return h("aside.changes.page-pane", { key: "page", class: roomy() ? "" : "covers", "aria-label": "The page in its browser" },
    h("header", {}, icon("globe", 15), h("b.cut", { title: page.address }, page.site || "Its browser"), h("span.grow"), page.ready && !busy() && h("small.cut", {}, `Stopped before ${page.ready}`), yours ? h("small", {}, "Yours") : busy() ? h("small", {}, `${bot.name} works here`) : !phone() && button({ class: "word", title: "Opens its window on your computer", onclick: takePage }, "Take over"), iconButton("x", "Close the page", shutPage, phone() ? 18 : 14)),
    yours ? h("div.away", {}, face(bot.shape, 72, "sleep"), h("b", {}, `${bot.name} doesn’t look`), h("p", {}, "The page is in the browser window on your computer"), !phone() && small("Show the window", takePage))
      : h("div.sight", {}, sight ? h("div.view", {}, h("img", { src: sight, alt: page.title || page.site, draggable: "false" }), (S.talk.asks[0]?.question.kind === "press" || page.ready) && S.sight.shot === page.shot && page.mark.length === 4 && h("i.mark", { style: `left:${page.mark[0] / 100}%;top:${page.mark[1] / 100}%;width:${page.mark[2] / 100}%;height:${page.mark[3] / 100}%` })) : h("div.blank"), page.title && h("p.cut", {}, page.title)));
}

// ---------- A session

function head() {
  const bot = openBot(), turn = S.talk, title = turn?.title || info(S.route.id)?.title || S.sent?.text || "", files = [...(turn?.changed ?? [])];
  const mood = turn?.asks.length ? "asks" : busy() ? "live" : turn?.turns.at(-1)?.state === "failed" && turn.turns.at(-1).halt?.kind !== "limit" ? "stuck" : "idle";
  const sum = (key) => files.reduce((all, file) => all + file[key], 0);
  const job = ownJob();
  if (job && !files.length && (job.files || job.busy)) files.push({ added: job.added, removed: job.removed, state: "" });
  const changes = files.length > 0 && !(S.showChanges && roomy()) && button({ class: "changed", onclick: () => { S.farJob = ""; S.showChanges = true; S.openedChanges = false; loadChanges(); render(); } }, job ? (job.files ? `${job.files} ${job.files === 1 ? "file" : "files"}` : "Changes") : countOf(files), sum("added") > 0 && h("small.add", {}, `+${sum("added")}`), sum("removed") > 0 && h("small.del", {}, `−${sum("removed")}`));
  const page = turn?.page?.whose && !(pageShows() && roomy()) && !(phone() && changes) && button({ class: "changed", title: "Show the page in its browser", onclick: openPage }, icon("globe", 14), !phone() && h("span.cut", {}, turn.page.site || "Its browser"));
  if (phone()) return h("header.head", {}, iconButton("menu", "Bots and sessions", () => { S.drawer = true; render(); }, 20), button({ class: "whose", onclick: () => goPage(bot.id) }, h("b.cut", {}, bot.name), h("span.cut", {}, title)), page, changes, !turn?.trial && iconButton("dots", "More", (event) => openMenu(event, { kind: "session", id: S.route.id, bot: bot.id }), 20));
  return h("header.head", {}, !docked() && iconButton("side", `Show the sidebar, ${CTRL} B`, showSide), button({ class: "bot", title: `Manage ${bot.name}`, onclick: () => goPage(bot.id) }, face(bot.shape, 24, mood), bot.name), h("span.title.cut", {}, title), h("span.grow"), page, changes);
}

const queue = () => (S.talk?.queue ?? []).map((one, i) => h("div.waiting", { key: `waits-${one.id}` }, h("span.cut.grow", {}, one.text), busy() && one.now && !one.held ? h("small", {}, phone() ? "On its way" : `Waiting to tell ${openBot().name}`) : busy() && !one.held ? [button({ class: "word", onclick: () => tellWaiting(one) }, "Tell it now"), h("small", {}, i && !S.talk.queue[i - 1].held ? "Then" : "Next")] : [h("small", {}, "Waiting"), button({ class: "word", onclick: () => sendWaiting(one.id) }, busy() ? "Send next" : "Send now")], iconButton("pen", "Edit this message", () => unqueue(one.id, true), 15), iconButton("x", "Do not send it", () => unqueue(one.id), 15)));

/** Only a browser on the same computer reaches what listens there. */
const isNear = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
/** Commands that stay running, with what they wrote if somebody asks for it. */
const stays = () => (S.talk?.stays ?? []).map((one) => {
  const key = `stay-${one.id}`, open = S.unfolded.has(key), over = one.state === "over", sites = over ? [] : one.ports.slice(0, phone() ? 1 : 2).map((port) => `localhost:${port}`);
  return h("section.stay", { key, class: over ? "over" : "", "aria-label": one.command }, h("div.stay-row", {},
    button({ class: "stay-what", "aria-expanded": String(open), onclick: () => unfold(key) }, icon("term", 15), h("code.cut", {}, one.command.split("\n")[0]), icon(open ? "down" : "right", 12)), h("span.grow"),
    sites.map((site) => (isNear ? h("a.word", { href: `http://${site}`, target: "_blank", rel: "noreferrer" }, site) : h("small", {}, site))), h("small", {}, over ? one.note : lasts(one.began_ms)),
    over ? iconButton("x", "Take it off the list", () => stopStay(one.id), 15) : button({ class: "word", onclick: () => stopStay(one.id) }, "Stop")), open && (one.said.trim() ? outputBox(one.said) : h("p", {}, "It has not written anything yet")));
});

/** The words that somebody looks for in this session, and the way from one place to the next. */
function findBar() {
  const { find } = S;
  if (!find) return undefined;
  const n = find.places.length, few = n < 2;
  return h("div.find-bar", { key: "find-bar", role: "search" }, icon("search", 15),
    h("input", { id: "find", value: find.text, placeholder: "Find in this session", "aria-label": "Find in this session", autocomplete: "off", enterkeyhint: "search", oninput: (event) => findText(event.target.value), onkeydown: (event) => { if (event.key === "Enter" && !event.ctrlKey && !event.metaKey) { event.preventDefault(); findNext(event.shiftKey ? -1 : 1); } } }),
    h("small", { role: "status" }, !find.text.trim() || find.fresh ? "" : n ? `${find.at + 1} of ${n}` : "Not found"),
    iconButton("up", "Previous, Shift Enter", () => findNext(-1), 15, few ? "off" : ""), iconButton("down", "Next, Enter", () => findNext(1), 15, few ? "off" : ""), iconButton("x", "Close, Esc", stopFind, 14));
}


/** The chat goes from one session to the next. */
const partBefore = () => (inChat() ? chat().parts[chat().parts.indexOf(S.route.id) - 1] : undefined);
/** The way back from an older part of the chat to where it goes on. */
const partNow = () => inChat() && chat().session !== S.route.id && h("div.earlier", {}, small("Go to where the chat is now", goChat));
/** The chat with the assistant as a row, above everything else. */
export function chatRow(kind) {
  const now = chat(), row = now && bots().find((one) => one.bot.id === now.bot);
  if (!row) return undefined;
  const turn = turnOf(now.session), mood = turn ? (turn.asks ? "asks" : "live") : "idle", on = S.route.id === now.session, one = info(now.session), last = one && gist(one), says = turn?.asks || (turn ? "Works" : last?.what || "Ask it anything, or give it work");
  const side = h("small", { class: mood === "asks" ? "asks" : "" }, mood === "asks" ? "Asks" : turn ? lasts(turn.began_ms) : isUnseen(now.session) ? h("i.dot") : last?.note);
  if (kind === "phone") return button({ key: "chat", class: "who chat-row", onclick: goChat }, face(row.bot.shape, 40, mood), h("span.about", {}, h("b.cut", {}, "Chat"), h("span.cut", {}, says)), side);
  return h("div.row.bot-row.chat-row", { key: "chat", class: on ? "on" : "" }, button({ class: "open", "aria-current": on ? "true" : undefined, onclick: goChat }, face(row.bot.shape, 30, mood), h("span.about", {}, h("b.cut", {}, "Chat"), h("span.cut", {}, says)), side));
}
export function session() {
  const talk = S.talk, turns = [...(talk?.turns ?? [])], ask = talk?.asks[0], goal = goalOf(S.route.id), writes = S.edit?.kind === "goal" && S.edit.id === S.route.id;
  if (S.sent && S.sent.id === S.route.id) turns.push({ id: `turn-${(talk?.from ?? 0) + turns.length}`, text: S.sent.text, files: S.sent.files, at_ms: S.sent.at_ms, work: [], answer: [], state: "live", took: "", error: "" });
  return h("div.session", { key: `session-${S.route.id}` },
    h("div.main", {}, head(),
      h("div.log", { id: "log", key: "log", class: `${ask ? "asked" : ""} ${S.find ? "sought" : ""}`, tabindex: "-1", onscroll: (event) => scrolled(event.target) }, h("div.column", {},
        talk && !talk.from && partBefore() && h("div.earlier", {}, small("Show what came before", () => goSession(S.route.bot, partBefore()))),
        talk?.from > 0 && h("div.earlier", {}, small(`Show ${Math.min(talk.from, 30)} earlier messages`, earlier)), turns.map((turn, i) => turnView(turn, i === turns.length - 1)), talk && !busy() && (writes ? goalForm() : goal && goal.goal.state !== "offered" && goalCard(goal, turns.at(-1)?.ended_ms ?? 0)),
        (talk?.agains ?? []).map((one) => h("section.goal-line", { key: one.job.id, "aria-label": "It comes back by itself" }, icon("clock", 15), h("p", {}, h("b", {}, one.when), h("span", {}, one.why)), button({ class: "word", "aria-label": `Remove: ${one.when}`, onclick: () => dropAgain(one) }, "Remove"))),
        talk && partNow(),
        !busy() && eventInTalk(talk?.event),
        !busy() && (talk?.far ?? []).map((line, i) => h("p.far-wait", { key: `far-${i}`, role: "status" }, icon("home", 14), line)))),
      findBar(),
      h("div.foot", { key: "foot" }, !S.atEnd && button({ key: "latest", class: "latest", onclick: () => { S.follow = true; render(); } }, busy() ? "Follow along" : "Latest", icon("down", 13)), ask ? [askCard(ask), ask.question.later ? [queue(), stays(), composer()] : !phone() && [queue(), S.typing && composer()]] : [queue(), stays(), composer()])),
    talk && (S.showChanges ? changesPanel() : pageShows() && talk.page.whose && pagePanel()));
}
