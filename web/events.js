// Events: when this happens on GitHub or Discord, a bot does that. The page of a bot for it, its cards, and the way that GitHub takes
// to this computer. See events.blood and eventpage.blood in the core.
import { ago, agoWords, area, button, count, face, focused, h, icon, iconButton, seen, small, toggle } from "/kit.js";
import { S, bots, call, complain, copyText, goPage, goSession, goSettings, loadBot, loadHome, loadSettings, mate, phone, render, tell, thatPlace } from "/app.js";
import { openMenu } from "/menus.js";

const word = (text, act) => button({ class: "word", onclick: act }, text);
const field = (props) => h("input.field", { autocomplete: "off", autocapitalize: "off", spellcheck: "false", ...props });
const page = () => S.events;
const FRESH = { kind: "opened", who: "write", a_day: 10, on: true, task: "" };

/** Asks for something about events. A quiet one keeps what stands on the page about the last order. */
export async function askEvents(act, more = {}, bot = S.route.bot) {
  try { return (await call("/api/do/events", { event: { act, bot, ...more } })).events; } catch (problem) { complain(problem.message); return undefined; }
}

/** The rule on the page as the server wants it. */
const ruleNow = () => { const { rule } = page(); return { ...rule, a_day: Number(rule.a_day) || 10 }; };

/** Loads the page of this bot. It opens with the list, or with the first rule if there is none. */
export async function loadEvents() {
  const { bot } = S.route, had = page()?.bot === bot ? page() : undefined;
  const next = await askEvents(had?.rule ? "draft" : "look", { rule: had?.rule ? ruleNow() : {}, id: had?.trial ?? "" }, bot);
  if (!next || S.route.bot !== bot || S.route.part !== "events") return;
  if (page()?.bot !== bot) S.events = { bot, busy: "", problem: "", trial: "", people: "" };
  Object.assign(page(), { data: next });
  if (!had && !next.rules.length && next.spots.length) { edit(); return; }
  if (page().rule) page().rule = { ...next.draft, task: page().rule.task || next.draft.task };
  render();
}

/** Asks and shows what came of it. True if it worked. */
async function order(act, more = {}) {
  const now = page();
  if (now.busy) return false;
  now.busy = act; now.problem = ""; render();
  const next = await askEvents(act, { rule: now.rule ? ruleNow() : {}, people: now.people, id: now.trial, ...more });
  now.busy = "";
  // The person went somewhere else in the meantime.
  if (page() !== now) return false;
  if (next) { now.data = next; now.problem = next.problem; if (act === "draft" && now.rule) now.rule = { ...next.draft, task: now.typed ? now.rule.task : next.draft.task }; }
  render();
  return Boolean(next) && !next.problem;
}

function edit(rule) {
  Object.assign(page(), { rule: { ...FRESH, ...rule }, people: (rule?.chosen ?? []).map((one) => one.name).join(", "), trial: "", problem: "", busy: "" });
  order("draft");
}
const shut = () => { Object.assign(page(), { rule: undefined, trial: "", problem: "" }); render(); };
const change = (more) => { Object.assign(page().rule, more); order("draft"); };

async function save() {
  const { rule } = page(), fresh = !rule.id, { bot } = mate(S.route.bot);
  if (!(await order("save"))) return;
  shut();
  tell(!fresh ? "Saved" : page().data.live ? `${bot.name} waits for it now` : rule.chat?.channel ? "Saved. Discord is not on the line yet" : "Saved. GitHub still has to find this computer");
  loadBot();
}
async function tryIt() {
  if (!(await order("try", { id: "" }))) return;
  page().trial = page().data.trial?.id ?? "";
  render();
}
async function drop(rule) {
  if (!(await order("delete", { id: rule.id }))) return;
  shut();
  loadBot();
  tell("Deleted", async () => { await askEvents("save", { rule }); loadEvents(); loadBot(); });
}

// ---------- What waits for a word of the person

