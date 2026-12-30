// What the page knows, how it talks to Bloody, and what a person can do. The other files only draw.
import { stopReading } from "/aloud.js";
import { ALT, draw, folderName } from "/kit.js";
import { editJob, page } from "/pages.js";
import { tendHub } from "/hub.js";
import { loadEvents } from "/events.js";
import { askFolder, menuShut } from "/menus.js";
import { step as showNext } from "/shown.js";
import { openCopies } from "/copies.js";
import { chooseCodeModel, loadFarChanges, openProjects, ownJob, sendPull } from "/coding.js";
import { saveAction } from "/making.js";
import { lookAround } from "/servers.js";
import { onlyFirst, wary } from "/slide.js";
import { answerFar, byKeys } from "/far.js";
import { aboutFiles, wantsBlank } from "/talk.js";

const read = (name, or) => { try { return JSON.parse(localStorage.getItem(`bloody.${name}`)) ?? or; } catch { return or; } };
const write = (name, value) => { try { localStorage.setItem(`bloody.${name}`, JSON.stringify(value)); } catch { /* a private window may refuse */ } };

/** Everything that the page shows. */
export const S = {
  token: "", locked: false, away: false,
  home: undefined, running: [], news: 0,
  /** Pictures that were fetched, and the one that is open. */
  looks: new Map(), shown: undefined,
  route: { page: "talk", bot: "", id: "" },
  /** The open session, its turns from `from` on. */
  /** The turn that is read out. */
  reads: "",
  talk: undefined, sent: undefined, follow: true, atEnd: true, unfolded: new Set(),
  text: "", files: [], folder: "", instead: "",
  /** What was written about lines of the changes, and the one that is being written. */
  remarks: [], remark: undefined,
  /** What was chosen for a session that has not begun, and the lines about where a message goes. */
  terms: {}, goes: [],
  /** A message that is being changed: `waited` if it was in the queue, and what stood in the field before. */
  redo: undefined,
  /** Somebody was writing when the question came, so the field stays. */
  typing: false,
  /** What this server is called, and how often something was changed in it. */
  began: 0, touches: undefined,
  changes: undefined, showChanges: false, openedChanges: false, file: "",
  /** The coding job whose changes are open, if its session is on another computer. */
  farJob: "",
  /** Whether the page in the browser of the bot is shown: "asked", or "aside" if only there is room. The session where the person closed it, and its picture. */
  showPage: false, shutPage: "", sight: undefined,
  bot: undefined, settings: undefined,
  menu: undefined, palette: undefined, find: undefined, draft: undefined, putBy: undefined, ask: undefined, drawer: false, side: read("side", true), sure: "", toast: undefined,
  edit: undefined, account: undefined,
  /** Answers that are being written in the list of what waits. */
  replies: {},
  /** What was chosen for the questions of a bot that are still open. */
  picks: {},
  wide: innerWidth, high: innerHeight,
};
/** For trying the page out. */
globalThis.bloody = S;

export const phone = () => S.wide < 720;
/** Whether the changes fit next to the session. If not, they cover it. */
/** Whether the sidebar has a place of its own. In a small window it lies over the page while it is open. */
export const docked = () => S.wide >= 960 && S.side;
export const showSide = () => { if (S.wide < 960) S.drawer = true; else { S.side = true; write("side", true); } render(); };
export const hideSide = () => { if (S.wide < 960) S.drawer = false; else { S.side = false; write("side", false); } render(); };
/** How wide the page next to the sidebar is. */
export const pageWide = () => S.wide - (docked() ? 264 : 16);
export const roomy = () => !phone() && pageWide() >= 808;

let planned = false;
export function render() {
  if (planned) return;
  planned = true;
  const go = () => { if (!planned) return; planned = false; draw(document.getElementById("app"), page()); after(); };
  if (document.hidden) setTimeout(go, 50); else requestAnimationFrame(go);
}

// ---------- Talking to Bloody

class Refusal extends Error { constructor(text, status = 0) { super(text); this.status = status; } }

/** Where Bloody runs: a server that only lets paired devices in, or the computer with the window. */
export const paired = () => S.settings?.paired ?? S.paired;
export const yours = () => (paired() ? "your server" : "your computer");
const lost = () => (paired() ? "Cannot reach Bloody. Does your server run?" : "Cannot reach Bloody. Is it still open on your computer?");

