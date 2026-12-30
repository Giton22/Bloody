// The page with everything that waits for the person, from every bot.
import { ends, slide, wary } from "/slide.js";
import { CTRL, ago, button, count, face, folderName, h, icon, iconButton, small } from "/kit.js";
import { showSide, docked, S, answerMatter, answerPoints, bots, dropHeld, goSession, goSettings, mate, matters, modelName, ownReply, phone, render, replyTo, retry, runMissed, seeAll, seeMatter, sendHeld, skipMissed } from "/app.js";
import { answerFar, asker, byKeys, farNote } from "/far.js";
import { asked, eventMatter } from "/events.js";
import { answers, diffView, flagLine, haltActs, itemList, pointList } from "/talk.js";

const word = (text, act, title) => button({ class: "word", onclick: act, title }, text);
const files = (path) => path.replaceAll("\\", "/").split("/").pop();

/** What the bot wants, as the end of a sentence that begins with its name. */
function wants({ question: q }) {
  if (q.kind === "draft") return q.title;
  if (q.kind === "run") return "wants to run a command";
  if (q.kind === "ask") return "wants to know";
  if (q.kind === "reply") return `wants to ${q.title.replace("Send", "send").replace("?", "")}`;
  if (q.items.length && !q.title.startsWith("Do ")) return `wants to ${q.title[0].toLowerCase()}${q.title.slice(1, -1)}`;
  if (q.path && q.title.startsWith("Create ")) return `wants to create ${files(q.path)}`;
  if (q.path && q.diff.lines.length) return `wants to change ${files(q.path)}`;
  return "asks";
}

/** What happened, in a few words that begin with the bot. */
export function matterTitle(one) {
  const { name } = asker(one, mate);
  return { approval: () => one.ask.question.kind === "event" ? one.ask.question.title : `${name} ${wants(one.ask)}`, question: () => `${name} asks you`, failed: () => one.halt ? (one.halt.kind === "limit" ? `${name} reached a usage limit` : `${name} needs you to sign in`) : `${name} could not finish`, paused: () => `${name} ran out of steps`, cut: () => `${name} was cut short`, held: () => `Your message to ${name} was not sent`, missed: () => `${name} missed a job` }[one.kind]?.() ?? one.title;
}

const row = (one, sign, name, about, ...kids) => h("article.matter", { key: `${one.kind}-${one.session || one.job}-${one.ask?.id ?? one.number}`, class: one.kind },
  h("div.sign-of", {}, sign), h("div.inside", {}, h("header", {}, h("h3.cut", {}, name), h("small.cut", {}, [about, one.at_ms && one.kind !== "missed" && ago(one.at_ms)].filter(Boolean).join(" · "))), kids));
const open = (one) => button({ class: "word open", onclick: () => goSession(one.owner, one.session) }, "Open", icon("right", 13));

/** What it is about, the same for a question of this Bloody and of another computer. */
const about = (one, q, said, diff) => q.kind === "event" ? [asked(q.because), h("p", {}, q.why)] : q.kind === "draft" ? [asked(q.because), h("div.wanted", {}, q.sum && h("small", {}, q.sum), h("p", {}, q.detail), q.why && h("small.why", {}, q.why))] : [said === "asks" && h("p", {}, q.title), q.why && h("p", {}, q.why), diff ? h("div.change", {}, diffView(q.diff)) : q.items.length ? itemList(q) : q.detail && h("pre", {}, q.detail),
  h("div.facts", {}, diff && h("span.add", {}, `+${q.diff.added}`), diff && q.diff.removed > 0 && h("span.del", {}, `−${q.diff.removed}`), q.sum && h("span.sum", {}, q.sum), q.folder && h("span", {}, icon("folder", 14), one.far ? q.folder : folderName(q.folder)), q.note && h("span", {}, icon("undo", 14), q.note), q.because && !(q.note && q.because.startsWith("This bot asks")) && h("span", {}, icon("shield", 14), q.because)), flagLine(q.flag, one.far?.mark ?? `${one.session}-${one.ask.id}`)];

/** What a bot wants to know, with its answers. */
function points(one) {
  const q = one.ask.question, key = one.far?.mark ?? `${one.ask.id}`;
  return [q.points.length === 1 && h("p.said-so", {}, q.title), q.why && h("p", {}, q.why), pointList(key, q, { own: S.replies[key] ?? "", change: (text) => { S.replies[key] = text; }, send: (said) => answerPoints(one, said), skip: () => answerPoints(one, "") })];
}