const answered = async () => { await loadHome().catch(() => {}); if (S.route.page === "bot" && S.route.part === "events") await loadEvents(); render(); };
async function start(row) {
  const next = await askEvents("run", { id: row.id }, row.bot);
  if (next && !next.problem) tell(`${mate(row.bot).bot.name} looks at ${row.site === "Discord" ? "it" : row.short}. You see the draft before it is posted`);
  answered();
}
async function leave(row) {
  const next = await askEvents("leave", { id: row.id }, row.bot);
  if (next && !next.problem) tell(row.state === "draft" ? "Not posted" : "Left alone", async () => { await askEvents("undo", { id: row.id }, row.bot); answered(); });
  answered();
}
async function leaveAll(row) {
  const next = await askEvents("leave-all", { id: row.rule, text: row.state }, row.bot);
  if (next && !next.problem) tell(`Left all ${row.many} alone`, async () => { await askEvents("undo-all", { id: row.rule }, row.bot); answered(); });
  answered();
}
async function sumUp(row) {
  const next = await askEvents("sum", { id: row.rule }, row.bot);
  if (next && !next.problem) tell(`${mate(row.bot).bot.name} sums them up for you. Nothing is posted`);
  answered();
}

/** What a person changed in a draft and has not sent yet, by its event. */
const words = () => (S.reworded ??= {});
async function post(row) {
  const mine = words()[row.id];
  words()[row.id] = undefined;
  S.posting = row.id; render();
  const next = await askEvents("post", mine ? { id: row.id, text: mine.text, at_ms: mine.at_ms } : { id: row.id }, row.bot);
  S.posting = "";
  if (next?.problem) complain(next.problem); else if (next) tell(row.site === "Discord" ? `Answered ${row.short} as ${S.home.discord.link.name}` : `Posted on ${row.short} as ${S.home.github.account}`);
  if (S.route.page === "talk") S.talk = S.talk && { ...S.talk, event: S.talk.event && { ...S.talk.event, state: next?.problem ? "draft" : "posted", posts: S.talk.event.posts.map((one) => (next?.problem ? one : { ...one, state: "posted" })) } };
  answered();
}

const KIND = { comment: "Comment", review: "Review", label: "Label" };
/** What the bot wants to write there, word for word. */
function wanted(row, one, among) {
  const mine = words()[row.id], editing = mine?.at_ms === one.at_ms;
  return h("div.wanted", { key: `${one.action}-${one.at_ms}` },
    one.action !== "comment" && h("small", {}, one.action === "label" ? "Adds the label" : `${KIND[one.action]}${one.notes.length ? ` with ${count(one.notes.length, "remark")}` : ""}`),
    one.action === "label" ? h("p", {}, one.label) : editing ? area({ class: "field", value: mine.text, "aria-label": "What it says", ref: focused, oninput: (event) => { mine.text = event.target.value; render(); }, onkeydown: (event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) { event.preventDefault(); event.stopPropagation(); if (mine.text.trim() && S.posting !== row.id) post(row); } } }) : one.text && h("p", {}, one.text),
    one.notes.map((note) => h("div.noted", { key: `${note.path}-${note.line}` }, h("small", {}, `${note.path}, line ${note.line}`), h("p", {}, note.text))),
    among && one.state === "posted" && h("small.went", {}, icon("check", 13), "Posted"), one.why && one.state !== "posted" && h("small.why", {}, one.why));
}
const open = (row) => row.posts.filter((one) => ["waits", "failed", "unclear"].includes(one.state));
const onSite = (row) => h("a.word", { href: row.posts.find((one) => one.state === "posted" && one.url)?.url || row.page, target: "_blank", rel: "noopener noreferrer" }, `On ${row.site}`);

/** "Draft for #142" or "Answered lisa", or what became of it. */
const draftTitle = (row) => { const chat = row.site === "Discord", there = row.posts.some((one) => one.state === "posted"); return `${open(row).length ? "Draft for" : chat ? (there ? "Answered" : "No answer for") : there ? "Posted on" : "Not posted on"} ${row.short}`; };

/** A draft with its buttons. */
export function draftOf(row, more) {
  const left = open(row), text = left.find((one) => one.action !== "label" && one.text), mine = words()[row.id], busy = S.posting === row.id;
  return [row.posts.filter((one) => one.state !== "left").map((one) => wanted(row, one, left.length > 0)),
    h("div.acts", {}, left.length > 0 && [button({ class: "small yes", disabled: busy || (mine && !mine.text.trim()), onclick: () => post(row) }, busy ? "Posting" : left.some((one) => one.state !== "waits") ? "Try again" : "Post it"), small("Don’t", () => leave(row)),
      text && (mine ? word("Keep its words", () => { words()[row.id] = undefined; render(); }) : word("Change it", () => { words()[row.id] = { at_ms: text.at_ms, text: text.text }; render(); }))], h("span.grow"), onSite(row), more)];
}