export async function call(path, body, raw) {
  let answer;
  try {
    answer = await fetch(path, { method: body === undefined ? "GET" : "POST", headers: { authorization: `Bearer ${S.token}` }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  } catch {
    if (!S.away) { S.away = true; render(); }
    throw new Refusal(lost());
  }
  if (S.away) { S.away = false; render(); refresh(); }
  const text = await answer.text();
  let value;
  try { value = text ? JSON.parse(text) : {}; } catch { value = {}; }
  if (answer.status === 401) { S.paired = value.code === "pair"; S.locked = true; render(); throw new Refusal(S.paired ? "This device has no key any more." : "The key in this address is an old one."); }
  if (!answer.ok) throw new Refusal(value.message ?? value.error?.message ?? "That did not work.", answer.status);
  return value;
}

/** Does something, and says so if it did not work. */
export async function act(what, order = {}) {
  try { return await call(`/api/do/${what}`, order); } catch (problem) { complain(problem.message); return undefined; }
}

/** `undo` is what the button does, and `word` is what it says. */
export function tell(text, undo, word = "Undo") { toast({ text, undo, word, until: Date.now() + (undo ? 8000 : 2500) }); }
/** That Bloody cannot be reached stands on top already, for as long as it is true. */
export function complain(text) { if (text !== lost()) toast({ text, bad: true, until: Date.now() + 8000 }); }
/** What a bot says waits until the message of another one is gone. Its button must not change below a finger. */
let waiting = [];
function toast(next) {
  // One with an Undo keeps its time.
  if (next.bot && (S.toast?.undo || (S.toast?.bot && S.toast.session !== next.session))) { waiting = [...waiting.filter((one) => one.session !== next.session && (one.mood === "asks" || next.mood === "asks")), next]; return; }
  S.toast = next;
  render();
  setTimeout(() => { if (S.toast === next) shutToast(); }, next.until - Date.now());
}
export function shutToast() {
  S.toast = undefined;
  const next = waiting.find((one) => one.mood === "asks") ?? waiting[0];
  waiting = waiting.filter((one) => one !== next);
  if (next) toast({ ...next, until: Date.now() + 9000 }); else render();
}

// ---------- What is where

export const bots = () => S.home?.bots ?? [];
export const mate = (id) => bots().find((row) => row.bot.id === id) ?? { bot: { id, name: "Bloody", shape: "drop", job: "", skills_off: [] }, sessions: [], days: [] };
export const openBot = () => mate(S.route.bot).bot;
/** A program that works here has its own models and modes: a bot that is one itself, or the one that the open chat was given to. */
export const agentOf = (id = S.route.bot) => mate(id).agent ?? (id === S.route.bot ? chatAgent() : undefined);
/** Who works in the open chat, or in the one that begins: `maker` is a program, "bloody", or "" as long as nobody said anything. */
export const worker = () => terms().works ?? { maker: "" };
export const chatAgent = () => {
  if (!["talk", "home"].includes(S.route.page) || mate(S.route.bot).agent) return undefined;
  if (S.route.id) return S.talk?.id === S.route.id ? S.talk.agent : undefined;
  return S.route.page === "talk" && S.works?.agent && S.works.bot === S.route.bot && S.works.maker === worker().maker ? S.works.agent : undefined;
};
export const turnOf = (id) => S.running.find((turn) => turn.session === id);
export const info = (id) => { for (const row of bots()) for (const one of row.sessions) if (one.id === id) return { ...one, bot: row.bot.id }; return undefined; };
export const hasModel = () => !S.home || Boolean(S.home.config.model || openBot().model || openBot().first?.maker || chatAgent());
/** The model and permissions that count for a bot. */
export function configOf(bot) {
  const every = S.home.config;
  return { model: bot.model || every.model, provider: bot.model ? bot.provider : every.provider, base_url: bot.model ? bot.base_url : every.base_url, approvals: bot.approvals || every.approvals, limits: bot.limits || every.limits };
}
/** The same for the open chat, where a program may work instead. */
export const configHere = () => { const config = configOf(openBot()), agent = chatAgent(); return agent ? { ...config, provider: agent.provider, base_url: "", model: agent.models.find((one) => one.on)?.id ?? "own" } : config; };
export const sameChoice = (a, b) => a.provider === b.provider && (a.provider !== "compatible" || a.base_url === b.base_url);
/** The name and the place of a service, which the page has from the start. */
export const serviceName = (choice) => S.home?.services.find((one) => sameChoice(one.choice, choice)) ?? { name: choice.provider, title: choice.provider, here: false };
export function modelName(choice, id) {
  const agent = [chatAgent(), ...bots().map((row) => row.agent)].find((one) => one?.provider === choice.provider);
  if (agent && (id === "own" || agent.models.find((one) => one.on)?.id === id)) return id === "own" ? agent.models[0].name : agent.model;
  if (id === "own") return `As set in ${serviceName(choice).name}`;
  for (const catalog of S.home?.catalogs ?? []) if (sameChoice(catalog.choice, choice)) for (const model of catalog.models) if (model.id === id) return model.name;
  return (id ?? "").split("/").pop();
}
/** Everything that waits for the person, without what they look at right now. */
/** Where each line of the list stands while somebody looks at it. What is gone may come back to its place. */
let places = [], moved = 0, seenAs = "";
const keyOf = (one) => one.event ? (one.event.many ? `crowd-${one.event.state}-${one.event.rule}` : `event-${one.event.id}`) : one.far ? one.far.mark : `${one.kind}-${one.session || one.job}-${one.ask?.id ?? one.number}`;
/** What is new comes last, so that no button moves away under a finger. */
function inPlace(all) {
  if (S.route.page !== "waiting") { places = []; seenAs = ""; return all; }
  for (const one of all) if (!places.includes(keyOf(one))) places.push(keyOf(one));
  const list = [...all].sort((a, b) => places.indexOf(keyOf(a)) - places.indexOf(keyOf(b))), now = list.map(keyOf).join();
  if (now !== seenAs) { seenAs = now; moved = Date.now(); }
  return list;
}
export const matters = () => inPlace((S.home?.matters ?? []).filter((one) => !(S.route.page === "talk" && one.session && one.session === S.route.id && !document.hidden && one.kind !== "held")));
const ended = () => matters().filter((one) => one.kind !== "approval" && one.kind !== "held");
export const isUnseen = (id) => ended().some((one) => one.session === id);
export function moodOf(row) {
  const turns = S.running.filter((turn) => turn.bot === row.bot.id);
  if (turns.some((turn) => turn.asks) || S.home.matters.some((one) => one.kind === "approval" && one.bot === row.bot.id)) return "asks";
  if (turns.length) return "live";
  if (S.home.paused) return "sleep";
  if (!row.sessions.length) return row.bot.id === S.route.bot ? "idle" : "sleep";
  const fresh = ended().find((one) => one.owner === row.bot.id);
  if (fresh) return fresh.kind === "failed" ? "stuck" : "done";
  return Date.now() - row.sessions[0].updated_ms > 259200000 && row.bot.id !== S.route.bot ? "sleep" : "idle";
}
export const folders = () => {
  const known = [];
  const add = (path) => { const clean = opens((path ?? "").replaceAll("\\", "/")); if (clean && !known.some((one) => one.toLowerCase() === clean.toLowerCase())) known.push(clean); };
  add(S.folder);
  for (const one of bots().flatMap((row) => row.sessions).sort((a, b) => b.updated_ms - a.updated_ms)) if (known.length < 8) add(one.folder);
  for (const row of bots()) add(row.bot.folder);
  add(S.home?.workspace);
  if (S.home?.server) S.home.folders.forEach(add);
  return known;
};
export const busy = () => Boolean(S.talk?.busy || (S.sent && S.route.id));

// ---------- Going places. The address after # says where, so that "back" works.

/**
 * On a phone, "back" closes what lies on top. So that there is something to go back from, the history gets a step of
 * its own for it. `held` says that we are on such a step, `leaving` that we are on the way off it.
 */
let held = Boolean(history.state?.over), leaving = 0, after_leaving;
const over = () => phone() && Boolean((S.menu && S.menu.kind !== "mention") || S.palette || S.ask || S.draft || S.skill || S.quick || S.source || S.shown || S.rewind || S.undoing || S.drawer || S.edit?.kind === "rename" || (S.showChanges && S.route.id));
function hold() {
  if (leaving || S.locked) return;
  if (over() && !held) { history.pushState({ over: true }, "", location.hash); held = true; }
  else if (!over() && held) { held = false; leaving = setTimeout(left, 600); history.back(); }
}
function left() { clearTimeout(leaving); leaving = 0; const next = after_leaving; after_leaving = undefined; if (next) go(...next); else render(); }
function popped() {
  const was = held;
  held = Boolean(history.state?.over);
  if (leaving) { left(); return; }
  if (was && !held && over()) { closeTop(); render(); return; }
  clear();
  arrive();
}
/** Closes whatever lies on top of the page, because another one comes. */
function clear() {
  S.menu = S.palette = S.ask = undefined;
  if (S.draft) closeDraft();
  S.skill = S.quick = S.source = S.shown = S.rewind = S.undoing = undefined;
}

export function go(path, replace) {
  if (leaving) { after_leaving = [path, replace]; return; }
  clear();
  if (location.hash !== `#${path}`) history[replace || held ? "replaceState" : "pushState"](null, "", `#${path}`);
  else if (held) history.replaceState(null, "", `#${path}`);
  held = false;
  arrive();
}
export const goBot = (id) => go(`/${id}`);
/** The chat with the assistant, which is one session after another. */
export const chat = () => (S.home?.chat?.bot ? S.home.chat : undefined);
export const inChat = (id = S.route.id) => Boolean(id && chat()?.parts.includes(id));
/** The sessions of a bot without the chat, which has a row of its own. */
export const sessionsOf = (row) => row.sessions.filter((one) => !inChat(one.id));
export const goChat = () => goSession(chat().bot, chat().session);
export async function chooseAssistant(bot) { if (await act("assistant", { bot })) { await loadHome(); tell(bot ? `${mate(bot).bot.name} is your assistant. The chat is at the top` : "Nobody is your assistant now. What you said stays in the sessions"); } }
/** The morning brief as the person wants it from now on. */
export async function saveBrief(brief) { await act("brief", { brief }); await loadBot(); }
export async function briefNow() { if (await act("brief", { choice: "now" })) goChat(); }
export const goSession = (bot, id) => go(`/${bot}/s/${id}`);
export const goPage = (id, part = "") => go(`/${id}/page${part ? `/${part}` : ""}`);
export const goSettings = (tab = phone() ? "" : "models") => go(`/settings${tab ? `/${tab}` : ""}`);
/** Opens the page where this service is. */
export function goConnection(name) { goSettings("connections"); S.sought = { text: name, at: location.hash }; }
/** Opens the page with that line of the memory, which stays lit until another page opens. */
export function goMemory(hit) {
  if (hit.bot) goPage(hit.bot, phone() ? "notes" : ""); else goSettings("memory");
  S.sought = { text: hit.text, at: location.hash };
}
export const goWaiting = () => { if (S.toast?.bot !== undefined) S.toast = undefined; waiting = []; go("/waiting"); };
export const fresh = () => go(`/${S.route.bot || "bloody"}`);

/** On the first page of a phone the field belongs to the chat, whichever bot was open last. No bot can have "@" in its ID. */
const draftKey = (r = S.route) => (r.page === "home" && chat() ? "@chat/" : `${r.bot}/${r.id}`);
/** Whether this page has the field. On the others `S` still holds what stood in it last, which belongs to its draft and to nobody else. */
const writes = (r = S.route) => r.page === "talk" || r.page === "home";
/** Drafts for sessions that keep nothing. They are gone with the tab. */
const briefDrafts = () => { try { return JSON.parse(sessionStorage.getItem("bloody.drafts")) ?? {}; } catch { return {}; } };
/** The sessions that keep nothing, as far as this page ever knew. They may be gone from every list when a draft still needs a place. */
const passed = new Set();
const keepsNothing = (id) => passed.has(id) || Boolean(info(id)?.terms?.brief);
/** What was written and not sent, with its files and the folder that was chosen for it. */
export function draftOf(key) { const kept = briefDrafts()[key] ?? read("drafts", {})[key]; return typeof kept === "string" ? { text: kept, files: [], folder: "" } : kept; }
function saveDraft(key, { text, files, folder, remarks = draftOf(key)?.remarks ?? [], instead = draftOf(key)?.instead ?? "", insteadFor = draftOf(key)?.insteadFor, passes }) {
  const id = key.slice(key.indexOf("/") + 1), brief = passes ?? Boolean(id ? keepsNothing(id) || briefDrafts()[key] : key === draftKey() ? S.terms.brief : briefDrafts()[key]);
  const drafts = read("drafts", {}), passing = briefDrafts(), ready = plain(files.filter((file) => !file.loading));
  // What was chosen for a chat that did not begin yet is part of what somebody wanted there.
  const works = id ? undefined : key === draftKey() ? S.terms.works : draftOf(key)?.works;
  delete drafts[key];
  delete passing[key];
  if (text.trim() || ready.length || remarks.length || instead.trim()) (brief ? passing : drafts)[key] = { text, files: ready, folder, remarks, instead, insteadFor: instead.trim() ? insteadFor : undefined, brief, works };
  write("drafts", drafts);
  try { sessionStorage.setItem("bloody.drafts", JSON.stringify(passing)); } catch { /* a private window may refuse */ }
}
/** While a message is being changed, what stood in the field before is the draft. */
const keepDraft = (key = draftKey()) => saveDraft(key, { ...(S.redo ?? S), remarks: S.remark ? put(S.remarks, S.remark) : S.remarks, instead: S.instead, insteadFor: S.insteadFor ?? S.talk?.asks[0]?.id });
const nothing = { text: "", files: [], folder: "", remarks: [], instead: "" };
export const hasDraft = (bot, id) => Boolean(draftOf(`${bot}/${id}`));

function arrive() {
  stopReading();
  const [path, asked] = location.hash.slice(1).split("?job="), parts = path.split("/").filter(Boolean), was = S.route;
  // A computer that is connected with this server can bring a job along. It only fills in the form.
  if (asked) { history.replaceState(null, "", `#${path}`); brought = asked; }
  if (was.bot && begun && (was.page === "talk" || was.page === "home")) keepDraft();
  let next = { page: "home", bot: was.bot || read("bot", "bloody"), id: "" };
  if (parts[0] === "settings") next = { ...next, page: "settings", tab: parts[1] === "plugins" ? "connections" : parts[1] ?? (phone() ? "" : "models"), part: parts[1] === "skills" ? parts[2] ?? "" : "" };
  else if (parts[0] === "waiting") next = { ...next, page: "waiting" };
  else if (parts[0]) {
    next.bot = parts[0];
    next.page = parts[1] === "page" ? "bot" : "talk";
    if (parts[1] === "s") next.id = parts[2] ?? "";
    if (parts[1] === "page") next.part = parts[2] ?? "";
  }
  // Only a phone has a page with every bot. On a wide window the sidebar shows them.
  if (next.page === "home" && !phone()) next.page = "talk";
  leaveLast(next);
  const moved = !begun || next.bot !== was.bot || next.id !== was.id || next.page !== was.page || next.part !== was.part || next.tab !== was.tab;
  if (moved) keepSpot(was);
  finish(was);
  if (moved && was.id && S.redo) redos.set(was.id, { redo: S.redo, text: S.text, files: S.files, folder: S.folder });
  S.route = next;
  S.menu = S.palette = undefined;
  S.edit = reopened;
  reopened = undefined;
  S.drawer = false;
  S.sure = "";
  // The list says the same as a message about a bot.
  waiting = next.page === "waiting" ? [] : waiting.filter((one) => one.session !== next.id);
  if (S.toast?.bot && (next.page === "waiting" || (next.id && S.toast.session === next.id))) { S.toast = undefined; queueMicrotask(shutToast); }
  if (next.page !== "settings" && next.page !== "waiting") write("bot", next.bot);
  if (next.page === "talk" || next.page === "home") {
    if (moved) {
      // What was typed while the first message was on its way belongs to the session that it began.
      const typed = !was.id && next.id && S.sent?.id === next.id ? { text: S.text, files: S.files } : {};
      if (typed.text !== undefined) { saveDraft(draftKey(was), nothing); for (const one of coming) if (one.key === draftKey(was)) one.key = draftKey(next); }
      const draft = draftOf(draftKey(next)) ?? nothing;
      Object.assign(S, { talk: undefined, sent: S.sent?.id === next.id ? S.sent : undefined, follow: true, atEnd: true, instead: draft.instead ?? "", insteadFor: draft.insteadFor, changes: undefined, farJob: "", showChanges: false, showPage: false, sight: undefined, file: "", files: begun && writes(was) && draftKey(was) === draftKey(next) ? S.files : draft.files, text: draft.text, folder: opens(draft.folder) || pickFolder(next), remarks: draft.remarks ?? [], remark: undefined, terms: typed.text !== undefined ? S.terms : next.id ? {} : { ...(draft.brief ? { brief: true } : {}), ...(draft.works ? { works: draft.works } : {}) }, redo: undefined, typing: false, find: soon?.id === next.id ? soon : undefined, ...typed, ...redos.get(next.id) });
      soon = undefined;
      redos.delete(next.id);
      S.unfolded.clear();
      const spot = S.find ? undefined : spots.get(next.id);
      S.back = spot;
      if (next.id) { see(next.id); loadTalk(spot?.from); } else if (S.home && worker().maker) loadWorks();
    } else if (next.id) { see(next.id); loadTalk(); }
  }
  if (next.page !== "bot" || next.part !== "events") S.events = undefined;
  if (next.page === "bot") loadBot();
  if (next.page === "settings") { loadSettings(); S.seek = undefined; if (S.account) S.account.chosen = false; if (next.tab === "copies") openCopies(); if (next.tab === "projects") openProjects(); if (next.tab === "skills" && next.part) openSkill(next.part); if (next.tab === "connections") { S.hub = undefined; tendHub("check"); lookAround(); } }
  if (S.home && !bots().some((row) => row.bot.id === next.bot)) { go("/bloody", true); return; }
  render();
  // Only after the drawing is there a field to type in.
  if (next.page === "talk" && !phone()) requestAnimationFrame(() => document.getElementById(S.find ? "find" : "write")?.focus());
}

/** Stops every bot, or lets them work again. */
export async function pauseAll(on) { if (await act(on ? "pause" : "resume")) { await loadHome(); if (on) tell("All bots are paused", () => pauseAll(false), "Resume"); } }
/** What the person chose for the open session: whether memory stays out, and whether anything is kept. */
export const terms = () => (S.route.id && info(S.route.id)?.terms) || (S.route.id || S.terms.works?.maker || !openBot().first?.maker ? S.terms : { ...S.terms, works: openBot().first });
/** Asks who can work here, and what the program that does so offers. With `use` that one may from now on. */
export async function loadWorks(use = "", works = worker(), choice = "") {
  const { bot } = S.route, done = await act("works", { bot, text: use, choice, folder: S.folder, terms: { ...terms(), works } });
  if (done && S.route.bot === bot) { S.works = { bot, maker: works.maker, rows: done.works, agent: done.agent }; render(); }
  return done;
}
const toBegin = () => S.route.page === "talk" && !S.route.id;
/** Another one works in this chat. Once it began that takes a new one, with the same bot in the same folder. */
export async function pickWorks(maker) {
  const { bot, id } = S.route, { folder } = S, works = { maker, model: "", mode: "" };
  S.menu = undefined;
  if (!await loadWorks(maker === "bloody" ? "" : maker, works)) return;
  if (!toBegin()) { if (S.route.bot !== bot || S.route.id !== id) return; goBot(bot); S.folder = folder; }
  await setTerms({ works });
  await loadHome();
  if (!phone()) focusWrite();
}
/** The model or the mode of the program in this chat. */
export async function tuneWorks(change) { S.menu = undefined; await setTerms({ works: { ...worker(), ...change } }); if (S.route.id) await loadTalk(S.talk?.from); else await loadWorks(); }
/** Who works in the new chats of a bot. */
export async function pickFirst(bot, maker) { if (maker === "bloody" || await loadWorks(maker, { maker })) await saveBot(bot, { first: { maker: maker === "bloody" ? "" : maker, model: "", mode: "" } }); else { S.menu = undefined; render(); } }
export async function setTerms(change) {
  const next = { no_notes: false, brief: false, ...terms(), ...change }, { bot, id } = S.route;
  const key = draftKey(), quiet = next.brief;
  S.terms = next;
  for (const one of coming) if (one.key === key) one.quiet = Boolean(quiet);
  if (id) { if (!(await act("terms", { bot, session: id, terms: next }))) return; await loadHome(); }
  // What was written down before moves along at once, so that nothing of it stays where it may not be.
  if (draftKey() === key) keepDraft(); else { const draft = draftOf(key); if (draft) saveDraft(key, { ...draft, passes: Boolean(quiet) }); }
  loadGoes();
}
export async function loadGoes() { const done = await act("goes", { bot: S.route.bot, files: plain(S.files.filter((file) => !file.loading)), terms: terms() }); if (done) { S.goes = done.goes; render(); } }
/** The session that was open last. One that keeps nothing goes away when another one opens. */
let last;
async function leaveLast(next) {
  if (next.page !== "talk") return;
  const was = last;
  last = { bot: next.bot, id: next.id };
  if (!was?.id || was.id === next.id || !info(was.id)?.terms?.brief) return;
  const done = await act("leave", { bot: was.bot, session: was.id });
  if (!done?.id) return;
  await loadHome();
  tell("That session kept nothing and is gone", async () => { if (await act("come-back", { bot: was.bot, session: was.id })) { await loadHome(); goSession(was.bot, was.id); } }, "Bring it back");
}

/** Messages that were being changed when their session was left. */
const redos = new Map();

/** The form that the next page opens again. */
let reopened;
const reopen = (edit, path) => { reopened = edit; go(path); };
/** What was being written on a page is too much work to lose with one click elsewhere. A rule and a job allow or start
 * something, and that takes their own button: they are not saved, but can come back. */
function finish({ bot, part }) {
  const edit = S.edit;
  if (!edit) return;
  S.edit = undefined;
  const text = edit.text?.trim();
  if (edit.kind === "soul" && edit.text !== edit.was) call("/api/do/change-soul", { bot, old: edit.was, text: edit.text }).then(() => tell("Instructions saved"), (problem) => tell(`Not saved. ${problem.message}`, () => reopen({ ...edit, seen: undefined }, `/${bot}/page${part ? `/${part}` : ""}`), "Bring it back"));
  if (edit.kind === "note" && text && text !== edit.old) act("save-note", { bot: edit.bot ?? bot, choice: edit.book, old: edit.old, text }).then((done) => done && tell("Note saved"));
  if (edit.kind === "rule" && text && !hasRule(text, edit.of)) tell(`The rule “${text}” was not added`, () => reopen(edit, "/settings/permissions"), "Bring it back");
  if (edit.kind === "job" && edit.job.text.trim() && JSON.stringify(jobOf(edit)) !== edit.was) tell("The job was not saved", () => reopen(edit, `/${bot}/page${part ? `/${part}` : ""}`), "Bring it back");
  if (edit.kind === "name" && text && text !== mate(bot).bot.name) saveBot(bot, { name: text });
  if (edit.kind === "job-line" && text !== mate(bot).bot.job) saveBot(bot, { job: text });
}
/** The job that a form describes. */
/** How often a day the open job may use the plan of its bot, or 0 if it asks each time. */
export const capOf = ({ job, cap }) => cap ?? (!job.id ? (job.days === "hourly" ? 25 : 5) : mayUse(job) ? job.a_day : 0);
export const mayUse = (job) => Boolean(job.a_day && job.plans?.includes(S.bot?.payer.id));
export function jobOf({ job, clock, minute, cap }) {
  const { id } = S.bot?.payer ?? {};
  if (id && cap === 0) job = { ...job, plans: (job.plans ?? []).filter((one) => one !== id) };
  else if (id && cap && mayUse(job)) job = { ...job, a_day: cap };
  const [hour, late] = clock.split(":").map(Number);
  return { ...job, text: job.text.trim(), at: job.days === "hourly" ? Math.min(Math.max(Number(minute) || 0, 0), 59) : (hour || 0) * 60 + (late || 0) };
}

/** A folder if work may go there, and "" for one outside of those that a server opens. */
const opens = (path) => (path && S.home?.server && !S.home.folders.some((one) => path === one || path.startsWith(`${one}/`)) ? "" : path);
const pickFolder = (at = S.route) => {
  const own = mate(at.bot).bot.folder, open = at.id && info(at.id)?.folder;
  const latest = bots().flatMap((row) => row.sessions).sort((a, b) => b.updated_ms - a.updated_ms)[0]?.folder;
  if (mate(at.bot).agent) return (open || mate(at.bot).agent.folder).replaceAll("\\", "/");
  return [open, own, read("folder", ""), latest, S.home?.workspace].map((one) => opens((one || "").replaceAll("\\", "/"))).find(Boolean) ?? "";
};
/** The person has seen how the last turn of a session ended, on every device. */
async function see(id) {
  const there = (one) => one.session === id && one.kind !== "approval" && one.kind !== "held";
  if (!S.home?.matters.some(there)) return;
  S.home.matters = S.home.matters.filter((one) => !there(one));
  await call("/api/do/seen", { session: id }).catch(() => {});
}

// ---------- Keeping up

export async function loadHome() {
  S.home = await call("/api/home");
  for (const row of bots()) for (const one of row.sessions) if (one.terms?.brief) passed.add(one.id); else passed.delete(one.id);
  S.running = S.home.running;
  look();
  if (!S.folder) S.folder = pickFolder();
  if (toBegin() && worker().maker && S.works?.bot !== S.route.bot) loadWorks();
  if (!bots().some((row) => row.bot.id === S.route.bot)) {
    if (begun && S.route.page !== "settings" && S.route.page !== "waiting" && S.route.page !== "home") go(phone() ? "/" : "/bloody", true); else S.route.bot = "bloody";
  }
  render();
}
let brought = "";
function bringJob() {
  const text = brought;
  brought = "";
  try { const { text: words, days, at, every } = JSON.parse(decodeURIComponent(text)); if (typeof words === "string") editJob({ text: words, days: String(days), at: Number(at) || 0, every: String(every ?? "") }, String(every ?? "")); } catch { complain("This job did not arrive whole."); }
}
export async function loadBot() { const { bot } = S.route; try { if (S.route.part === "events") loadEvents(); const page = await call(`/api/bots/${bot}`); if (S.route.bot === bot) { S.bot = { id: bot, ...page }; loadWorks(); if (S.edit?.kind === "soul" && S.edit.text === S.edit.was) S.edit.text = S.edit.was = page.soul; if (brought) bringJob(); render(); } } catch (problem) { complain(problem.message); } }
/** With `only` it asks for no models. It has to be so for every change that the page hears of, because their answer is one. */
export async function loadSettings(only = false) {
  try {
    S.settings = await call("/api/settings");
    // It takes a while with many of them, so only their own page asks.
    if (S.route.page === "settings" && S.route.tab === "deleted") S.gone = await call("/api/gone");
    if (!S.account) { const { model, provider, base_url } = S.home?.config ?? {}; showProvider(model && !S.settings.providers.find((one) => one.id === provider)?.runs ? { provider: provider === "openai" ? "responses" : provider, base_url: provider === "compatible" ? base_url : "" } : { provider: "opencode-go" }); }
    if (!only) for (const one of S.settings.providers) if (one.asks) wantModels({ provider: one.id, base_url: one.base_url });
    if (S.settings.plans.some((one) => one.state === "asking")) checkPlans();
    watchPlans();
    render();
  } catch (problem) { complain(problem.message); }
}
/** Asks the programs of the makers how they are signed in. The page hears of it by itself once they said so. */
export const checkPlans = (choice = "look") => call("/api/do/plan", { choice }).catch(() => {});
/** Where Bloody runs, for sentences that a person reads on another device. */
export const thatPlace = () => (S.home?.server ? "your server" : "that computer");
const planOf = (id) => S.settings?.plans.find((one) => one.id === id);
let watching;
/** Looks again as long as the other container of a server does something. */
function watchPlans() {
  clearTimeout(watching);
  if ((S.route.page === "settings" || !hasModel()) && S.settings.plans.some((one) => one.busy)) watching = setTimeout(() => checkPlans().then(() => loadSettings(true)), 1500);
}
/** Does what the button of a plan says. */
export async function tendPlan(plan, what = plan.act) {
  if (what === "key") { showProvider(plan.choice, true); return; }
  if (what === "pick") { showProvider(plan.choice, true); wantModels(plan.choice); return; }
  // What the other container of a server needs from the person stands in the row.
  if (what === "how") { S.how = S.how === plan.id ? "" : plan.id; render(); for (let i = 0; i < 200 && S.how === plan.id && (S.route.page === "settings" || !hasModel()) && !["ready", "other"].includes(planOf(plan.id)?.state); i++) { await new Promise((done) => setTimeout(done, 3000)); await checkPlans(); } return; }
  const done = await act("plan", { bot: S.route.bot, text: plan.id, choice: what });
  if (!done) return;
  if (what === "chat") { await loadHome(); goBot(done.id); if (done.first?.maker) await pickWorks(done.first.maker); return; }
  await loadSettings();
  if (what === "know") return;
  if (S.home.server && ["add", "sign-in"].includes(what)) {
    if (what !== "add" || !plan.version) return;
    while (planOf(plan.id)?.busy) await new Promise((done) => setTimeout(done, 500));
    const now = planOf(plan.id);
    if (now?.version && !now.trouble) tell(now.version === plan.version ? `${plan.runs} ${now.version} is the newest one` : `${plan.runs} is ${now.version} now`);
    return;
  }
  if (what === "sign-in") {
    tell(phone() ? `${plan.runs} opened on ${yours()}. Sign in there` : `Sign in where ${plan.runs} opened`);
    for (let i = 0; i < 40 && S.settings.plans.find((one) => one.id === plan.id)?.state !== "ready"; i++) { await new Promise((done) => setTimeout(done, 3000)); await checkPlans(); }
    return;
  }
  if (what === "drop") { tell(`Bots no longer use your ${plan.name} plan`, () => tendPlan(plan, plan.as_it_is ? "use-as-it-is" : "use")); await loadHome(); return; }
  if (plan.itself) tell(`${plan.runs} can work in your chats now`); else if (!hasModel()) showProvider(plan.choice, true); else tell(`Bots can use ${plan.name} now. Pick one of its models above`);
  wantModels(plan.choice, true);
}
export const catalogOf = (choice) => S.home?.catalogs.find((one) => sameChoice(one.choice, choice)) ?? { choice, models: [], usage: [], problem: "", loading: false };

/** Asks for the models of a provider, unless they are known. */
export async function wantModels(choice, again) {
  const known = catalogOf(choice);
  if (!again && (known.loading || known.models.length)) return;
  try { await call("/api/do/look", choice); } catch { return; }
  for (let i = 0; i < 60; i++) { await new Promise((done) => setTimeout(done, 300)); await loadHome().catch(() => {}); if (!catalogOf(choice).loading) return; }
}
/** Every provider with a key gets its list, so that a model is one click away. */
export async function wantAllModels() {
  if (!S.settings) { try { S.settings = await call("/api/settings"); } catch { return; } }
  for (const one of S.settings.providers) if (one.asks) wantModels({ provider: one.id, base_url: one.base_url });
}

/** Where the sessions that were left above their end were read. Something new in one of them counts instead. */
const spots = new Map(), lastTurn = (talk) => talk.turns.length && `${talk.from + talk.turns.length} ${talk.turns.at(-1).state}`;
function keepSpot({ page, id }) {
  const log = document.getElementById("log");
  if (page !== "talk" || !id || S.talk?.id !== id || !log) return;
  spots.delete(id);
  if (S.atEnd) return;
  const top = log.getBoundingClientRect().top, turn = [...log.querySelectorAll("article.turn")].findLast((one) => one.getBoundingClientRect().top <= top + 40);
  if (turn) spots.set(id, { id, from: S.talk.from, turn: turn.id, by: top - turn.getBoundingClientRect().top, unfolded: [...S.unfolded], last: lastTurn(S.talk) });
}
/** Goes back to it once the session is here. */
function takeSpot() {
  const spot = S.back;
  S.back = undefined;
  if (spot.id !== S.talk.id || spot.last !== lastTurn(S.talk)) return;
  spot.unfolded.forEach((one) => S.unfolded.add(one));
  S.follow = S.atEnd = false;
  const there = () => { const log = document.getElementById("log"), turn = document.getElementById(spot.turn); if (log && turn && S.route.id === spot.id) log.scrollTop += turn.getBoundingClientRect().top - log.getBoundingClientRect().top + spot.by; };
  requestAnimationFrame(() => { there(); requestAnimationFrame(there); });
}
/** Words for one question are never an answer to another one, whatever comes in front of it or goes away. */
function sortWords(asked) {
  const asks = S.talk?.asks ?? [], ask = asks[0], mine = S.insteadFor || asked;
  if (S.instead.trim() && mine && ask && ask.id !== mine && asks.some((one) => one.id === mine)) { S.kept = { ...S.kept, [mine]: S.instead }; S.instead = ""; }
  if (S.instead.trim() && !(mine ? asks.some((one) => one.id === mine) : ask)) {
    S.text = [S.text.trim(), S.instead.trim()].filter(Boolean).join("\n\n");
    S.instead = "";
    if (mine) tell("That question is no longer open. Your words are in the message field");
  }
  if (!S.instead.trim() && ask && S.kept?.[ask.id]) { S.instead = S.kept[ask.id]; S.kept = { ...S.kept, [ask.id]: "" }; }
  S.insteadFor = ask && S.instead.trim() ? ask.id : undefined;
}
let loading = false, missed = false;
export async function loadTalk(from) {
  const { bot, id } = S.route;
  if (!id) return;
  if (loading === id) { missed = true; return; }
  loading = id; missed = false;
  const { find } = S, words = find?.text.trim(), start = find?.fresh ? Math.max(0, Math.min(from ?? S.talk?.from ?? 1e9, find.turn - 3)) : from ?? S.talk?.from ?? 1e9;
  try {
    const next = words ? await call(`/api/bots/${bot}/sessions/${id}/find`, { text: words, number: start }) : await call(`/api/bots/${bot}/sessions/${id}${from === undefined ? "" : `/from/${from}`}`);
    if (S.route.id !== id) return;
    const old = S.talk?.id === id && from !== undefined ? S.talk : undefined;
    if (old && next.from > old.from) { next.turns = [...old.turns.slice(0, next.from - old.from), ...next.turns]; next.from = old.from; }
    const known = S.talk?.id === id, asked = known ? S.talk.asks[0]?.id : undefined, ask = next.asks[0], field = document.activeElement;
    S.talk = next;
    if (S.back) takeSpot();
    // Somebody answered on another device, or it was over by itself. What was being written stays.
    sortWords(asked);
    if (words && S.find === find && find.text.trim() === words) placesFound(find, next.places);
    if (S.sent && next.turns.some((turn) => turn.at_ms >= S.sent.at_ms - 5000 && turn.text === S.sent.text)) S.sent = undefined;
    if (ask && ask.id !== asked) {
      // What it asks must not lie under the page.
      if (!roomy()) S.showPage = false;
      navigator.vibrate?.(30);
      if (ask.question.diff.lines.length && roomy()) { S.openedChanges ||= !S.showChanges; S.farJob = ""; S.showChanges = true; S.file = ""; }
      // Who writes a message right now goes on with it. Everybody else can answer in words at once.
      S.typing ||= known && !phone() && field?.id === "write" && Boolean(S.text.trim());
      if (!phone() && !S.typing && !S.palette && !S.menu && (field === document.body || field?.id === "write")) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("instead")?.focus({ preventScroll: true })));
    }
    if (!ask && S.typing) S.typing = false;
    if (S.openedChanges && !next.busy) S.openedChanges = S.showChanges = false;
    if (S.showChanges) loadChanges();
    seePage(next.page);
    if (!next.changed.length && !ask && !ownJob() && !S.farJob) S.showChanges = false;
    offerBack();
    takeUntold();
    render();
  } catch (problem) {
    if (S.sent) return;
    if (problem.status === 404) gone(bot, id);
    else if (!S.away && !S.locked) { complain(problem.message); go(`/${bot}`, true); }
  } finally { loading = false; if (missed) { missed = false; loadTalk(S.talk?.from); } }
}
/** What was told to a bot from here while it worked. */
const telling = [];
/** Brings back what the bot did not hear before it ended. In a field with something else in it there is no room, and then the message stays where it waits. */
async function takeUntold() {
  const { id } = S.route;
  if (S.talk.busy || !telling.some((one) => one.id === id)) return;
  const here = telling.filter((one) => one.id === id);
  telling.splice(0, telling.length, ...telling.filter((one) => one.id !== id));
  const one = S.talk.queue.find((waits) => waits.now && here.some((said) => said.text === waits.text));
  if (!one || S.text.trim() || S.files.length || S.redo) return;
  const message = await act("unqueue", { session: id, number: one.id });
  if (!message) return;
  if (S.route.id !== id || S.text.trim()) { await act("put-back", waited(id, one.id, message)); loadTalk(); return; }
  Object.assign(S, { text: message.text, files: message.files });
  keepDraft();
  tell(`${openBot().name} did not hear this, so it is back in the message field`);
  loadTalk();
}
export async function tellWaiting(one) {
  const session = S.route.id;
  if (await act("tell-now", { session, number: one.id })) telling.push({ id: session, text: one.text });
  loadTalk();
}
/** Files that a bot deleted or moved after a yes can come back at once. */
function offerBack() {
  const { filed } = S, last = filed?.paths.at(-1);
  if (!filed || filed.id !== S.route.id || !S.talk.changed.some((file) => file.path === last && ["moved", "deleted"].includes(file.state))) return;
  S.filed = undefined;
  const { bot } = S.route;
  tell(filed.past, async () => {
    const left = [];
    for (const path of filed.paths) left.push(...(await act("undo", { bot, session: filed.id, path, turn: filed.turn }))?.left ?? [path]);
    if (S.route.id === filed.id) { await loadTalk(); loadChanges(); }
    if (left.length) complain(`${left.length === 1 ? "One of them was" : `${left.length} of them were`} changed since and stay${left.length === 1 ? "s" : ""} as ${left.length === 1 ? "it is" : "they are"}.`);
    else tell(filed.paths.length === 1 ? "It is back" : "They are back");
  });
}
/** Puts what was written in a session that is gone into the field for a new one. If that session kept nothing, neither does the new one. */
function rescue(bot, id, { text, files, folder, remarks = [] }) {
  // On any other page the state still holds the words of the page before, and nobody would keep what is put there.
  const here = ["talk", "home"].includes(S.route.page) && draftKey() === `${bot}/`, there = here ? { text: S.text, files: S.files, folder: S.folder, brief: S.terms.brief } : draftOf(`${bot}/`) ?? nothing;
  const passes = Boolean(there.brief || keepsNothing(id) || briefDrafts()[`${bot}/${id}`]);
  saveDraft(`${bot}/${id}`, nothing);
  const all = { text: [there.text, withRemarks(text, remarks)].filter((one) => one.trim()).join("\n\n"), files: [...there.files, ...files], folder: there.folder || folder };
  if (here) { Object.assign(S, all); if (passes) S.terms = { ...S.terms, brief: true }; }
  saveDraft(`${bot}/`, { ...all, passes });
}
/** The open session was deleted on another device. What was being written stays. */
function gone(bot, id, { text, files, folder } = S.redo && !S.redo.waited ? S.redo : S) {
  if (S.route.id !== id) return;
  S.redo = undefined;
  Object.assign(S, { text: "", files: [] });
  rescue(bot, id, { text, files, folder });
  go(`/${bot}`, true);
  loadHome().catch(() => {});
  tell("This session was deleted on another device", async () => { if (await act("restore-session", { bot, session: id })) { await loadHome(); goSession(bot, id); } });
}
export async function loadChanges() { const { bot, id } = S.route; if (S.farJob) { loadFarChanges(); return; } try { const next = await call(`/api/bots/${bot}/sessions/${id}/changes`); if (S.route.id === id) { S.changes = next; render(); } } catch { /* the next look tries again */ } }

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let since = 0;
const strange = new Set();
/** The version of the scripts that this page runs. */
let built = "";
const inForm = () => { const at = document.activeElement; return Boolean(at?.matches("input, textarea") && at.value && !at.closest(".composer")); };
async function pulse() {
  if (S.locked) return;
  const next = await call(`/api/pulse/${S.news}`);
  // After an update the old scripts would ask for what is not there any more. Words in a form wait until they are saved.
  if (built && next.built !== built && !inForm()) { if (S.route.page === "talk" || S.route.page === "home") keepDraft(); location.reload(); return; }
  built ||= next.built;
  // Another start of Bloody counts its news from the beginning, and knows no models yet.
  if (S.began && next.began !== S.began) { Object.assign(S, { news: 0, began: next.began, touches: next.touches }); await sync(); wantAllModels(); return; }
  const touched = (S.touches !== undefined && next.touches !== S.touches) || (S.awake !== undefined && !same(next.awake, S.awake));
  S.awake = next.awake;
  S.began = next.began; S.touches = next.touches;
  const first = !since;
  since = Date.now();
  // One that is in no list yet is asked for once.
  let stale = next.running.length !== S.running.length || next.running.some((turn) => !info(turn.session) && !strange.has(turn.session) && strange.add(turn.session));
  // A question that came or went changes the list of what waits.
  if (next.running.map((turn) => turn.session + turn.asks).join() !== S.running.map((turn) => turn.session + turn.asks).join()) stale = true;
  if (!same(next.running, S.running)) { S.running = next.running; render(); }
  for (const item of next.news) {
    S.news = Math.max(S.news, item.id);
    stale = true;
    // A phone answered for this computer.
    if (item.kind === "phone") { if (!first) tell(item.text); continue; }
    if (first || item.rings === "no") continue;
    const here = !document.hidden && S.route.page === "talk" && S.route.id === item.session;
    if (here) { if (item.kind !== "asks") await call("/api/do/seen", { session: item.session }).catch(() => {}); continue; }
    // The list on the page shows it already.
    if (S.route.page === "waiting" && !document.hidden) continue;
    ring(item);
  }
  if (touched) await sync(); else if (stale) { await loadHome(); if (S.route.page === "bot") await loadBot(); }
  const open = S.route.page === "talk" && S.route.id;
  if (open && (turnOf(open) || S.talk?.busy || S.sent)) await loadTalk(S.talk ? Math.max(S.talk.count - 1, S.talk.from) : undefined);
}
/** Looks again at everything that is on the page, because it may have changed on another device. */
async function sync() {
  await loadHome();
  if (S.route.page === "bot") await loadBot();
  // How a program is signed in can be known by now, or be another way.
  else if (S.menu?.kind === "model" || toBegin() && worker().maker) await loadWorks();
  if (S.route.page === "settings") { await loadSettings(true); if (S.route.tab === "skills" && S.route.part) await openSkill(S.route.part); }
  // The first screen has the plans too.
  else if (S.settings && !hasModel()) await loadSettings(true);
  if (S.route.id) await loadTalk(S.talk?.from);
}
function refresh() { loadHome().catch(() => {}); if (S.route.id) loadTalk(); }