/** The question waits on another computer. There is no session to open here, so everything stands on the card. */
function farApproval(one, first) {
  const { ask, far } = one, q = ask.question, note = farNote(one), text = S.replies[far.mark] ?? "", own = ownReply(q, text), doubt = wary(q) && !own, tellIt = () => { if (text.trim()) answerFar(one, "no", text.trim()); }, dont = small(q.no || "Don’t", () => answerMatter(one, "no"), doubt);
  return h("article.matter.approval.far", { key: far.mark, class: ["draft", "event"].includes(q.kind) ? "event" : "" }, h("div.sign-of", {}, face(far.shape, 30, !far.awake ? "sleep" : q.kind === "draft" ? "done" : "asks")), h("div.inside", {},
    h("header", {}, h("h3.cut", {}, matterTitle(one)), h("small.cut", {}, [`On ${far.name}`, one.title, ago(one.at_ms)].filter(Boolean).join(" · "))), q.kind !== "ask" && about(one, q, wants(ask), q.diff.lines.length > 0),
    note ? h("p.far-note", { role: "status" }, note) : q.kind === "ask" ? points(one) : [
      h("div.acts", {}, doubt && dont, ends(q) ? slide({ id: far.mark, question: q, act: () => answerMatter(one, "once") }) : button({ class: `small ${doubt ? "" : "yes"}`, onclick: own ? tellIt : () => answerMatter(one, "once") }, own ? "Send my answer" : answers(ask), first && !phone() && !own && !doubt && h("kbd", {}, `${CTRL} Enter`)), !doubt && dont, q.ways.map((way) => word(way.label, () => answerMatter(one, way.choice)))),
      !["key", "limit", "plan", "draft", "event"].includes(q.kind) && h("form.reply", { onsubmit: (event) => { event.preventDefault(); tellIt(); } }, h("input", { value: text, placeholder: q.other || "Or say what to do instead", "aria-label": q.other || "Say what to do instead", autocomplete: "off", enterkeyhint: "send", oninput: (event) => { S.replies[far.mark] = event.target.value; render(); } }), text.trim() && !own && button({ class: "small main", type: "submit" }, "Tell it"))]));
}

function approval(one, first) {
  if (one.far) return farApproval(one, first);
  const { bot } = mate(one.bot), { ask } = one, q = ask.question, diff = q.diff.lines.length > 0, said = wants(ask), doubt = wary(q), dont = small(q.no || "Don’t", () => answerMatter(one, "no"), doubt);
  if (q.kind === "ask") return row(one, face(bot.shape, 30, "asks"), matterTitle(one), one.title, points(one), h("div.acts", {}, h("span.grow"), open(one)));
  return row(one, face(bot.shape, 30, "asks"), matterTitle(one), one.title, about(one, q, said, diff),
    h("div.acts", {}, doubt && dont, ends(q) ? slide({ id: ask.id, question: q, act: () => answerMatter(one, "once") }) : button({ class: `small ${doubt ? "" : "yes"}`, onclick: () => answerMatter(one, "once") }, answers(ask), first && !phone() && !doubt && h("kbd", {}, `${CTRL} Enter`)), !doubt && dont, one.like && word(`Always allow “${one.like}” here`, () => answerMatter(one, "like")), q.ways.filter((way) => ["site", "another", "time"].includes(way.choice)).map((way) => word(way.label, () => answerMatter(one, way.choice))), h("span.grow"), open(one)));
}

function question(one) {
  const { bot } = mate(one.bot), text = S.replies[one.session] ?? "";
  return row(one, face(bot.shape, 30, "done"), matterTitle(one), one.title, h("p.said-so", {}, one.text),
    h("form.reply", { onsubmit: (event) => { event.preventDefault(); replyTo(one); } }, h("input", { value: text, placeholder: `Answer ${bot.name}`, "aria-label": `Answer ${bot.name}`, autocomplete: "off", enterkeyhint: "send", oninput: (event) => { S.replies[one.session] = event.target.value; render(); } }), text.trim() ? button({ class: "small main", type: "submit" }, "Send") : !phone() && h("kbd", {}, "Enter")),
    h("div.acts", {}, h("span.grow"), word("Mark seen", () => seeMatter(one)), open(one)));
}