/** What somebody wrote to call the bot, which its draft answers. */
export const asked = (text) => text && h("p.asked", { key: "asked" }, text);

/** The line in the list of everything that waits. */
export function eventMatter(one) {
  const row = one.event, { bot } = mate(one.bot), draft = row.state === "draft", crowd = row.many > 0;
  const go = () => goPage(row.bot, "events");
  return h("article.matter.event", { key: `event-${row.id}` }, h("div.sign-of", {}, face(bot.shape, 30, draft ? "done" : "asks")), h("div.inside", {},
    h("header", {}, h("h3.cut", {}, draft ? `${bot.name} wrote something for ${row.name}` : row.asked && row.site === "Discord" ? row.name : row.title), h("small.cut", {}, [row.repo, ago(row.at_ms)].join(" · "))), asked(row.asked),
    draft ? draftOf(row, button({ class: "word open", onclick: () => goSession(row.bot, row.session) }, "Open", icon("right", 13)))
      : [h("p", {}, row.note), h("div.acts", {}, crowd ? [small("Sum them up", () => sumUp(row), true), small("Leave them", () => leaveAll(row)), word("Look at each", go)] : [button({ class: "small yes", onclick: () => start(row) }, row.yes), small("Leave it", () => leave(row))], h("span.grow"), !crowd && onSite(row))]));
}

/** Under the answer in a session that an event began. */
export const eventInTalk = (row) => row && row.posts.length > 0 && h("div.event-draft", { key: "event-draft" }, h("div.about-draft", {}, icon(row.site === "Discord" ? "chat" : "branch", 15), h("b", {}, draftTitle(row)), open(row).length > 0 && open(row).every((one) => one.state !== "unclear") && h("small", {}, "Nothing is posted yet")), draftOf(row));

// ---------- The page

const pickSlot = (text, choose, name) => button({ class: "slot", "aria-label": name, "aria-haspopup": "menu", onclick: choose }, h("span", {}, text), icon("down", 13));
const choose = (title, list) => (event) => openMenu(event, { kind: "list", title, list });

function sentence(data, rule, bot) {
  const kind = data.kinds.find((one) => one.id === rule.kind)?.title ?? "", spot = data.spots.find((one) => one.on)?.title ?? (rule.chat?.name || rule.repo || "a place");
  // With nothing connected there is nothing to choose from.
  const slot = data.spots.length ? pickSlot : (text) => h("b", {}, text);
  return h("div.sentence", {}, h("p", {}, "When ", slot(kind, choose("When", () => data.kinds.map((one) => ({ title: one.title[0].toUpperCase() + one.title.slice(1), on: one.id === rule.kind, act: () => change({ kind: one.id }) }))), "What happens"),
      rule.kind === "label" && ["called ", field({ class: "slot-text", value: rule.label ?? "", placeholder: "bug", "aria-label": "Which label", oninput: (event) => { rule.label = event.target.value; } })], rule.kind === "label" ? " in " : " in ",
      slot(spot.split("/").pop(), choose("Where", () => data.spots.map((one) => ({ title: one.title, side: one.side, on: one.on, act: () => change({ repo_id: one.repo_id, chat: { channel: one.channel } }) }))), "Where")),
    h("p", {}, "ask ", h("b", {}, bot.name)),
    area({ class: "task", value: rule.task, placeholder: "What should it do?", "aria-label": `What ${bot.name} does then`, maxlength: 4000, oninput: (event) => { rule.task = event.target.value; render(); } }),
    data.hint && h("p.hint-line", {}, data.hint));
}