async function keepUp() {
  for (;;) {
    try { await pulse(); } catch { /* the page says that it cannot reach Bloody */ }
    const near = S.route.page === "talk" && S.route.id && (turnOf(S.route.id) || S.talk?.busy || S.sent);
    await new Promise((done) => setTimeout(done, S.away ? 2000 : near ? 250 : document.hidden ? 3000 : 1000));
  }
}

function ring(item) {
  // It waits on another computer, and the words say on which one.
  const far = item.session.startsWith("pc:") || item.session.startsWith("event:");
  const { name } = mate(item.bot).bot, title = far ? item.text : item.kind === "asks" ? `${name} asks` : item.kind === "failed" ? `${name} got stuck` : `${name} is done`;
  const open = () => { focus(); if (far) goWaiting(); else goSession(item.bot, item.session); };
  if (document.hidden && item.rings === "later") return;
  if (document.hidden && S.home?.config.notify && globalThis.Notification?.permission === "granted") {
    try { const note = new Notification(title, { body: far ? "" : item.text, tag: item.session, icon: "/assets/icon-192.png" }); note.onclick = () => { open(); note.close(); }; return; } catch { /* some phones only allow this from a service worker */ }
  }
  toast({ title, text: far ? "" : item.text, open, bot: item.bot, session: item.session, mood: item.kind === "asks" ? "asks" : item.kind === "failed" ? "stuck" : "done", until: Date.now() + 9000 });
}