function failed(one) {
  const { bot } = mate(one.bot), key = /key/i.test(one.text), other = one.other, again = one.happened ? "Continue" : "Try again";
  if (one.halt) {
    const first = haltActs(one.halt, one.owner, one.session);
    return row(one, face(bot.shape, 30, one.halt.kind === "limit" ? "idle" : "stuck"), matterTitle(one), one.title, h("p", {}, [one.halt.line.replace(/ Your message is still here\.$/, ""), one.happened].filter(Boolean).join(" ")),
      h("div.acts", {}, first, other && small(`${again} with ${modelName({ provider: other.choice.provider, base_url: other.choice.base_url }, other.model)}`, () => retry(one, other), !first), !first && small(again, () => retry(one), !other), h("span.grow"), word("Mark seen", () => seeMatter(one)), open(one)));
  }
  return row(one, face(bot.shape, 30, "stuck"), matterTitle(one), one.title, h("p", {}, [one.text || "Nobody said why.", one.happened].filter(Boolean).join(" ")),
    h("div.acts", {}, key && small("Change key", () => goSettings("models"), true), other && small(`${again} with ${modelName({ provider: other.choice.provider, base_url: other.choice.base_url }, other.model)}`, () => retry(one, other), !key), small(again, () => retry(one), !key && !other), h("span.grow"), word("Mark seen", () => seeMatter(one)), open(one)));
}

const paused = (one) => row(one, face(mate(one.bot).bot.shape, 30, one.kind === "cut" ? "idle" : "done"), matterTitle(one), one.title, h("p", {}, [one.text, one.happened].filter(Boolean).join(" ")), h("div.acts", {}, one.check && small("Check what happened", () => replyTo(one, one.check), true), small("Go on", () => replyTo(one, "Go on."), !one.check), h("span.grow"), word("Mark seen", () => seeMatter(one)), open(one)));

const held = (one) => row(one, face(mate(one.bot).bot.shape, 30, "idle"), matterTitle(one), one.title, h("p.said-so", {}, one.text), h("div.acts", {}, small("Send now", () => sendHeld(one), true), small("Leave it out", () => dropHeld(one)), h("span.grow"), open(one)));

const missed = (one) => row(one, icon("clock", 22), matterTitle(one), one.title, h("p", {}, one.text), h("div.acts", {}, small("Run now", () => runMissed(one), true), small("Skip", () => skipMissed(one))));

const done = (one) => row(one, one.by_itself ? icon("clock", 22) : face(mate(one.bot).bot.shape, 30, "done"), one.title, one.by_itself ? `${mate(one.bot).bot.name}, by itself` : mate(one.bot).bot.name, one.text && h("p", {}, one.text), h("div.acts", {}, small("Open", () => goSession(one.owner, one.session)), word("Mark seen", () => seeMatter(one))));

const KINDS = { approval, question, failed, paused, cut: paused, held, missed, done, event: eventMatter };

export function summary() {
  const all = matters(), mine = all.filter((one) => one.kind !== "done").length, over = all.length - mine;
  return [mine && `${mine} need${mine === 1 ? "s" : ""} you`, over && `${over} done while you were away`].filter(Boolean).join(" · ");
}

export function inbox() {
  const all = matters(), mine = all.filter((one) => one.kind !== "done"), over = all.filter((one) => one.kind === "done"), first = mine.find(byKeys);
  return h("div.session", { key: "inbox" }, h("div.main", {},
    h("header.head", {}, phone() ? iconButton("menu", "Bots and sessions", () => { S.drawer = true; render(); }, 20) : !docked() && iconButton("side", `Show the sidebar, ${CTRL} B`, showSide), h("b", {}, "Waiting on you"), h("span.title.cut", {}, phone() ? "" : summary())),
    h("div.log", { tabindex: "-1" }, all.length ? h("div.column.inbox", {},
      mine.length > 0 && h("h2", {}, "Needs you"), mine.map((one) => KINDS[one.kind](one, one === first)),
      over.length > 0 && h("div.over", {}, h("h2.grow", {}, "Done while you were away"), over.length > 1 && word("Mark all seen", seeAll)), over.map(done))
      : h("div.nothing", {}, face(bots()[0]?.bot.shape ?? "drop", 52, "idle"), h("b", {}, "Nothing waits on you"), h("p", {}, "When a bot asks, gets stuck or finishes while you look elsewhere, you can answer it here.")))));
}

/** The way to the list: a row above the bots. */
export function inboxRow(go) {
  const all = matters(), mine = all.filter((one) => one.kind !== "done").length, over = all.length - mine;
  return button({ key: "waiting", class: `waits-row ${S.route.page === "waiting" ? "on" : ""} ${mine ? "hot" : ""}`, "aria-current": S.route.page === "waiting" ? "true" : undefined, onclick: go }, h("span.ring", {}, icon(mine ? "clock" : "check", 18)), h("span.about", {}, h("b.cut", {}, "Waiting on you"), h("span.cut", {}, over && !mine ? `${count(over, "session")} done` : "Every bot, one list")), mine > 0 && h("span.count", { "aria-label": `${mine} need you` }, String(mine)));
}