const names = (text) => text.split(",").map((one) => one.trim()).filter(Boolean);
function form(data, parts) {
  const now = page(), { rule } = now, { bot } = mate(now.bot), { row, picker, segments } = parts, busy = Boolean(now.busy && now.busy !== "draft"), who = data.whos.find((one) => one.id === rule.who)?.title;
  const chat = Boolean(rule.chat?.channel), site = chat ? "Discord" : "GitHub", trial = now.trial && data.trial;
  return [h("div.card.event-form", { key: "form" }, sentence(data, rule, bot),
      row("Who may start it", data.terms, picker(who, choose("Who may start it", () => data.whos.map((one) => ({ title: one.title, on: one.id === rule.who, act: () => change({ who: one.id }) }))))),
      rule.who === "chosen" && h("div.setting.people", { key: "people" }, field({ value: now.people, placeholder: `Names on ${site}, with commas between them`, "aria-label": `Names on ${site}`, oninput: (event) => { now.people = event.target.value; } })),
      row("When it is done", rule.posts ? (chat ? "Up to 10 times an hour, only in that channel" : "Up to 10 times an hour, only on that one. What a stranger began still asks you") : "You read it and decide, here or on your phone", segments("When it is done", [[false, "Ask before posting"], [true, "Post by itself"]], Boolean(rule.posts), (posts) => change({ posts }))),
      rule.posts && !chat && h("div.setting.people", { key: "labels" }, h("div.about", {}, h("b", {}, "Labels that it may add")), field({ value: (rule.labels ?? []).join(", "), placeholder: "None", "aria-label": "Labels that it may add", oninput: (event) => { rule.labels = names(event.target.value); } })),
      row("Runs in", data.models.find((one) => same(one.once, rule.model))?.note ?? "", picker(data.runs, choose("Runs in", () => data.models.map((one) => ({ title: one.title, note: one.note, on: same(one.once, rule.model), act: () => change({ model: one.once }) }))), "wide-one")),
      row("At most", "For everybody together, and half of it for one person", segments("At most", [[5, "5 a day"], [10, "10"], [20, "20"]], rule.a_day, (a_day) => change({ a_day }))),
      h("div.setting.event-acts", { key: "acts" }, !data.off && small(now.busy === "try" ? "Looking" : chat ? "Try it with the latest message" : rule.kind === "issue" ? "Try it with the latest issue" : "Try it with the latest", () => !busy && tryIt(), !trial), small(rule.id ? "Save" : "Turn on", () => !busy && save(), Boolean(trial) || data.off), h("span.grow"), rule.id && word("Delete", () => drop(rule)), data.rules.length > 0 && word("Cancel", shut)),
      now.problem && h("p.bad", { role: "alert" }, now.problem)),
    trial && h("div.card.trial-event", { key: `trial-${trial.posts.length > 0}`, ref: seen }, h("div.about-draft", {}, face(bot.shape, 24, { runs: "live", waits: "live", draft: "done" }[trial.state] ?? "idle"), h("b", {}, trial.posts.length ? draftTitle(trial) : trial.name), h("small", {}, trial.posts.length ? (open(trial).length ? "Nothing is posted" : "") : { waits: "Begins in a moment", runs: `${bot.name} reads it. Nothing is posted` }[trial.state] ?? trial.note), h("span.grow"), trial.session && word("Open", () => goSession(trial.bot, trial.session))), trial.posts.length > 0 && draftOf(trial))];
}
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** What still has to be done before events can come. */
const missing = ({ step }) => step.text && h("div.card.event-first", { key: "first" }, h("div.setting", {}, icon("link", 18), h("div.about", {}, h("p", {}, step.text)), small(step.name, () => goSettings("connections"), true)));