// ---------- A session

const plain = (files) => files.map(({ path, name, picture, state = "", about = "", charset = "" }) => ({ path, name, picture, state, about, charset }));

/** Where a program of its own works. The first folder that somebody chooses becomes its own. */
export async function setAgentFolder(path) { const { bot } = S.route; if (await act("agent-folder", { bot, text: path })) { await loadHome(); if (S.route.bot === bot) { S.folder = path; if (toBegin() && worker().maker) loadWorks(); render(); focusWrite(); } } }
export const askAgentFolder = () => askFolder(S.folder || S.home.workspace.replaceAll("\\", "/"), setAgentFolder, `Where ${agentOf()?.runs ?? openBot().name} works`);

/** Whether the message was taken. */
/** `now` tells it to the bot in the middle of its work. */
export async function send(text = S.text.trim(), files = S.files, again = false, folder = S.folder, now = false) {
  if (files.some((file) => file.loading)) { tell("A file is still on its way"); return false; }
  stopReading();
  keepRemark(false);
  if (text === S.text.trim() && wantsBlank(files.length > 0)) return false;
  // A question about a change takes the remarks.
  const own = text === S.text.trim(), written = text, remarks = own && !asksAboutLines() ? S.remarks : [];
  text = withRemarks(own && files.length ? aboutFiles(text) : text, remarks);
  if (!text && !files.length) return false;
  if (!hasModel()) return false;
  if (agentOf() && !folder) { askAgentFolder(); return false; }
  const where = S.route, key = draftKey();
  // On the first page of a phone the field belongs to the chat.
  const toChat = S.route.page === "home" && chat(), { bot, id } = toChat ? { bot: toChat.bot, id: toChat.session } : S.route, waits = busy(), redo = own ? S.redo : undefined, { talk } = S;
  again ||= Boolean(redo && !redo.waited);
  // It takes the place of this message and of everything after it.
  const from = again && talk ? (redo?.turn ?? talk.turns.at(-1)?.at_ms) : 0, back = again && !waits ? filesSince(from) : [];
  if (own) { S.text = redo?.text ?? ""; S.files = redo?.files ?? []; S.redo = undefined; if (redo) S.folder = redo.folder; if (remarks.length) S.remarks = []; keepDraft(); }
  // The last message and what came of it make room for the new one.
  if (again && talk && !waits) S.talk = { ...talk, turns: talk.turns.filter((turn) => turn.at_ms < from) };
  const rests = Boolean(redo?.waited && redo.message.held && !now);
  if (!waits && !rests) S.sent = { id, text: text || `Look at ${files.length === 1 ? "this file" : "these files"}.`, files, at_ms: Date.now() };
  S.follow = true;
  render();
  const quiet = id ? keepsNothing(id) : S.terms.brief;
  let done;
  try { done = await call("/api/do/send", { bot, session: id, text, files: plain(files), folder, number: redo?.waited ?? 0, held: rests, again, now, turn: from, terms: id ? undefined : S.terms }); }
  catch (problem) {
    S.sent = undefined;
    // Somebody else's field has other words by now, so these wait where they were written.
    // What they wrote since stands behind it, wherever they are.
    const both = (since) => ({ text: joinWords(written, since.text), files: [...files, ...since.files.filter((file) => !files.includes(file))], folder, remarks: (since.remarks ?? []).reduce(put, remarks) });
    if (S.route.page !== where.page || S.route.id !== where.id || S.route.bot !== where.bot) {
      if (own && problem.status === 410 && id) { rescue(bot, id, both(draftOf(key) ?? nothing)); complain("That session was deleted on another device. Your words are in the field for a new one."); }
      else { const since = draftOf(key) ?? nothing; if (own) saveDraft(key, { ...both(since), passes: Boolean(quiet || since.brief) }); complain(problem.message); }
      render();
      return false;
    }
    if (again && talk) S.talk = talk;
    // A session that is gone takes nothing with it that stood in its field.
    let kept = { text: joinWords(text, S.text), files: [...files, ...S.files.filter((file) => !files.includes(file))], folder };
    if (own) {
      const { text: words, files: some, remarks: said, redo: other } = S;
      // An older message that was being changed comes back to its field, and the draft from before goes back below it.
      if (redo && !other) Object.assign(S, { text: written, files, folder, redo: { ...redo, text: words, files: some }, remarks: said.reduce(put, remarks) });
      else if (other) { S.redo = { ...other, ...both({ text: other.text, files: other.files }), remarks: undefined }; S.remarks = said.reduce(put, remarks); }
      else Object.assign(S, both({ text: words, files: some, remarks: said }));
      keepDraft();
      // The lines of the remarks go with the session, so what was said about them comes along as words.
      const since = other ? both({ text: other.text, files: other.files }) : both({ text: words, files: some, remarks: said });
      kept = { text: withRemarks(since.text, since.remarks), files: since.files, folder };
    }
    if (problem.status === 410) gone(bot, id, kept); else complain(problem.message);
    render();
    return false;
  }
  if (quiet) passed.add(done.id);
  write("folder", S.folder);
  if (now && waits) telling.push({ id, text });
  if (S.sent) S.sent.id = done.id;
  if (back.length) tell(`Put ${some(back)} back first`);
  if (toChat ? S.route.page === "home" : !id && S.route.bot === bot && !S.route.id) go(`/${bot}/s/${done.id}`);
  // The chat went on in its next part.
  else if (id && done.id !== id && S.route.id === id) { await loadHome().catch(() => {}); goSession(bot, done.id); }
  else loadTalk();
  loadHome().catch(() => {});
  return true;
}
export const stopStay = async (id) => { await act("stop-stay", { session: S.route.id, choice: id }); loadTalk(); };
export const stopHelp = async (id) => { await act("stop-help", { session: S.route.id, choice: id }); loadTalk(); };
/** Opens what a bot did for this one as a session of its own, to go on there. */
export async function goOnWith(id, helper) {
  const { bot, id: session } = S.route, done = await act("go-on-with", { bot, session, choice: id, old: helper });
  if (!done) return;
  await loadHome();
  goSession(helper, done.id);
}

// ---------- Remarks about lines of a change

const sameLine = (a, b) => a.path === b.path && a.line === b.line && a.mark === b.mark && a.code === b.code;
const joinWords = (first, then) => (!then.trim() ? first : !first.trim() ? then : `${first}\n\n${then}`);
const put = (list, one) => { const rest = list.map((old) => (sameLine(old, one) ? one : old)).filter((old) => old.text.trim()); return rest.includes(one) || !one.text.trim() ? rest : [...rest, one]; };
export const remarkOn = (line) => S.remarks.find((one) => sameLine(one, line));
export const isOpenRemark = (line) => Boolean(S.remark && sameLine(S.remark, line));
/** True if the open question is about a change, so that it takes the remarks and not the field for messages. */
export const asksAboutLines = () => Boolean(S.talk?.asks[0]?.question.diff.lines.length);
export const saysInstead = () => Boolean(S.instead.trim() || (asksAboutLines() && (S.remarks.length || S.remark?.text.trim())));
export function startRemark(line) {
  keepRemark(false);
  S.remark = { ...(remarkOn(line) ?? { ...line, text: "" }) };
  S.file = line.path;
  if (!S.showChanges) { S.showChanges = true; S.openedChanges = false; loadChanges(); }
  render();
}
/** Keeps what is written in the open field. Then the keyboard goes to what sends it. */
export function keepRemark(moves = true) {
  if (S.remark) S.remarks = put(S.remarks, S.remark);
  S.remark = undefined;
  if (!moves) return;
  render();
  if (!phone()) (document.getElementById("instead") ?? document.getElementById("write"))?.focus();
}
export function dropRemark(line) { S.remarks = S.remarks.filter((one) => !sameLine(one, line)); render(); }
/** The same as `with_remarks` in core/remarks.blood. */
export function withRemarks(text, remarks) {
  const lines = remarks.map(({ label, line, mark, code, text: said }) => {
    const about = [...code.trim().replace(/\s+/g, " ")].slice(0, 160).join("");
    return `${label}:${line}${about ? ` “${about}”${mark === "-" ? ", which is gone" : ""}` : ""}: ${said.trim()}`;
  });
  return [text, lines.join("\n")].filter(Boolean).join("\n\n");
}