const can = { asks: 1, held: 1, failed: 1, left: 1, closed: 0 };
function lastEvents(data, { label }) {
  const held = data.last.find((one) => one.state === "held" || one.state === "asks"), many = held && (data.rules.find((one) => one.rule.id === held.rule)?.waits ?? 0);
  return [label("Last events", many > 2 && button({ class: "word-button", onclick: () => sumUp(held) }, `Sum up the ${many} that wait`)), h("div.card", { key: "last" }, data.last.length ? data.last.map((one) => h("div.entry.event-line", { key: one.id }, h("div.open", { class: one.session ? "" : "still", role: one.session ? "button" : undefined, tabindex: one.session ? "0" : undefined, onclick: one.session ? () => goSession(one.bot, one.session) : undefined, onkeydown: one.session ? (event) => { if (event.key === "Enter") goSession(one.bot, one.session); } : undefined }, h("span.cut", {}, one.title), h("small", {}, [one.note, agoWords(one.at_ms)].filter(Boolean).join(" · "))),
      one.state === "draft" ? small("Read it", () => goSession(one.bot, one.session)) : can[one.state] && !one.posts.some((post) => post.state === "posted") ? small(one.state === "failed" ? "Try again" : one.yes || "Run it", () => start(one)) : h("a.sign", { href: one.page, target: "_blank", rel: "noopener noreferrer", "aria-label": `On ${one.site}`, title: `On ${one.site}` }, icon("right", 15))))
    : h("p.none", {}, "Nothing yet. What happens there shows up here, also what is ignored"))];
}

/** The rules of a bot as lines, on its own page and at the top of the page for events. */
export function ruleLines(rules, openRule) {
  const flip = async (row) => { await askEvents(row.rule.on ? "off" : "on", { id: row.rule.id }); await loadBot(); if (S.route.part === "events") loadEvents(); };
  return rules.map((row) => h("div.entry.event-line", { key: row.rule.id, class: row.rule.on ? "" : "off" }, button({ class: "open", onclick: () => openRule(row.rule) }, h("span", {}, row.title), h("small", { class: row.problem ? "bad" : "" }, row.problem || [row.note, row.today && `${row.today} today`, row.waits && `${row.waits} wait${row.waits === 1 ? "s" : ""}`].filter(Boolean).join(" · "))), toggle(row.rule.on ? "On" : "Off", row.rule.on, () => flip(row))));
}
export const openRule = (rule) => { const { bot } = S.route; S.events = { bot, busy: "", problem: "", trial: "", people: "", want: rule ?? {} }; goPage(bot, "events"); };

export function eventsPage(parts) {
  const { bot } = mate(S.route.bot), now = page()?.bot === bot.id ? page() : undefined, data = now?.data;
  if (now?.want && data) { const { want } = now; now.want = undefined; if (want.id || data.spots.length) queueMicrotask(() => edit(want.id ? want : undefined)); }
  const inner = !data ? [] : !data.spots.length && !data.rules.length ? [missing(data), h("p.hint-line.what-for", { key: "what-for" }, `Then a pull request, an issue or somebody who calls it can start ${bot.name}, and you decide what is posted.`)] : [missing(data), now.rule ? [h("h1.hero", { key: "hero" }, "When this happens"), form(data, parts)] : [parts.label("Rules", data.spots.length > 0 && button({ class: "word-button", onclick: () => edit() }, icon("plus", 14), "Add")), h("div.card", { key: "rules" }, data.rules.length ? ruleLines(data.rules, edit) : h("p.none", {}, "None yet"))], lastEvents(data, parts)];
  return h("div.sub.events", { key: `events-${bot.id}` }, h("header.head", {}, iconButton("left", "Back", () => goPage(bot.id), phone() ? 20 : 18), h("b.cut", {}, bot.name), h("span.title.cut.apart", {}, "Events")), h("div.scroll", {}, h("div.events-room", {}, inner)));
}

// ---------- The way to this computer, on the page of the connections

const door = () => (S.door ??= { open: false, address: "", busy: "", problem: "", page: "", own: false });
async function tendDoor(what, text = "") {
  const now = door();
  if (now.busy) return;
  Object.assign(now, { busy: what, problem: "", page: "" }); render();
  const next = await askEvents(`door-${what}`, { text }, bots()[0]?.bot.id);
  now.busy = "";
  if (next) {
    S.settings = { ...S.settings, door: next.door };
    Object.assign(now, { problem: next.problem, page: next.made.page });
    // A new address of Tailscale needs its time. The card says so, and there is nothing to type.
    if (what === "funnel" && next.door.state === "tries") Object.assign(now, { open: false, problem: "" });
    if (!next.problem && ["tell", "funnel"].includes(what)) { Object.assign(now, { open: false, address: "" }); tell("GitHub knows the way now"); }
    if (what === "close" && !next.problem) tell("Events are off. Your rules stay");
  }
  await loadSettings(true).catch(() => {});
  render();
}