export const stop = async () => { await act("stop", { session: S.route.id }); loadTalk(); };
/** Whether the person wrote what goes out themselves, so the words of the bot stay here. */
export const ownReply = (q, text = S.instead) => q.kind === "reply" && text.trim() !== "";
/** Says no. Where the words in the field would go out as an answer, they stay here too. */
export function refuse({ id, question }) { if (question.kind === "reply" || question.kind === "ask") S.instead = ""; decide(id, "no"); }
export async function decide(id, choice) {
  keepRemark(false);
  const takes = choice === "no" && asksAboutLines(), text = choice === "no" ? withRemarks(S.instead.trim(), takes ? S.remarks : []) : "";
  // What was typed for another answer is not lost.
  if (choice !== "no" && S.instead.trim()) S.text = [S.text.trim(), S.instead.trim()].filter(Boolean).join("\n\n");
  S.menu = undefined;
  const asked = S.talk?.asks.find((ask) => ask.id === id), { question: q } = asked ?? {}, was = { session: S.route.id, instead: S.instead, remarks: takes ? S.remarks : [] };
  if (q?.items.length && (choice === "once" || choice === "changes")) S.filed = { id: S.route.id, past: q.past, paths: q.items.map((one) => one.path), turn: S.talk.turns.at(-1)?.at_ms };
  if (S.talk) S.talk = { ...S.talk, asks: S.talk.asks.filter((ask) => ask.id !== id) };
  if (takes) S.remarks = [];
  S.instead = "";
  S.insteadFor = undefined;
  // What was begun for the next question stands there again.
  sortWords();
  S.follow = true;
  const typing = S.typing || !phone();
  const more = S.talk?.asks.length;
  if (!more) S.typing = false;
  if (S.showChanges && !roomy()) S.showChanges = false;
  if (typing) focusWrite(); else render();
  if (more && !phone()) requestAnimationFrame(() => requestAnimationFrame(() => S.typing || document.getElementById("instead")?.focus()));
  const late = q && isLate(id), step = q?.step, turn = S.talk?.turns.at(-1)?.at_ms, bot = S.route.bot;
  const answered = await act("decide", { bot, session: S.route.id, number: id, choice, text });
  if (answered && late && choice === "no" && !text) tell(q.kind === "ask" ? "The question is gone" : "It will not be done", () => ruleStep(bot, was.session, turn, step, ""));
  if (answered && choice === "place") tell(`${folderName(q.place)} is one of ${mate(q.asker).bot.name}’s places now`, () => setPlace(q.place, "drop", q.asker));
  if (answered === undefined && asked && S.route.id === was.session && S.talk && !S.talk.asks.some((ask) => ask.id === id)) {
    // The answer did not arrive, so the question is still open, and what was said with it is still here.
    S.talk = { ...S.talk, asks: [asked, ...S.talk.asks] };
    S.filed = undefined;
    if (choice === "no") { if (S.instead.trim() && S.insteadFor) S.kept = { ...S.kept, [S.insteadFor]: S.instead }; S.instead = was.instead; S.insteadFor = id; S.remarks = [...was.remarks, ...S.remarks]; }
    render();
  }
  loadTalk();
}
export async function unqueue(id, edit) {
  if (edit && S.redo) await cancelRedo();
  const session = S.route.id, message = await act("unqueue", { session, number: id });
  if (message && edit && S.route.id !== session) { await act("put-back", waited(session, id, message)); loadHome().catch(() => {}); return; }
  if (message && edit) change(message.text, message.files, { waited: id, message });
  loadTalk();
  loadHome().catch(() => {});
}
/** Puts a message into the field again. What stood there comes back afterwards. */
function change(text, files, more) { S.redo = { text: S.text, files: S.files, folder: S.folder, first: text, count: files.length, ...more }; S.text = text; S.files = files; S.folder = more.message?.folder || S.folder; if (S.talk?.asks.length) S.typing = true; focusWrite(); }
export async function cancelRedo() {
  const { redo } = S;
  if (!redo) return;
  const { text, files } = S, { id } = S.route, changed = text.trim() && (text !== redo.first || files.length !== redo.count);
  S.text = redo.text; S.files = redo.files; S.folder = redo.folder; S.redo = undefined;
  if (S.typing && !S.text.trim()) S.typing = false;
  if (!phone() && !S.talk?.asks.length) focusWrite(); else render();
  if (redo.waited) { await act("put-back", waited(S.route.id, redo.waited, redo.message)); loadTalk(); }
  if (changed) tell("Your changes are left out", () => { if (S.route.id === id) bringBack({ text, files }); }, "Bring it back");
}
/** Puts something into the field. What had to make room for it comes back with one click. */
function bringBack(next) {
  const key = draftKey();
  const was = { text: S.text, files: S.files, folder: S.folder };
  Object.assign(S, next);
  if (S.talk?.asks.length) S.typing = true;
  focusWrite();
  if (was.text.trim() && was.text !== S.text) tell("Your draft made room", () => (draftKey() === key ? bringBack(was) : saveDraft(key, was)), "Bring it back");
}
export const suggest = (text) => bringBack({ text });
/** The order that lets a message wait again where it was. */
const waited = (session, number, { text, files, folder, held, now }) => ({ session, number, text, files: plain(files), folder, held, now });
/** Sends a message that waits for the person, or lets it go after the turn that runs. */
export async function sendWaiting(id) {
  const { bot, id: session } = S.route;
  if (busy()) { await act("let-go", { session, number: id }); loadTalk(); loadHome().catch(() => {}); return; }
  const message = await act("unqueue", { session, number: id });
  // Another session may be open by now, and the message is not for that one.
  if (message && (S.route.id !== session || S.route.bot !== bot)) { await act("put-back", waited(session, id, message)); loadHome().catch(() => {}); return; }
  if (message && !(await send(message.text, message.files, false, message.folder || S.folder))) { await act("put-back", waited(session, id, message)); loadTalk(); }
}
export const focusWrite = () => { render(); requestAnimationFrame(() => { const node = document.getElementById("write"); node?.focus(); node?.setSelectionRange(node.value.length, node.value.length); }); };
export const again = () => { const last = S.talk?.turns.at(-1); if (last && !busy()) send(last.text, last.files, true); };
export async function edit(turn) {
  if (S.redo) await cancelRedo();
  const last = S.talk?.turns.at(-1)?.id === turn.id, back = filesSince(turn.at_ms);
  change(turn.text, turn.files, { turn: turn.at_ms, says: `Replaces ${last ? "your last message and its answer" : "this message and everything after it"}${back.length ? `, and puts ${some(back)} back` : ""}` });
}

// ---------- Going back

const nameOf = (path) => path.replaceAll("\\", "/").split("/").pop();
const some = (files) => (files.length === 1 ? nameOf(files[0]) : `${files.length} files`);
/** The files that this turn and those after it changed. */
export const filesSince = (at) => (S.talk?.changed ?? []).filter((file) => !file.locked && file.turns.some((turn) => turn >= at)).map((file) => file.path);
export const keptName = () => `${S.talk.title.replace(/ · before rewind$/, "")} · before rewind`;
/** Goes back to before a message. It asks only if files change with it. */
export async function rewind(turn, sure = false) {
  if (!sure && filesSince(turn.at_ms).length) { S.rewind = turn; render(); return; }
  S.rewind = undefined;
  if (S.redo) await cancelRedo();
  const { bot, id } = S.route, done = await act("rewind", { bot, session: id, turn: turn.at_ms });
  if (!done) return;
  await loadTalk();
  loadHome().catch(() => {});
  if (S.route.id !== id) return;
  const free = !S.text.trim() && !S.files.length;
  if (free) { S.text = done.text; S.files = done.files; S.folder = done.folder || S.folder; }
  S.follow = true;
  focusWrite();
  tell(`Went back${done.restored.length ? `, ${some(done.restored)} ${done.restored.length === 1 ? "is" : "are"} as before` : ""}${done.left.length ? `. ${some(done.left)} ${done.left.length === 1 ? "stays as it is" : "stay as they are"}` : ""}`, async () => {
    if (!(await act("return", { bot, session: id, old: done.id }))) return;
    if (S.route.id === id && free && S.text === done.text) { S.text = ""; S.files = []; }
    await loadHome();
    if (S.route.id === id) loadTalk();
  });
}
/** Goes on from before a message in a second session. The first one stays as it is. */
export async function fork(turn) {
  const { bot, id } = S.route, done = await act("fork", { bot, session: id, turn: turn.at_ms });
  if (!done) return;
  await loadHome();
  if (done.id) goSession(bot, done.id); else goBot(bot);
  tell("Forked. Both sessions work on the same files");
  bringBack({ text: turn.text, files: turn.files });
}
/** Shows every step of a turn, and what it changed. */
export function review(turn) {
  S.unfolded.add(`${turn.id}-work`);
  if (S.talk.changed.some((file) => file.turns.includes(turn.at_ms))) { S.farJob = ""; S.showChanges = true; S.openedChanges = false; S.file = ""; loadChanges(); }
  S.follow = false;
  render();
}
// ---------- Looking for words in the open session

/** What to look for in the session that opens next. */
let soon;
/** Opens a session at the message that the search found. */
export function goFound(hit, text) {
  const find = { id: hit.session, text, turn: hit.turn, places: [], at: 0, fresh: true };
  if (S.route.page === "talk" && S.route.id === hit.session) { S.find = find; loadTalk(S.talk?.from); } else { soon = find; goSession(hit.bot, hit.session); }
}
export function findHere() { S.find ??= { id: S.route.id, text: "", turn: 0, places: [], at: 0 }; render(); requestAnimationFrame(() => { const field = document.getElementById("find"); field?.focus(); field?.select(); }); }
let typedAt = 0;
export function findText(text) {
  Object.assign(S.find, { text, turn: 0, fresh: true, places: text.trim() ? S.find.places : [], at: 0 });
  render();
  clearTimeout(typedAt);
  typedAt = setTimeout(() => loadTalk(S.talk?.from), 120);
}
export function findNext(by) {
  const { find } = S, n = find.places.length;
  if (!n) return;
  find.at = (find.at + by + n) % n;
  showPlace();
}
export function stopFind() { S.find = undefined; S.follow = false; render(); loadTalk(S.talk?.from); if (!phone()) document.getElementById("write")?.focus(); }
function placesFound(find, places) {
  find.places = places;
  if (!find.fresh) { find.at = Math.min(find.at, Math.max(places.length - 1, 0)); return; }
  find.fresh = false;
  const first = places.findIndex((place) => turnOfPlace(place) >= find.turn);
  find.at = first < 0 ? Math.max(places.length - 1, 0) : first;
  if (places.length || find.turn) showPlace();
  // From the search, so that Enter goes on. A phone would cover the place with its keyboard.
  if (find.turn && !phone()) requestAnimationFrame(() => document.getElementById("find")?.focus({ preventScroll: true }));
}
const turnOfPlace = (place) => Number(/^turn-(\d+)/.exec(place)?.[1] ?? 0);
/** Brings the place that is pointed at into view, and opens what is folded around it. */
async function showPlace() {
  const { find } = S, place = find.places[find.at], parts = (place ?? `turn-${find.turn}`).split("/"), turn = turnOfPlace(parts[0]);
  S.follow = false; S.atEnd = false;
  if (turn < S.talk.from) { await loadTalk(Math.max(0, turn - 3)); if (S.find !== find) return; }
  if (parts[1] === "mine") S.unfolded.add(parts[0]);
  if (parts[1] === "work") [`${parts[0]}-work`, ...parts.slice(2, -2)].forEach((id) => S.unfolded.add(id));
  render();
  const go = () => (document.querySelector("#log .now") ?? document.getElementById(parts[0]))?.scrollIntoView({ block: "center" });
  // Once more when the pictures and the folded parts have their size.
  requestAnimationFrame(() => { go(); requestAnimationFrame(go); });
}

export const earlier = async () => { const log = document.getElementById("log"), below = log.scrollHeight - log.scrollTop; await loadTalk(Math.max(0, S.talk.from - 30)); requestAnimationFrame(() => requestAnimationFrame(() => (log.scrollTop = log.scrollHeight - below))); };
export function unfold(id) { if (!S.unfolded.delete(id)) S.unfolded.add(id); S.follow = false; S.atEnd = false; render(); }
/** Opens something at the end of a session, which stays in sight. */
export function unfoldEnd(id) { const opens = !S.unfolded.delete(id); if (opens) S.unfolded.add(id); S.follow = opens; S.atEnd = opens; render(); }

// ---------- The list of what waits

/** The question at the top of the list, and since when it is there. */
const top = { id: 0, since: 0 };
const leave = (one) => { S.home.matters = S.home.matters.filter((item) => item !== one); render(); };
/** Does something about one line, which is gone at once and comes back if it did not work. */
async function work(one, what, order, said) {
  leave(one);
  const outcome = await act(what, { bot: one.owner, session: one.session, ...order });
  if (outcome && said) tell(said);
  loadHome().catch(() => {});
  return outcome;
}
/** What time it is where Bloody runs, if that is another time than here. Jobs and quiet hours go by it. */
export function farTime() {
  const zone = S.home?.zone_ms;
  if (zone === undefined || zone === -new Date().getTimezoneOffset() * 60000) return "";
  return `These are times of your ${S.home.server ? "server" : "computer"}, where it is ${new Date(Date.now() + zone).toISOString().slice(11, 16)} now`;
}
const folderOf = (one) => info(one.session)?.folder || S.home.workspace;
/** What to say after an answer about the work itself, and not about one step of it. */
const saidTo = (name, choice) => (choice === "no" ? `${name} stops here` : `${name} goes on`);
export const answerMatter = (one, choice) => one.far ? answerFar(one, choice) : work(one, "decide", { number: one.ask.id, choice }, ["limit", "plan"].includes(one.ask.question.kind) ? saidTo(mate(one.bot).bot.name, choice) : choice === "no" ? `Declined, ${mate(one.bot).bot.name} goes on without it` : choice === "like" ? `“${one.like}” is always allowed here now` : choice === "site" ? `${one.ask.question.ways[0].label} from now on` : `Allowed, ${mate(one.bot).bot.name} goes on`);
/** Answers what a bot wants to know, or leaves it without an answer. */
export async function answerPoints(one, text) {
  const key = one.far?.mark ?? `${one.ask.id}`, { name } = mate(one.bot).bot;
  if (one.far) return answerFar(one, "no", text);
  if (await work(one, "decide", { number: one.ask.id, choice: "no", text }, text ? `Sent to ${name}` : `${name} decides it`)) delete S.replies[key];
}
export async function replyTo(one, words) {
  const text = words ?? (S.replies[one.session] ?? "").trim();
  if (!text) return;
  if (await work(one, "send", { text, folder: folderOf(one) }, `Sent to ${mate(one.bot).bot.name}`)) delete S.replies[one.session];
}
/** What the person says about a step that Bloody closed in the middle of. "" takes it back. */
export async function ruleStep(bot, session, turn, step, choice) {
  if (!(await act("rule-step", { bot, session, turn, old: step, choice }))) return;
  if (choice) tell("It will not run again", () => ruleStep(bot, session, turn, step, ""));
  if (S.route.id === session) loadTalk();
  loadHome().catch(() => {});
}
/** The same as `is_late` in core/trace.blood. */
const isLate = (id) => id >= 1e15;
export const retry = (one, other) => work(one, "retry", other ? { ...other.choice, model: other.model } : {}, other ? `${one.happened ? "Goes on" : "Trying again"} with ${modelName(other.choice, other.model)}` : one.happened ? `${mate(one.bot).bot.name} goes on` : "Trying again");
/** Lets a session go on by itself once its plan has something again, or takes that back. */
export async function goOnLater(bot, session, halt, on = true) {
  if (!(await act("later", { bot, session, choice: on ? "" : "off" }))) return;
  tell(on ? `Goes on by itself ${halt.when}` : "It waits for you now", () => goOnLater(bot, session, halt, !on));
  if (S.route.id === session) loadTalk();
  loadHome().catch(() => {});
}
/** Signs in to the program of a plan, from anywhere. */
export async function signIn(id) {
  if (!S.settings) await loadSettings();
  const plan = S.settings?.plans.find((one) => one.id === id);
  if (plan?.act === "how") { goSettings("models"); if (S.how !== id) tendPlan(plan, "how"); } else if (plan) { if (S.home.server) goSettings("models"); tendPlan(plan, "sign-in"); }
}
export const seeMatter = (one) => work(one, "seen", {});
export async function seeAll() { S.home.matters = S.home.matters.filter((one) => one.kind !== "done"); render(); await act("seen"); loadHome().catch(() => {}); }
/** A job that nobody ran while Bloody was off. */
export const runMissed = (one) => work(one, "missed-job", { job: { id: one.job }, choice: "run" }, `${mate(one.bot).bot.name} works on it now`);
export async function skipMissed(one) {
  const outcome = await work(one, "missed-job", { job: { id: one.job }, choice: "skip" });
  if (outcome?.text) tell("Skipped", async () => { await act("missed-job", { bot: one.owner, job: { id: one.job }, choice: "back", text: outcome.text }); loadHome().catch(() => {}); });
}
export async function dropHeld(one) {
  const message = await work(one, "unqueue", { number: one.number });
  if (message) tell("Left out", async () => { await act("put-back", waited(one.session, one.number, message)); loadHome().catch(() => {}); });
}
export async function sendHeld(one) {
  const message = await work(one, "unqueue", { number: one.number });
  if (!message) return;
  if (await act("send", { bot: one.owner, session: one.session, text: message.text, files: plain(message.files), folder: message.folder || folderOf(one) })) tell(`Sent to ${mate(one.bot).bot.name}`);
  else await act("put-back", waited(one.session, one.number, message));
  loadHome().catch(() => {});
}

/** What a command changed comes back as a plan first. With `seen` the person said yes to it. */
export async function undo(path = "", turn = 0, seen = false) {
  const risky = S.talk.changed.some((file) => file.command && !file.locked && (!path || file.path === path) && (!turn || file.turns.includes(turn)));
  if (!path && !turn && !risky && S.sure !== "undo") { S.sure = "undo"; render(); return; }
  const all = S.talk.changed.filter((file) => !turn || file.turns.includes(turn)), locked = all.filter((file) => file.locked), about = all.filter((file) => !file.locked), count = about.length;
  if (!count) return;
  if (count === 1 && !locked.length) ({ path } = about[0]);
  S.sure = "";
  S.undoing = undefined;
  const { bot, id } = S.route, done = await act("undo", { bot, session: id, path, turn, again: seen });
  if (!done || S.route.id !== id) return;
  if (done.undo.commands.length) { S.undoing = { plan: done.undo, path, turn }; render(); return; }
  done.left = done.left.filter((one) => !locked.some((file) => file.path === one));
  const stay = path || !locked.length ? "" : `. ${locked.length === 1 ? "One file stays as it is" : `${locked.length} files stay as they are`}`;
  await loadTalk();
  loadChanges();
  if (done.left.length) complain(path ? "That file was changed since, so it stays as it is." : `${done.left.length === 1 ? "One file was" : `${done.left.length} files were`} changed since and stay as they are.`);
  else tell(path ? `Put back ${path.replaceAll("\\", "/").split("/").pop()}` : about.some((file) => ["moved", "deleted"].includes(file.state)) ? `Everything is back${stay}` : `Put back ${count === 1 ? about[0].path.replaceAll("\\", "/").split("/").pop() : `${count} files`}${stay}`, () => redo(bot, id), "Redo");
}

/** Takes the last undo back. */
async function redo(bot, session) {
  const done = await act("redo", { bot, session });
  if (!done) return;
  if (S.route.id === session) { await loadTalk(); loadChanges(); }
  if (done.left.length) complain(`${done.left.length === 1 ? "One file was" : `${done.left.length} files were`} changed since and stay as they are.`); else tell("The changes are there again");
}

/** Files on their way, and the message that each one was chosen for: the draft with this key, or an older message that is being
 * changed. `quiet` says that nothing of it may be written down for good. No draft has them in it before they are there. */
const coming = new Set();

export async function attach(list) {
  const { bot, id } = S.route, chosen = [];
  for (const file of list) {
    if (file.size > 26214400) { complain(`${file.name} is larger than 25 MB.`); continue; }
    const name = file.name && file.name !== "image.png" ? file.name : `Picture ${new Date().toISOString().slice(0, 19).replace("T", " ").replaceAll(":", "")}.png`;
    chosen.push({ file, name, key: draftKey(), older: Boolean(S.redo), quiet: Boolean(id ? keepsNothing(id) : S.terms.brief), chip: { name, picture: file.type.startsWith("image/") ? file.type : "", loading: true } });
  }
  for (const one of chosen) coming.add(one);
  S.files = [...S.files, ...chosen.map((one) => one.chip)];
  render();
  for (const one of chosen) {
    const { chip } = one;
    try {
      // The chip itself becomes the file, wherever it stands by now.
      Object.assign(chip, await call(`/api/bots/${bot}/files/${encodeURIComponent(one.name)}`, one.file, true));
      delete chip.loading;
      arrived(one);
    } catch (problem) {
      for (const at of [S, S.redo, ...[...redos.values()].flatMap((kept) => [kept, kept.redo])]) if (at?.files) at.files = at.files.filter((file) => file !== chip);
      complain(problem.message);
    }
    coming.delete(one);
    render();
  }
  if (!writes() || !chosen.some((one) => one.key === draftKey())) return;
  if (S.files.filter((file) => file.picture).length > 8) complain("A bot sees 8 pictures at once, so it will not see the last ones.");
  if (!phone()) requestAnimationFrame(() => document.getElementById("write")?.focus());
}
/** Puts a file that is there now into its message, if it does not stand there already. */
function arrived({ chip, key, older, quiet }) {
  // The words of a change that somebody left out or sent are gone, and its files with them.
  if (older) return;
  if (!writes() || draftKey() !== key) {
    // A change that waits for them to come back has the draft from before below it.
    const waits = redos.get(key.slice(key.indexOf("/") + 1));
    if (waits && !waits.files.includes(chip) && !waits.redo.files.includes(chip)) waits.redo.files = [...waits.redo.files, chip];
    const draft = draftOf(key) ?? nothing; saveDraft(key, { ...draft, files: [...draft.files, chip], passes: Boolean(quiet || draft.brief) });
    return;
  }
  if (S.files.includes(chip) || S.redo?.files.includes(chip)) return;
  if (S.redo) S.redo.files = [...S.redo.files, chip]; else S.files = [...S.files, chip];
  if (quiet && !S.route.id) S.terms = { ...S.terms, brief: true };
}

/** Puts a smaller copy of a picture in its place. */
export async function shrink(file) {
  S.files = S.files.map((one) => (one === file ? { ...file, about: "", loading: true } : one));
  const busy = S.files.find((one) => one.loading && one.path === file.path);
  render();
  let next = file;
  try { [next] = (await call("/api/do/smaller-file", { bot: S.route.bot, files: plain([file]) })).files; } catch (problem) { complain(problem.message); }
  S.files = S.files.map((one) => (one === busy ? next : one));
  keepDraft(); render();
}

/** Reads an old text file with other letters. */
export async function readAs(file, charset) {
  try { const [next] = (await call("/api/do/read-as", { bot: S.route.bot, files: plain([{ ...file, charset }]) })).files; S.files = S.files.map((one) => (one.path === file.path ? next : one)); keepDraft(); render(); } catch (problem) { complain(problem.message); }
}
export const readings = async (file) => (await call("/api/do/readings", { bot: S.route.bot, files: plain([file]) })).readings;