function doorNote({ state, door: one, rules }) {
  if (one.shut) return one.shut;
  if (state === "tries") return `${one.problem || "Looks whether GitHub can get here"}. Bloody tries again by itself`;
  if (state === "waits") return `Waiting for the first word from GitHub · ${one.address.replace("https://", "")}`;
  if (state === "connected") return `Connected · last heard ${agoWords(one.heard_ms)}`;
  return rules ? "Off, so your rules wait" : "GitHub tells your bots when something happens";
}

function doorForm(one) {
  const now = door(), busy = Boolean(now.busy), server = S.home.server, act = (text, run, main) => button({ class: `small ${main ? "main" : ""}`, disabled: busy, onclick: run }, text);
  return h("div.key-form.door-form", { key: "door-form", ref: seen }, h("p.rights", {}, "GitHub needs an address where it finds this computer. Behind it is only a small door that takes messages signed by GitHub. Bloody itself stays private."),
    h("div.setting.way", {}, h("div.about", {}, h("b", {}, "With Tailscale"), server ? h("span", {}, "Type this on your server, then paste the address that it shows below") : h("span", {}, "Makes an address on the internet for this computer. Nobody on the way can read along")), !server && act(now.busy === "funnel" ? "Asking" : "Open an address", () => tendDoor("funnel"), !now.page)),
    server && h("div.to-type", {}, h("b.command.grow", {}, one.funnel), button({ class: "word-button", onclick: () => copyText(one.funnel) }, icon("copy", 14), "Copy")),
    now.page && h("div.setting.way", { key: "allow" }, h("div.about", {}, h("p", {}, "Say yes there once, then come back and press “Open an address” again")), h("a.small.main", { href: now.page, target: "_blank", rel: "noopener noreferrer" }, "Go to Tailscale")),
    h("form.setting.way", { key: "own", onsubmit: (event) => { event.preventDefault(); if (now.address.trim() && !busy) tendDoor("tell", now.address); } }, h("div.about", {}, h("b", {}, "An address of your own"), h("span", {}, `It has to lead to port ${one.port} of ${S.home.server ? "your server" : thatPlace()}`)), field({ value: now.address, placeholder: "https://events.example.com", inputmode: "url", "aria-label": "Address", oninput: (event) => { now.address = event.target.value; now.problem = ""; render(); } }), h("button.small", { type: "submit", class: now.address.trim() ? "main" : "", disabled: busy || !now.address.trim() }, now.busy === "tell" ? "Trying" : "Use it")),
    h("p.hint-line", {}, "A Cloudflare Tunnel works too. Then Cloudflare can read what GitHub sends."),
    now.problem && !now.page && h("p.bad", { role: "alert" }, now.problem), h("div.hub-acts", {}, small("Cancel", () => { Object.assign(now, { open: false, problem: "", page: "" }); render(); })));
}

/** Only with a GitHub bot of the person's own, because only that one can be told of events. */
export function doorCard() {
  const one = S.settings?.door, now = door();
  if (!one || S.home.github.way !== "bot") return undefined;
  const on = !["off", "address"].includes(one.state), act = (text, run, main) => button({ class: `small ${main ? "main" : ""}`, disabled: Boolean(now.busy), onclick: run }, text), bad = one.state === "tries" || one.door.shut;
  return h("div.card.reach.door", { key: "door" }, h("div.setting.place", {}, icon("clock", 18), h("div.about", {}, h("b", {}, "Events"), h("span", { class: bad ? "plain" : "" }, doorNote(one))),
      !now.open && (on ? [bad && act(now.busy === "check" ? "Trying" : "Try now", () => tendDoor("check"), true), act("Change address", () => { now.open = true; render(); }), act(now.busy === "close" ? "Turning off" : "Turn off", () => tendDoor("close"))] : act("Set it up", () => { now.open = true; render(); }, S.home.github.bot.installs.length > 0))),
    now.open && doorForm(one), !now.open && now.problem && one.state !== "tries" && h("p.bad", { role: "alert" }, now.problem),
    one.door.lost && h("div.setting.way", { key: "lost" }, h("div.about", {}, h("p", {}, one.door.lost)), small("Got it", () => tendDoor("seen"))));
}