/** Opens the place in a document that an answer points to. */
export async function openSource(to, note) {
  const bot = note?.bot ?? S.route.bot;
  try { S.source = (await call("/api/do/source", { bot, text: to, path: note?.path ?? "" })).source; if (S.source) S.source.bot = bot; if (!S.source) complain("This document is no longer kept"); render(); } catch (problem) { complain(problem.message); }
}
/** Opens a file that a line below an answer names. */
export async function openProof(path) {
  try { S.source = (await call("/api/do/proof", { bot: S.route.bot, session: S.route.id, path })).source; if (!S.source) complain("This file cannot be shown here"); render(); } catch (problem) { complain(problem.message); }
}
/** Bloody looks once more at what stands below an answer. */
export async function checkAgain(turn) {
  if (S.proving) return;
  S.proving = turn; render();
  try { await call("/api/do/check", { bot: S.route.bot, session: S.route.id, turn }); await loadTalk(S.talk?.from); } catch (problem) { complain(problem.message); }
  S.proving = undefined; render();
}
export async function turnPage(by) {
  const at = S.source, page = at ? at.page + by : 0;
  if (page < 1 || page > at.count) return;
  try { const next = (await call("/api/do/source", { bot: at.bot ?? S.route.bot, text: `${at.id}#${page}` })).source; if (S.source === at && next) { next.bot = at.bot; S.source = next; render(); } } catch (problem) { complain(problem.message); }
}
/** Whether the page has its place right now. */
export const pageShows = () => S.showPage === "asked" || (S.showPage === "aside" && roomy());
/** Shows the page of the bot beside the session as soon as there is one, unless the person closed it. */
function seePage(page) {
  if (!page.whose) { S.showPage = false; S.sight = undefined; S.shutPage = ""; return; }
  if (roomy() && S.shutPage !== S.route.id) S.showPage ||= "aside";
  if (!page.shot) { if (page.whose === "you") S.sight = undefined; return; }
  if (S.sight?.shot === page.shot) return;
  const id = S.route.id, next = { shot: page.shot, url: S.sight?.url };
  S.sight = next;
  fetch(`/api/bots/${S.route.bot}/sessions/${id}/page`, { headers: { authorization: `Bearer ${S.token}` } }).then((answer) => (answer.ok ? answer.blob() : undefined)).then(async (blob) => {
    if (!blob || S.sight !== next) return;
    // The one before stays until the new one can be drawn.
    const old = next.url, image = Object.assign(new Image(), { src: URL.createObjectURL(blob) });
    await image.decode();
    if (S.sight !== next) { URL.revokeObjectURL(image.src); return; }
    next.url = image.src; render();
    if (old) URL.revokeObjectURL(old);
  }).catch(() => {});
}
export function shutPage() { S.showPage = false; S.shutPage = S.route.id; render(); }
export function openPage() { S.showPage = "asked"; S.shutPage = ""; S.showChanges = S.openedChanges = false; render(); }
export async function takePage() { if (await act("take-page", { bot: S.route.bot, session: S.route.id })) setTimeout(() => loadTalk(S.talk?.from), 400); }
/** A picture of the open session: "tile", "large", or "whole" for the file as it is. */
export async function peek(path, choice) {
  const answer = await fetch(`/api/bots/${S.route.bot}/look`, { method: "POST", headers: { authorization: `Bearer ${S.token}` }, body: JSON.stringify({ session: S.route.id ?? "", path, choice }) });
  if (!answer.ok) throw new Refusal("This picture is not there any more.", answer.status);
  return answer.blob();
}
export const saveAs = (name, text, type) => saveBlob(name, new Blob([text], { type }));
export function saveBlob(name, blob) {
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name.replace(/[<>:"/\\|?*]+/g, " ").trim() });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
export async function toBook(table) {
  try {
    const done = await call("/api/do/book", { bot: S.route.bot, table, text: S.talk?.title || "Table" });
    saveBlob(done.id, new Blob([Uint8Array.from(atob(done.text), (one) => one.charCodeAt(0))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  } catch (problem) { complain(problem.message); }
}
export async function toCalendar(plan) {
  try { const done = await call("/api/do/calendar", { bot: S.route.bot, plan }); saveAs(done.id, done.text, "text/calendar"); if (!phone()) tell("Open the file to add it"); } catch (problem) { complain(problem.message); }
}
export async function remind(plan) {
  if (await act("remind", { bot: S.route.bot, session: S.route.id, plan })) loadTalk(S.talk?.from);
}
export async function dropPlan(plan) {
  const { bot } = S.route;
  if (!(await act("drop-plan", { bot, plan }))) return;
  loadTalk(S.talk?.from);
  if (!plan.job) tell("Left out", async () => { await act("put-plan", { bot, plan }); loadTalk(S.talk?.from); });
}

/** What a person can do with the goal of a session. */
export const goalOf = (id) => bots().flatMap((row) => row.goals ?? []).find((one) => one.goal.session === id);
export function writeGoal(bot, id) {
  const one = goalOf(id)?.goal;
  if (S.route.id !== id) goSession(bot, id);
  S.edit = { kind: "goal", id, bot, title: one?.title || info(id)?.title || "", finish: one?.finish ?? "" };
  S.follow = true;
  render();
}
export async function beginGoal(bot, id, title, finish) {
  try { await call("/api/do/begin-goal", { bot, session: id, goal: { title, finish } }); } catch (problem) { if (S.edit?.kind === "goal") { S.edit.problem = problem.message; render(); } else complain(problem.message); return; }
  const was = goalOf(id)?.goal; S.edit = undefined; S.follow = true;
  await loadHome();
  tell(was && was.state !== "offered" ? "Goal changed" : "This is a goal now", was && was.state !== "offered" ? undefined : async () => { await act(was ? "put-goal" : "drop-goal", { bot, session: id, goal: was }); loadHome(); });
}
export async function turnGoal(bot, id, to) {
  const was = goalOf(id)?.goal;
  if (!(await act("turn-goal", { bot, session: id, text: to }))) return;
  await loadHome();
  tell({ done: `Finished: ${was.title}`, aside: "Put aside", open: "The goal is open again" }[to], async () => { await act("put-goal", { bot, session: id, goal: was }); loadHome(); });
}
export async function dropGoal(bot, id) {
  const was = goalOf(id)?.goal;
  if (!(await act("drop-goal", { bot, session: id }))) return;
  await loadHome();
  tell(was.state === "offered" ? "Left out" : "No goal any more", async () => { await act("put-goal", { bot, session: id, goal: was }); loadHome(); });
}

export async function deleteSession(bot, id) {
  S.menu = undefined;
  if (!(await act("delete-session", { bot, session: id }))) return;
  if (S.route.id === id) go(`/${bot}`, true);
  await loadHome();
  tell("Session deleted", async () => { await act("restore-session", { bot, session: id }); await loadHome(); goSession(bot, id); });
}
export async function rename(bot, id, text) { S.edit = undefined; render(); if (text.trim() && (await act("rename-session", { bot, session: id, text }))) { await loadHome(); if (S.route.id === id) loadTalk(); } }

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    // A page without encryption, such as one in the home network, has no clipboard of its own.
    const field = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(field); field.select(); document.execCommand("copy"); field.remove();
  }
  tell("Copied");
}

// ---------- Bots and settings

/** Changes some settings of a bot. */
export async function saveBot(id, change) {
  const { bot } = mate(id);
  Object.assign(bot, change);
  S.menu = undefined;
  render();
  await act("change-bot", { bot: id, made: bot, names: Object.keys(change) });
  await loadHome();
}
/** Gives a bot a folder where it may look ("look") or work ("change"), takes it away ("drop"), or says whether errands from outside may read there ("far", "near"). */
export async function setPlace(path, choice, bot = S.route.bot) {
  S.menu = undefined;
  render();
  const done = await act("place", { bot, path, choice });
  await loadHome();
  if (S.route.page === "bot" && S.route.bot === bot) await loadBot();
  return done;
}
export async function dropPlace(place, bot = S.route.bot) {
  if (await setPlace(place.folder, "drop", bot)) tell(`${mate(bot).bot.name} asks again before it looks into ${folderName(place.folder)}`, () => setPlace(place.folder, place.change ? "change" : "look", bot));
}
export async function makeBot() {
  const d = S.draft;
  if (!d.name.trim() || d.busy) return;
  d.busy = true; d.problem = ""; render();
  try {
    // The line below its name comes with an example, as long as that is still what it does.
    const from = S.settings?.templates.find((one) => one.job === d.job), job = from && d.soul.includes(from.soul.split(/(?<=[.!?])\s/)[0]) ? d.job : "";
    const made = await call("/api/do/make-bot", { text: d.soul, made: { name: d.name, shape: d.shape, job, provider: d.provider, base_url: d.base_url, model: d.model, approvals: d.approvals } });
    S.draft = S.putBy = undefined;
    await loadHome();
    goBot(made.id);
  } catch (problem) { d.busy = false; d.problem = problem.message; render(); }
}
/** What was written about a new bot is there again the next time. */
export function closeDraft() { const d = S.draft; S.putBy = d && (d.name.trim() || d.soul.trim()) ? { ...d, problem: "", busy: false } : undefined; S.draft = undefined; render(); }
/** Deleted bots and sessions, in the settings. */
export async function bringGone(one) {
  const done = await act("bring-gone", { path: one.id });
  if (!done) return;
  await Promise.all([loadHome(), loadSettings()]);
  tell(`${one.title} is back`);
  if (!done.id) go(`/settings/skills/${done.text}`); else if (done.text) goSession(done.id, done.text); else goBot(done.id);
}
export async function dropGone(one) { S.sure = ""; if (await act("drop-gone", { path: one.id })) loadSettings(); }
export async function copyBot(id) { S.menu = undefined; const made = await act("copy-bot", { bot: id }); if (made) { await loadHome(); goPage(made.id); tell(`Made ${mate(made.id).bot.name}`); } }
export async function deleteBot(id) {
  S.menu = undefined;
  const { name } = mate(id).bot, gone = await act("delete-bot", { bot: id });
  if (!gone) return;
  S.edit = undefined;
  if (S.route.bot === id) go(phone() ? "/" : "/bloody", true);
  await loadHome();
  tell(`${name} is deleted`, async () => { await act("restore-bot", { bot: id, path: gone.id }); await loadHome(); goBot(id); });
}
export async function setting(choice, text) { S.home.config[choice] = ["motion", "notify", "quiet"].includes(choice) ? text === "on" : /^quiet_/.test(choice) ? text.split(":").reduce((hours, minutes) => hours * 60 + Number(minutes), 0) : text; if (choice === "acts_news" || choice === "approvals") S.home.config.acts_news = false; S.menu = undefined; render(); await act("set", { choice, text }); await loadHome(); }
export const reloadNotes = () => (S.route.page === "talk" ? loadTalk(S.talk?.from) : S.route.page === "settings" ? loadSettings() : loadBot());
export async function saveNote(book, old, text) {
  const changed = text.trim() && text.trim() !== old;
  if (changed && !(await act("save-note", { bot: S.edit?.bot ?? S.route.bot, choice: book, old, text }))) return;
  S.edit = undefined;
  await reloadNotes(); render();
  if (changed && S.route.page === "talk") tell("Note saved");
}
export async function forget(book, note, bot = S.route.bot) {
  if (!(await act("save-note", { bot, choice: book, old: note.text, text: "" }))) return;
  await reloadNotes();
  tell("Forgotten", async () => { await act("save-note", { bot, choice: book, text: note.text, day: note.day }); reloadNotes(); });
}
/** Reads the skill whose page is open. */
export async function openSkill(name) {
  if (S.shelf?.skill !== name) S.shelf = { skill: name };
  try { const { skill } = await call("/api/do/skill", { text: name }); if (S.shelf.skill === name) S.shelf = { ...skill, read: true }; } catch (problem) { complain(problem.message); }
  render();
}
/** Saves the skill that a bot offered, as it is or as the person changed it. */
export async function takeOffer(offer, { name, description, body } = offer) {
  try {
    const done = await call("/api/do/take-offer", { bot: S.route.bot, old: offer.name, skill: { ...offer, name, description, body } });
    const { saved } = S.skill ?? {};
    S.skill = undefined;
    if (saved) { tell("Skill saved"); openSkill(done.id); return; }
    const bot = S.route.bot;
    tell(`Saved the skill ${done.id}`, done.text ? undefined : async () => { await act("delete-skill", { text: done.id }); await act("put-offer", { bot, skill: { ...offer, name: offer.name, description, body } }); loadTalk(S.talk?.from); });
    loadTalk(S.talk?.from);
  } catch (problem) { if (S.skill) { S.skill.problem = problem.message; render(); } else complain(problem.message); }
}
export async function deleteSkill(name) {
  const gone = await act("delete-skill", { text: name });
  if (!gone) return;
  go("/settings/skills", true);
  loadSettings();
  tell(`The skill ${name} is deleted`, async () => { if (await act("bring-gone", { path: gone.id })) { await loadSettings(); go(`/settings/skills/${name}`); } });
}
/** Saves the summary that a bot reads instead of the older messages. */
export async function saveFold() {
  const { text, session, was } = S.skill, { bot } = S.route;
  if (text.trim() && text.trim() !== was && !(await act("fold", { bot, session, text }))) return;
  S.skill = undefined;
  render();
  if (text.trim() && text.trim() !== was) { tell("Summary saved"); loadTalk(S.talk?.from); }
}
export async function dropOffer(offer) {
  const { bot } = S.route;
  if (!(await act("drop-offer", { bot, session: offer.session, old: offer.name }))) return;
  loadTalk(S.talk?.from);
  tell("Not saved", async () => { await act("put-offer", { bot, skill: offer }); loadTalk(S.talk?.from); });
}
export const hasRule = (text, kind = "") => S.settings.rules.some((rule) => !rule.folder && (rule.kind ?? "") === kind && rule.text.toLowerCase() === text.trim().replace(/\s+/g, " ").toLowerCase());
/** Asks what the rules say about a command. Nothing runs. */
export async function tryCommand(text) {
  S.trial = { ...S.trial, text };
  try { const { id, text: because } = await call("/api/do/try", { text }); if (S.trial.text === text) { S.trial = { text, action: id, because }; render(); } } catch { /* The next letter asks again. */ }
}
export async function saveRules(rules) { S.settings.rules = rules; S.menu = S.edit = undefined; render(); await act("save-rules", { rules }); loadSettings(); if (S.trial?.text) tryCommand(S.trial.text); }
export async function saveJob(job) {
  const { bot } = S.route;
  try { await call("/api/do/save-job", { bot, job }); S.edit = undefined; await loadBot(); } catch (problem) { if (S.edit) { S.edit.problem = problem.message; render(); } else complain(problem.message); }
}
/** Whether Bloody looks for a job by itself ("taken") or the bot does it with a model. */
export async function settleCheaper(bot, job, to, was) {
  if (!(await act("settle-cheaper", { bot, job: { id: job }, text: to }))) return;
  S.edit = undefined;
  const again = () => (S.route.id ? loadTalk(S.talk?.from) : S.route.page === "bot" && loadBot());
  await again();
  tell(to === "taken" ? "Bloody looks by itself now" : was === "taken" ? "It uses a model again" : "It stays as it is", async () => { await act("settle-cheaper", { bot, job: { id: job }, text: was }); again(); });
}
/** The bot does not come back for this. */
export async function dropAgain({ job }) {
  const { bot, id } = S.route, put = async (what) => { await act(what, { bot, job }); if (S.route.id === id) await loadTalk(S.talk?.from); };
  await put("delete-job");
  tell("It does not come back for this", () => put("save-job"));
}
export async function deleteJob(job) { const { bot } = S.route; S.edit = undefined; await act("delete-job", { bot, job }); await loadBot(); tell("Job deleted", async () => { await act("save-job", { bot, job }); loadBot(); }); }

/** What the page of the models shows about a service: one that is there, or one that a person could add. */
export const serviceOf = (choice) => S.settings?.providers.find((one) => one.id === choice.provider && one.base_url === (choice.base_url ?? "")) ?? S.settings?.providers.find((one) => one.id === choice.provider);
/** `another` is one more account of the same service. */
export function showProvider(choice, chosen, another) {
  const one = serviceOf(choice);
  // What most people would type stands there already.
  S.account = { chosen, another: Boolean(another), provider: choice.provider, base_url: one?.base_url ?? choice.base_url ?? "", name: one ? (one.added ? one.name : one.free_name) : "", address: one?.address ?? "", key: "", problem: "", change: false, busy: false };
  render();
}
const accountChoice = () => ({ provider: S.account.provider, base_url: S.account.base_url });
export async function connect() {
  const a = S.account;
  a.busy = true; a.problem = ""; render();
  try {
    const { id } = await call("/api/do/connect", { ...accountChoice(), text: a.name.trim(), path: a.address.trim(), key: a.key, again: a.another });
    // From here on it is a service like the others, also if its key is wrong.
    if (id !== a.provider) { a.provider = id; a.base_url = ""; }
    a.another = false;
    const choice = accountChoice();
    for (let i = 0; i < 100; i++) { await new Promise((done) => setTimeout(done, 250)); await loadHome(); if (!catalogOf(choice).loading) break; }
    a.problem = catalogOf(choice).refused || catalogOf(choice).problem;
    a.change = Boolean(a.problem);
    if (!a.problem) a.key = "";
    await loadSettings();
  } catch (problem) { a.problem = problem.message; }
  a.busy = false;
  render();
}
/** Takes a service away, with its key. The ones that everybody has only lose the key. */
export async function disconnect() {
  const choice = accountChoice(), one = serviceOf(choice);
  if (one.needed) { complain(one.needed); return; }
  if (S.sure !== "key") { S.sure = "key"; render(); return; }
  S.sure = "";
  if (!(await act("disconnect", choice))) { render(); return; }
  if (one.can_go) tell(`${one.name} is gone`);
  S.account = undefined;
  await loadHome(); await loadSettings();
  if (!one.can_go) showProvider(choice);
}
/** Does something about the connection to GitHub: "gh" or "token" connects, "drop" ends it, "check" looks whether it works. */
export async function chooseModel(whose, choice, model) {
  S.menu = undefined;
  if (whose === "coder" || whose === "reader") return chooseCodeModel(whose, choice, model);
  if (whose === "bot") return saveBot(S.route.bot, { provider: model ? choice.provider : "", base_url: model ? choice.base_url : "", model });
  if (whose === "draft") { Object.assign(S.draft, { provider: model ? choice.provider : "", base_url: model ? choice.base_url : "", model }); render(); return; }
  const first = !hasModel(), was = S.home.config;
  await act("choose-model", { choice: whose, provider: choice.provider, base_url: choice.base_url, model });
  await loadHome();
  if (whose === "small" && !model && was.small_model) tell("Titles are your first line now", () => chooseModel("small", { provider: was.small_provider, base_url: was.base_url }, was.small_model));
  if (first && hasModel() && !phone()) focusWrite();
}

/** How well names fit what was typed, as the core sees it: each name with its place in the list. Until the answer is there, the one before counts. */
export function fitting(open, query, names, groups = []) {
  const key = `${query}\n${names.length}`;
  if (open.wants !== key) {
    open.wants = key;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean), plain = () => names.flatMap((name, at) => (words.every((word) => name.toLowerCase().includes(word)) ? [{ at, far: 4 }] : []));
    const put = (fits) => { if (open.wants !== key) return; open.has = key; open.fits = new Map(); fits.forEach(({ at, far }, i) => { const id = `${groups[at] ?? ""}\n${names[at]}`; if (!open.fits.has(id)) open.fits.set(id, { far, i }); }); };
    if (!open.fits) { put(plain()); open.has = ""; }
    open.ranking = call("/api/do/rank", { text: query, names, groups }).then((out) => out.fits, plain).then((fits) => { put(fits); render(); });
  }
  return (name, group = "") => open.fits.get(`${group}\n${name}`);
}

let asked = 0;
export function search(text) {
  const p = S.palette;
  p.text = text; p.at = 0;
  p.seeks = text.trim().length > 1;
  if (!p.seeks) p.hits = p.notes = p.memory = [];
  render();
  clearTimeout(asked);
  asked = setTimeout(async () => {
    const query = text.trim();
    if (query.length < 2 || S.palette !== p) return;
    try {
      await call("/api/do/search", { text: query });
      for (let i = 0; i < 90 && S.palette === p && p.text.trim() === query; i++) { const found = await call("/api/found"); if (!found.loading && found.query === query) { p.hits = found.hits; p.memory = found.memory; if (!found.reading) { p.notes = found.notes; p.seeks = false; } render(); if (!found.reading) return; } await new Promise((done) => setTimeout(done, 120)); }
    } catch { /* the rest of the list is still there */ }
    if (S.palette === p && p.text.trim() === query && p.seeks) { p.seeks = false; render(); }
  }, 160);
}

/** Closes the uppermost thing that lies over the page. Returns false if there was nothing. */
function closeTop() {
  if (S.menu) S.menu = undefined;
  else if (S.palette) S.palette = undefined;
  else if (S.ask) S.ask = undefined;
  else if (S.draft) closeDraft();
  else if (S.shown) S.shown = undefined;
  else if (S.source) S.source = undefined;
  else if (S.rewind) S.rewind = undefined;
  else if (S.undoing) S.undoing = undefined;
  else if (S.skill) S.skill = undefined;
  else if (S.quick) S.quick = undefined;
  else if (S.edit) S.edit = undefined;
  else if (S.remark) S.remark = undefined;
  else if (S.drawer) S.drawer = false;
  else if (S.find) { stopFind(); }
  else if (S.showChanges && S.route.id && !roomy()) S.showChanges = S.openedChanges = false;
  else if (pageShows() && S.route.id && !roomy()) { S.showPage = false; S.shutPage = S.route.id; }
  else return false;
  return true;
}
/** What Escape does, one thing at a time. Returns false if there was nothing. */
export function back() {
  const menu = S.menu?.from;
  if (closeTop()) { /* one thing at a time */ }
  else if (S.reads) { stopReading(); return true; }
  else if (S.account?.change || S.account?.another) Object.assign(S.account, { change: false, another: false, key: "", problem: "" });
  else if (S.route.tab === "connections" && S.seek?.open) S.seek = undefined;
  else if (S.route.tab === "connections" && S.hub?.open) Object.assign(S.hub, { open: "", token: "", problem: "", go: "", until: 0 });
  else if (S.route.page === "bot" || S.route.page === "settings" || S.route.page === "waiting") { history.length > 1 ? history.back() : fresh(); return true; }
  else if (S.talk?.asks.length) refuse(S.talk.asks[0]);
  else if (S.redo) { cancelRedo(); return true; }
  else if (busy()) stop();
  else if (S.showChanges) S.showChanges = false;
  else if (S.showPage) { S.showPage = false; S.shutPage = S.route.id; }
  else return false;
  render();
  // What lies over the page keeps the keyboard, and a field that opened a menu gets it back.
  if (S.route.page === "talk" && !phone() && !menu && !S.draft && !S.skill && !S.quick && !S.ask && !S.source && !S.shown && !S.rewind && !S.undoing) (document.getElementById("instead") ?? document.getElementById("write"))?.focus();
  return true;
}

// ---------- The page itself

let title = "", worn = "";
/** The colours of a look by their names in the style sheet, which knows those of the dark and the light one itself. A page with the colour of what is
    around it gets a line, else nobody sees where it ends. */
export const shadesOf = ({ shades: all = {} }) => [["--edge", all.win && all.win === all.panel ? "1px" : "0"], ...Object.entries(all).filter(([, value]) => value).map(([name, value]) => [`--${name.replaceAll("_", "-")}`, value])];
/** The look for the dark or for the light, with ours in the place of one that is gone. */
export const skinFor = (dark) => S.home.looks.find((one) => one.dark === dark && one.id === S.home.config[dark ? "night" : "day"]) ?? { id: dark ? "dark" : "light", dark };
function dress({ dark, clear, compact, motion, size, shades }) {
  const root = document.documentElement;
  root.removeAttribute("style");
  Object.assign(root.dataset, { theme: dark ? "dark" : "light", motion: motion ? "on" : "off", lines: clear ? "clear" : "", density: compact ? "compact" : "" });
  for (const [name, value] of [["--zoom", { small: 0.92, large: 1.14 }[size] ?? 1], ...shades]) root.style.setProperty(name, value);
  document.querySelector("meta[name=theme-color]").content = Object.fromEntries(shades)["--panel"] ?? (dark ? "#121214" : "#ffffff");
}
function look() {
  const { theme, text_size: size, density, motion } = S.home.config, night = matchMedia("(prefers-color-scheme: dark)").matches;
  const one = skinFor(theme === "dark" || (theme === "system" && night));
  const next = JSON.stringify({ dark: one.dark, clear: one.clear, compact: density === "compact", motion, size, shades: shadesOf(one) });
  if (next === worn) return;
  worn = next;
  dress(JSON.parse(next));
  write("look", worn);
}
// The next visit starts in the same colours, before the first answer is here.
try { dress(JSON.parse(read("look"))); } catch { /* the first visit */ }

/** Runs after each drawing: keeps the end of a session in view, and names the tab. */
let high = 0;
function after() {
  hold();
  menuShut();
  const first = S.route.page === "waiting" ? matters().find(byKeys)?.ask.id ?? 0 : 0;
  if (first !== top.id) Object.assign(top, { id: first, since: Date.now() });
  const log = document.getElementById("log");
  if (log) {
    const most = log.scrollHeight - log.clientHeight;
    const grew = most !== high;
    high = most;
    if (S.follow || (S.atEnd && grew)) { if (Math.abs(most - log.scrollTop) > 1) log.scrollTop = most; S.follow = false; S.atEnd = true; }
    else if (!S.atEnd && most - log.scrollTop < 40) { S.atEnd = true; render(); }
  }
  const asks = S.running.some((turn) => turn.asks), place = { settings: "Settings", waiting: "Waiting on you" }[S.route.page], name = S.route.id && (S.talk?.title || info(S.route.id)?.title);
  const next = `${asks ? "● " : ""}${name ? `${name}, ` : ""}${place ? `${place}, ` : ""}${name || place ? "Bloody" : openBot().name || "Bloody"}`;
  if (next !== title) document.title = title = next;
}
export function scrolled(log) {
  const end = log.scrollHeight - log.clientHeight - log.scrollTop < 40;
  if (end !== S.atEnd) { S.atEnd = end; render(); }
}

function keys(event) {
  const mod = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
  if (S.locked || event.isComposing) return;
  if (mod && key === "k") { event.preventDefault(); S.menu = undefined; S.palette = S.palette ? undefined : { text: "", at: 0, hits: [], notes: [] }; render(); return; }
  // The browser itself finds nothing in messages that are not here yet. In our own field Ctrl F is the browser's again.
  if (mod && key === "f" && !event.shiftKey && !event.altKey && S.route.page === "talk" && S.route.id && ![S.menu, S.palette, S.ask, S.draft, S.skill, S.quick, S.source, S.shown, S.rewind, S.undoing].some(Boolean) && document.activeElement?.id !== "find") { event.preventDefault(); findHere(); return; }
  if (mod && key === "g" && S.find) { event.preventDefault(); findNext(event.shiftKey ? -1 : 1); return; }
  if (mod && key === "b" && !phone()) { event.preventDefault(); if (S.wide < 960 ? S.drawer : S.side) hideSide(); else showSide(); return; }
  // With Option a Mac writes another letter.
  if (event.altKey && (key === "n" || (ALT === "Option" && event.code === "KeyN"))) { event.preventDefault(); fresh(); return; }
  if (key === "escape") { if (back()) event.preventDefault(); return; }
  if (S.shown && !mod && !event.altKey && (key === "arrowleft" || key === "arrowright")) { event.preventDefault(); showNext(key === "arrowleft" ? -1 : 1); return; }
  if (mod && key === "enter") {
    if (S.shown) return;
    const ask = S.route.page === "talk" && S.talk?.asks[0];
    // Whoever writes a message sends it. A question that came up in this moment is not answered by that.
    if (ask && document.activeElement?.id === "write" && (S.text.trim() || S.files.length) && !S.palette && !S.menu) { event.preventDefault(); send(); return; }
    if (S.route.page === "waiting" && !S.palette && !S.menu && !S.ask && !S.drawer && !S.draft) {
      const one = matters().find(byKeys);
      if (/^(input|textarea)$/i.test(document.activeElement?.tagName ?? "")) return;
      event.preventDefault();
      if (one && wary(one.ask.question)) return;
      // What is scrolled away comes back into view first.
      const yes = document.querySelector(".inbox .approval:not(.event) .yes"), place = yes?.getBoundingClientRect();
      if (place && (place.top < 0 || place.bottom > innerHeight)) { yes.closest(".matter").scrollIntoView({ block: "start" }); top.since = Date.now(); return; }
      // Two quick presses must not allow something that nobody has read.
      if (one && one.ask.question.kind !== "ask" && one.ask.id === top.id && Date.now() - top.since > 700 && !onlyFirst(one.ask)) answerMatter(one, "once");
      return;
    }
    if (S.draft) { event.preventDefault(); makeBot(); } else if (S.skill) { event.preventDefault(); S.skill.pull ? sendPull() : S.skill.fold ? saveFold() : takeOffer(S.skill.offer, S.skill); } else if (S.quick) { event.preventDefault(); saveAction(); } else if (ask && !S.palette && !S.menu && !S.ask && !S.source && !S.rewind && !S.undoing && !S.drawer) { event.preventDefault(); if (ask.question.kind === "ask") document.querySelector(".wants .instead")?.requestSubmit(); else if (saysInstead()) decide(ask.id, "no"); else if (!onlyFirst(ask)) decide(ask.id, "once"); }
    else if (S.route.page === "talk" && S.talk?.turns.at(-1)?.unfinished && !busy() && !S.text.trim() && !S.files.length && !S.remarks.length && !S.remark && !S.palette && !S.menu && !S.ask && !S.drawer) { event.preventDefault(); send("Go on.", []); }
    return;
  }
  // With nothing written, Ctrl Z is about what was just deleted.
  if (mod && key === "z" && !event.shiftKey && S.toast?.undo && !document.activeElement?.value) { event.preventDefault(); const { undo } = S.toast; shutToast(); undo(); return; }
  // Typing anywhere goes to the field for messages.
  if (!mod && !event.altKey && event.key.length === 1 && event.key !== " " && S.route.page === "talk" && !S.menu && !S.palette && !S.draft && !S.skill && !S.quick && !S.source && !S.shown && !S.rewind && !S.undoing && !S.ask && !/^(input|textarea|select)$/i.test(document.activeElement?.tagName ?? "")) document.getElementById("write")?.focus();
}

/** What this is, for the list of devices. */
function deviceName() {
  const says = navigator.userAgent, what = /iPhone/.test(says) ? "iPhone" : /iPad/.test(says) || (/Macintosh/.test(says) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(says) ? (/Mobile/.test(says) ? "Android phone" : "Android tablet") : /Windows/.test(says) ? "Windows PC" : /Mac OS/.test(says) ? "Mac" : /CrOS/.test(says) ? "Chromebook" : /Linux/.test(says) ? "Linux PC" : "Browser";
  const browser = /Edg/.test(says) ? "Edge" : /Firefox|FxiOS/.test(says) ? "Firefox" : /OPR/.test(says) ? "Opera" : /Chrome|CriOS/.test(says) ? "Chrome" : /Safari/.test(says) ? "Safari" : "";
  return browser && what !== "Browser" ? `${what}, ${browser}` : what;
}
/** Asks for a key of its own. The browser keeps it where no script can read it. */
export async function pairWith(code) {
  S.pairing = true; S.badKey = ""; render();
  try {
    const answer = await fetch("/api/pair", { method: "POST", body: JSON.stringify({ code, name: deviceName() }) }), said = await answer.json().catch(() => ({}));
    if (!answer.ok) throw new Refusal(said.message ?? "That did not work.");
    S.token = ""; localStorage.removeItem("bloody.token"); S.locked = false;
    await begin();
    if (S.locked) S.badKey = isSecureContext ? "This browser did not keep its key. Let it keep cookies for this address." : "The key needs a safe address. Open Bloody with https:// at the beginning.";
  } catch (problem) { S.badKey = problem instanceof Refusal ? problem.message : lost(); S.paired = true; S.locked = true; }
  S.pairing = false; render();
}
export function unlock(text) {
  const code = /(?:^|#pair=)([2-9A-Z]{4}-?[2-9A-Z]{4})\s*$/i.exec(text.trim())?.[1];
  if (code) { pairWith(code); return true; }
  const token = /([0-9a-f]{64})\s*$/.exec(text.trim())?.[1];
  if (!token) return false;
  S.token = token; S.locked = false;
  write("token", token);
  begin();
  return true;
}

let begun = false;
async function begin() {
  render();
  try { await loadHome(); } catch { if (!S.locked) setTimeout(begin, 2000); return; }
  arrive();
  if (!begun) { begun = true; keepUp(); if (hasModel()) wantAllModels(); }
}

const token = /^#([0-9a-f]{64})$/.exec(location.hash)?.[1], invited = /^#pair=([\w-]{8,9})$/.exec(location.hash)?.[1];
if (invited) { history.replaceState(null, "", "#/"); held = false; }
// The key leaves the address at once, so that it is not in a picture of the screen or a copied link.
if (token) { write("token", token); history.replaceState(null, "", "#/"); held = false; }
S.token = token ?? read("token", "");
addEventListener("popstate", popped);
// A message that was taken from the queue to change it goes back there when the page closes.
addEventListener("pagehide", () => {
  const open = [...redos].map(([session, { redo }]) => ({ session, redo }));
  if (S.redo) open.push({ session: S.route.id, redo: S.redo });
  for (const { session, redo } of open) if (redo.waited) fetch("/api/do/put-back", { method: "POST", keepalive: true, headers: { authorization: `Bearer ${S.token}` }, body: JSON.stringify(waited(session, redo.waited, redo.message)) });
  redos.clear();
  if (S.redo) { S.text = S.redo.text; S.files = S.redo.files; S.folder = S.redo.folder; S.redo = undefined; }
  if (S.route.page === "talk" || S.route.page === "home") keepDraft();
});
addEventListener("hashchange", () => { const key = /^#(?:([0-9a-f]{64})|pair=[\w-]{8,9})$/.test(location.hash) && location.hash; if (key) { history.replaceState(null, "", "#/"); unlock(key); } });
addEventListener("keydown", keys);
// "Really?" is only asked until something else is pressed.
// After one is gone the next one takes its place, and a second quick tap would answer what nobody has read.
document.addEventListener("click", (event) => { if (S.route.page === "waiting" && Date.now() - moved < 500 && event.target.closest?.(".matter .acts")) { event.preventDefault(); event.stopPropagation(); } }, true);
document.addEventListener("click", () => { const { sure } = S; if (sure && !sure.startsWith("slide-")) setTimeout(() => { if (S.sure === sure) { S.sure = ""; render(); } }); }, true);
addEventListener("resize", () => { const was = phone(); S.wide = innerWidth; S.high = innerHeight; if (was !== phone()) arrive(); render(); });
addEventListener("focus", () => { if (S.route.id) see(S.route.id); });
// A phone may throw a page away that nobody looks at.
document.addEventListener("visibilitychange", () => { if (document.hidden && (S.route.page === "talk" || S.route.page === "home")) keepDraft(); if (!document.hidden && S.home) { if (S.route.id) see(S.route.id); refresh(); } });
document.addEventListener("paste", (event) => { const files = [...(event.clipboardData?.files ?? [])]; if (files.length && (S.route.page === "talk" || S.route.page === "home")) { event.preventDefault(); attach(files); } });
document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => { event.preventDefault(); if (S.route.page === "talk" || S.route.page === "home") attach([...event.dataTransfer.files]); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (S.home) { look(); render(); } });
// The times on the page go on by themselves.
setInterval(() => { if (S.running.length && !document.hidden) render(); }, 1000);
setInterval(render, 30000);
if (invited) { S.locked = S.paired = true; pairWith(invited); } else begin();
